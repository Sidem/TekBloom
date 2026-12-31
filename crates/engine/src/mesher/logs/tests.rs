use std::collections::HashMap;

use crate::block::{BlockId, AIR, LEAVES, LOG, OAK_TREE_LOG, SNAG_LOG, STONE};
use crate::chunk::Chunk;
use crate::mesher::{neighbor_index, MeshOutput, Mesher, PAD_VOLUME};

static DAYLIGHT: [u8; PAD_VOLUME] = [15; PAD_VOLUME];

fn mesh_single(setup: impl FnOnce(&mut Chunk)) -> MeshOutput {
    let air = Chunk::uniform(AIR);
    let mut c = Chunk::uniform(AIR);
    setup(&mut c);
    let mut refs = [&air; 27];
    refs[neighbor_index(0, 0, 0)] = &c;
    Mesher::new().mesh(&refs, &DAYLIGHT, None)
}

/// The shaped list's quads as fixed-point positions and their kinds (`shaped.rs`), skipping rigid terrain/block quads.
fn quads(out: &MeshOutput) -> Vec<([[u32; 3]; 4], u32)> {
    quads_slice(&out.shaped)
}

fn opaque_log_quads(out: &MeshOutput) -> Vec<([[u32; 3]; 4], u32)> {
    quads_slice(&out.shaped[..out.shaped_opaque as usize * 12])
}

fn quads_slice(words: &[u32]) -> Vec<([[u32; 3]; 4], u32)> {
    words
        .chunks(12)
        .filter(|q| q[0] & (1 << 30) == 0)
        .map(|q| {
            let p = std::array::from_fn(|i| {
                let w = &q[i * 3..i * 3 + 3];
                [w[0] & 4095, w[0] >> 12 & 4095, w[1] & 4095]
            });
            (p, q[0] >> 24 & 7)
        })
        .collect()
}

const SIDE_Y: u32 = 2; // kind: a side mostly along y
const END_Y: u32 = 5; // kind: an end across y
const SIDE_X: u32 = 1;
const END_X: u32 = 4;
const fn fixed(v: f32) -> u32 {
    ((v + 2.0) * 100.0) as u32
}

/// The sides of wood `r` thick (an oak OAK_TREE_LOG is 0.4, a snag 0.35), and the quads of one of its caps.
fn sides(r: f32) -> usize {
    super::ring::detail(r).0
}

fn count(out: &MeshOutput, kind: u32) -> usize {
    quads(out).iter().filter(|q| q.1 == kind).count()
}

/// Every edge, by position, runs both ways as often: a closed surface wound one way.
fn closed(quads: &[([[u32; 3]; 4], u32)]) -> bool {
    let mut edges: HashMap<([u32; 3], [u32; 3]), i32> = HashMap::new();
    for (q, _) in quads {
        for i in 0..4 {
            let (a, b) = (q[i], q[(i + 1) % 4]);
            if a != b {
                *edges.entry((a, b)).or_default() += 1;
                *edges.entry((b, a)).or_default() -= 1;
            }
        }
    }
    edges.values().all(|&n| n == 0)
}

#[test]
fn a_floating_log_is_a_closed_cylinder() {
    let m = mesh_single(|c| c.set(5, 5, 5, OAK_TREE_LOG));
    assert_eq!(m.vertex_count(), 0, "no cube faces");
    assert_eq!((count(&m, SIDE_Y), count(&m, END_Y)), (sides(0.4), sides(0.4)), "a side all round, a cap at each end");
    assert!(closed(&quads(&m)), "the cylinder is closed and wound outwards");
}

#[test]
fn a_trunk_on_the_ground_flares_and_shows_only_its_top_end() {
    let m = mesh_single(|c| {
        c.set(5, 4, 5, STONE);
        for y in 5..8 {
            c.set(5, y, 5, OAK_TREE_LOG);
        }
    });
    // The foot: flare, foot to middle, its half up; the middle: one stretch; the top: its half down, up to its top.
    assert_eq!(count(&m, SIDE_Y), sides(0.4) * 6);
    assert_eq!(count(&m, END_Y), sides(0.4) / 2, "one cap, on top");
    // The stone's top face still shows round the trunk: a OAK_TREE_LOG hides nothing.
    assert_eq!(m.opaque_quads, 6);
}

#[test]
fn placed_logs_stand_as_separate_straight_pillars() {
    // Two columns of placed logs side by side on stone, a tree trunk beside them, and a placed log on a staircase
    // diagonal to the tree: each pillar joins only the placed logs above and below it.
    let mut c = Chunk::uniform(AIR);
    for x in 4..8 {
        c.set(x, 4, 5, STONE);
    }
    for y in 5..8 {
        c.set(5, y, 5, LOG);
        c.set(6, y, 5, LOG);
        c.set(7, y, 5, OAK_TREE_LOG);
    }
    c.set(4, 8, 5, LOG);
    let air = Chunk::uniform(AIR);
    let mut refs = [&air; 27];
    refs[neighbor_index(0, 0, 0)] = &c;
    let mut g = crate::mesher::tree_grid::TreeGrid::default();
    g.fill(&refs);
    let mut nodes = super::node::Nodes::default();
    let mut near = Vec::new();
    let mid = nodes.of(&g, [5, 6, 5]);
    assert_eq!((mid.width, mid.radius), (1, 0.4), "never part of a thick square trunk, full thickness");
    super::node::joins(&g, &mid, &mut nodes, &mut near);
    let mut joined: Vec<[i32; 3]> = near.iter().map(|n| n.corner).collect();
    joined.sort_unstable();
    assert_eq!(joined, [[5, 5, 5], [5, 7, 5]], "only straight up and down");
    let tree = nodes.of(&g, [7, 6, 5]);
    super::node::joins(&g, &tree, &mut nodes, &mut near);
    assert!(near.iter().all(|n| n.corner[0] == 7), "the tree joins no pillar beside it");
    // A lone pillar column on the ground has no root flare: its foot is as wide as its middle.
    let m = mesh_single(|c| {
        c.set(5, 4, 5, STONE);
        for y in 5..8 {
            c.set(5, y, 5, LOG);
        }
    });
    let widest = quads(&m).iter().flat_map(|q| q.0).map(|p| p[0].abs_diff(fixed(5.5))).max().unwrap();
    assert!(widest < 46, "no flare (a flare reaches 54): {widest}");
}

#[test]
fn every_woods_placed_log_is_a_pillar_as_thick_as_its_trunk() {
    use crate::block::{PINE_LOG, PLACED_BAMBOO, PLACED_PINE_LOG};
    // A column of placed pine logs beside a grown pine's trunk, and a placed bamboo pole.
    let mut c = Chunk::uniform(AIR);
    for y in 5..8 {
        c.set(5, y, 5, PLACED_PINE_LOG);
        c.set(6, y, 5, PINE_LOG);
    }
    c.set(9, 5, 9, PLACED_BAMBOO);
    let air = Chunk::uniform(AIR);
    let mut refs = [&air; 27];
    refs[neighbor_index(0, 0, 0)] = &c;
    let mut g = crate::mesher::tree_grid::TreeGrid::default();
    g.fill(&refs);
    let mut nodes = super::node::Nodes::default();
    let mut near = Vec::new();
    let mid = nodes.of(&g, [5, 6, 5]);
    assert_eq!((mid.width, mid.radius), (1, super::girth::radii(PINE_LOG).1), "a pine's full trunk thickness");
    super::node::joins(&g, &mid, &mut nodes, &mut near);
    let mut joined: Vec<[i32; 3]> = near.iter().map(|n| n.corner).collect();
    joined.sort_unstable();
    assert_eq!(joined, [[5, 5, 5], [5, 7, 5]], "only straight up and down, never into the tree beside it");
    let pole = nodes.of(&g, [9, 5, 9]);
    assert_eq!(pole.radius, super::girth::radii(crate::block::BAMBOO).1, "bamboo stands as a thin pole");
}

#[test]
fn a_stub_reaches_into_its_trunk_and_caps_its_free_end() {
    let m = mesh_single(|c| {
        for y in 5..9 {
            c.set(5, y, 5, SNAG_LOG);
        }
        c.set(6, 7, 5, SNAG_LOG);
    });
    assert_eq!(count(&m, END_X), sides(0.35) / 2, "capped at its free end only");
    let xs: Vec<u32> = quads(&m).iter().filter(|q| q.1 == SIDE_X).flat_map(|q| q.0.map(|p| p[0])).collect();
    let (lo, hi) = (*xs.iter().min().unwrap(), *xs.iter().max().unwrap());
    assert!(lo < fixed(5.6) && hi == fixed(7.0), "from inside the trunk to the stub's end: {lo}..{hi}");
}

#[test]
fn a_leaning_stem_bends_gently_not_at_an_elbow() {
    // A palm's stem: straight up from (5, 3, 5), then over a block in x at y 8 and again at y 10.
    let cells = [[5, 3], [5, 4], [5, 5], [5, 6], [5, 7], [6, 8], [6, 9], [7, 10], [7, 11]];
    let mut c = Chunk::uniform(AIR);
    for [x, y] in cells {
        c.set(x as usize, y as usize, 5, crate::block::PALM_LOG);
    }
    let air = Chunk::uniform(AIR);
    let mut refs = [&air; 27];
    refs[neighbor_index(0, 0, 0)] = &c;
    let mut g = crate::mesher::tree_grid::TreeGrid::default();
    g.fill(&refs);
    let mut nodes = super::node::Nodes::default();
    let centres: Vec<[f32; 3]> = cells.iter().map(|&[x, y]| nodes.of(&g, [x, y, 5]).centre).collect();
    // The sharpest turn between one stretch and the next.
    let way = |a: [f32; 3], b: [f32; 3]| super::unit(super::sub(b, a));
    let sharpest = centres
        .windows(3)
        .map(|w| super::dot(way(w[0], w[1]), way(w[1], w[2])).clamp(-1.0, 1.0).acos().to_degrees())
        .fold(0.0, f32::max);
    assert!(sharpest < 30.0, "a {sharpest} degree elbow: {centres:?}");
}

#[test]
fn a_whorl_where_four_branches_leave_the_trunk_is_lit() {
    // A pine's trunk with a branch out of each side at one height: the OAK_TREE_LOG there has wood on all six sides.
    let m = mesh_single(|c| {
        for y in 3..9 {
            c.set(8, y, 8, crate::block::PINE_LOG);
        }
        for (x, z) in [(9, 8), (7, 8), (8, 9), (8, 7), (10, 8), (6, 8), (8, 10), (8, 6)] {
            c.set(x, 5, z, crate::block::PINE_LOG);
        }
    });
    let dark = m.shaped.chunks(3).filter(|v| v[1] >> 24 & 15 == 0).count();
    assert_eq!(dark, 0, "{dark} vertices of {} unlit", m.shaped.len() / 3);
}

#[test]
fn a_log_walled_in_by_stone_draws_nothing_of_itself() {
    let m = mesh_single(|c| {
        for y in 4..7 {
            for z in 4..7 {
                for x in 4..7 {
                    c.set(x, y, z, STONE);
                }
            }
        }
        c.set(5, 5, 5, OAK_TREE_LOG);
    });
    assert_eq!(m.shaped_opaque + m.shaped_cutout, 0);
}

#[test]
fn a_staircase_of_logs_is_one_slanting_limb() {
    // Three logs touching on edges only: one limb, no caps but at its two ends, no corner between.
    let m = mesh_single(|c| {
        for i in 0..3 {
            c.set(5 + i, 5 + i, 5, OAK_TREE_LOG);
        }
    });
    let all = quads(&m);
    let ends = all.iter().filter(|q| q.1 >= 4).count();
    assert_eq!(ends, sides(0.4), "a cut at each end and nowhere else");
    // The middle OAK_TREE_LOG is one straight stretch from join to join, so the limb runs from (5.5, 5.5) to (7.5, 7.5).
    let ys: Vec<u32> = all.iter().flat_map(|q| q.0.map(|p| p[1])).collect();
    assert!(*ys.iter().max().unwrap() >= fixed(7.5) && *ys.iter().min().unwrap() <= fixed(5.5));
    assert!(closed(&all), "the limb is one closed surface");
}

#[test]
fn a_trunk_under_leaves_tapers_to_its_top() {
    let m = mesh_single(|c| {
        c.set(8, 4, 8, STONE);
        for y in 5..12 {
            c.set(8, y, 8, OAK_TREE_LOG);
        }
        for y in 10..13 {
            for z in 6..11 {
                for x in 6..11 {
                    if c.get(x, y, z) == AIR {
                        c.set(x, y, z, LEAVES);
                    }
                }
            }
        }
    });
    // Half the trunk's width at a height: how far its bark reaches out in x from its middle (8.5).
    let width_at = |y: f32| {
        quads(&m)
            .iter()
            .filter(|q| q.1 == SIDE_Y)
            .flat_map(|q| q.0)
            .filter(|p| p[1].abs_diff(fixed(y)) <= 2)
            .map(|p| p[0].abs_diff(fixed(8.5)))
            .max()
            .unwrap_or(0)
    };
    let (low, high) = (width_at(6.0), width_at(11.0));
    assert!(low >= 38 && high < low * 3 / 4, "thick low down ({low}), thinner at the top ({high})");
}

#[test]
fn a_living_limb_hanging_down_tapers_with_no_cut_end() {
    // A trunk, a limb out along +x, its end hanging straight down a block, all among leaves.
    let m = mesh_single(|c| {
        c.set(8, 2, 8, STONE);
        for y in 3..10 {
            c.set(8, y, 8, OAK_TREE_LOG);
        }
        for x in 9..12 {
            c.set(x, 9, 8, OAK_TREE_LOG);
        }
        c.set(12, 8, 8, OAK_TREE_LOG);
        c.set(12, 7, 8, OAK_TREE_LOG);
        for y in 6..12 {
            for z in 5..12 {
                for x in 5..15 {
                    if c.get(x, y, z) == AIR {
                        c.set(x, y, z, LEAVES);
                    }
                }
            }
        }
    });
    // No end cut across y below the limb's lowest OAK_TREE_LOG's middle.
    let cut_below = quads(&m).iter().filter(|q| q.1 == END_Y && q.0.iter().all(|p| p[1] < fixed(7.5))).count();
    assert_eq!(cut_below, 0, "the hanging end is cut flat");
}

#[test]
fn a_square_of_logs_is_one_thick_trunk() {
    let m = mesh_single(|c| {
        for y in 5..9 {
            for (x, z) in [(5, 5), (6, 5), (5, 6), (6, 6)] {
                c.set(x, y, z, OAK_TREE_LOG);
            }
        }
    });
    // Drawn round the square's middle (6, 6), out to nearly a block, in 24 sides.
    let xs: Vec<u32> = quads(&m).iter().filter(|q| q.1 == SIDE_Y).flat_map(|q| q.0.map(|p| p[0])).collect();
    let (lo, hi) = (*xs.iter().min().unwrap(), *xs.iter().max().unwrap());
    assert_eq!(lo + hi, 2 * fixed(6.0), "centred on the square");
    assert!(hi - lo > 180, "about two blocks across: {}", hi - lo);
    assert_eq!(count(&m, SIDE_Y) % 24, 0);
    assert!(closed(&quads(&m)));
}

/// Chunks 0 and 1 along x, filled from `block(x, y, z)`.
fn two_chunks(block: impl Fn(i32, i32, i32) -> BlockId) -> [Chunk; 2] {
    std::array::from_fn(|cx| {
        let mut c = Chunk::uniform(AIR);
        for y in 0..32 {
            for z in 0..32 {
                for x in 0..32 {
                    let b = block(cx as i32 * 32 + x as i32, y as i32, z as i32);
                    if b != AIR {
                        c.set(x, y, z, b);
                    }
                }
            }
        }
        c
    })
}

#[test]
fn a_branch_across_a_chunk_border_meets_itself() {
    // A level branch from x 28 to 35 through leaves (so it tapers), across the border x 32.
    let block = |x: i32, y: i32, z: i32| match (x, y, z) {
        (28..=35, 10, 8) => OAK_TREE_LOG,
        (26..=37, 9..=12, 6..=10) => LEAVES,
        _ => AIR,
    };
    let chunks = two_chunks(block);
    let air = Chunk::uniform(AIR);
    // The points where bark ends: an edge of one quad only, as a join's ring is in the chunk that draws up to it.
    let mut ends: [Vec<[u32; 3]>; 2] = [Vec::new(), Vec::new()];
    for cx in 0..2 {
        let mut refs = [&air; 27];
        refs[neighbor_index(0, 0, 0)] = &chunks[cx];
        if cx == 0 {
            refs[neighbor_index(1, 0, 0)] = &chunks[1];
        } else {
            refs[neighbor_index(-1, 0, 0)] = &chunks[0];
        }
        let mut mesher = Mesher::new();
        mesher.set_origin([cx as i32 * 32, 0, 0]);
        let m = mesher.mesh(&refs, &DAYLIGHT, None);
        let mut edges: HashMap<([u32; 3], [u32; 3]), i32> = HashMap::new();
        for (q, _) in opaque_log_quads(&m) {
            let q = q.map(|p| [p[0] + cx as u32 * 3200, p[1], p[2]]);
            for i in 0..4 {
                let (a, b) = (q[i], q[(i + 1) % 4]);
                *edges.entry((a.min(b), a.max(b))).or_default() += 1;
            }
        }
        ends[cx] = edges.into_iter().filter(|&((a, b), n)| n == 1 && a != b).flat_map(|((a, b), _)| [a, b]).collect();
        ends[cx].sort_unstable();
        ends[cx].dedup();
    }
    let ring: Vec<_> = ends[0].iter().filter(|p| ends[1].contains(p)).collect();
    assert!(ring.len() >= 4, "both chunks draw the join's ring (4 sides at least) at the same points: {ring:?}");
    assert!(ring.iter().all(|p| p[0].abs_diff(fixed(32.0)) < 60), "at the border: {ring:?}");
}

#[test]
fn a_stepping_living_branch_has_no_cut_end_caps_and_no_trunk_bloat() {
    // Trunk at (8, 3..11, 8) on stone with a rising staircase branch surrounded by leaves (reproduces cherry/oak elbows).
    let m = mesh_single(|c| {
        c.set(8, 2, 8, STONE);
        for y in 3..11 {
            c.set(8, y, 8, OAK_TREE_LOG);
        }
        for (x, y) in [(9, 6), (9, 7), (10, 7), (10, 8), (11, 8)] {
            c.set(x, y, 8, OAK_TREE_LOG);
        }
        for y in 6..12 {
            for z in 6..11 {
                for x in 6..14 {
                    if c.get(x, y, z) == AIR {
                        c.set(x, y, z, LEAVES);
                    }
                }
            }
        }
    });
    let ends = quads(&m).into_iter().filter(|q| q.1 >= 4).count();
    assert_eq!(ends, 0, "living tree with stepping branch must have zero flat cut-OAK_TREE_LOG end caps");
    // Check that the branch elbow (10, 7, 8) stays thin rather than bloating to trunk thickness (0.40).
    let mut c = Chunk::uniform(AIR);
    c.set(8, 2, 8, STONE);
    for y in 3..11 {
        c.set(8, y, 8, OAK_TREE_LOG);
    }
    for (x, y) in [(9, 6), (9, 7), (10, 7), (10, 8), (11, 8)] {
        c.set(x, y, 8, OAK_TREE_LOG);
    }
    for y in 6..12 {
        for z in 6..11 {
            for x in 6..14 {
                if c.get(x, y, z) == AIR {
                    c.set(x, y, z, LEAVES);
                }
            }
        }
    }
    let air = Chunk::uniform(AIR);
    let mut refs = [&air; 27];
    refs[neighbor_index(0, 0, 0)] = &c;
    let mut g = crate::mesher::tree_grid::TreeGrid::default();
    g.fill(&refs);
    let mut nodes = super::node::Nodes::default();
    let elbow = nodes.of(&g, [10, 7, 8]);
    assert!(!elbow.trunk && elbow.radius < 0.25, "branch elbow bloated: radius {}", elbow.radius);
}

#[test]
fn branches_beside_a_trunk_never_form_a_2x2_saucer_or_vertical_ladder() {
    // A 1×1 trunk with two adjacent limbs forming a 2×2 patch at y = 6 and parallel stacked limbs at y = 6, 7.
    let mut c = Chunk::uniform(AIR);
    c.set(8, 2, 8, STONE);
    for y in 3..11 {
        c.set(8, y, 8, OAK_TREE_LOG);
    }
    for (x, y, z) in [(9, 6, 8), (8, 6, 9), (9, 6, 9), (10, 6, 8), (9, 7, 8), (10, 7, 8)] {
        c.set(x, y, z, OAK_TREE_LOG);
    }
    for y in 5..12 {
        for z in 6..12 {
            for x in 6..13 {
                if c.get(x, y, z) == AIR {
                    c.set(x, y, z, LEAVES);
                }
            }
        }
    }
    let air = Chunk::uniform(AIR);
    let mut refs = [&air; 27];
    refs[neighbor_index(0, 0, 0)] = &c;
    let mut g = crate::mesher::tree_grid::TreeGrid::default();
    g.fill(&refs);
    let mut nodes = super::node::Nodes::default();
    assert_eq!(nodes.of(&g, [8, 6, 8]).width, 1, "branches beside a 1×1 trunk must not swell into a 2×2 saucer");
    let low = nodes.of(&g, [9, 6, 8]);
    let mut near = Vec::new();
    super::node::joins(&g, &low, &mut nodes, &mut near);
    assert!(
        !near.iter().any(|o| o.corner == [9, 7, 8]),
        "parallel stacked limbs beside a trunk must not connect with a vertical ladder rung"
    );
}

#[test]
fn real_grown_trees_of_every_species_have_no_cut_log_caps() {
    use crate::math::IVec3;
    use crate::worldgen::WorldGen;
    // Generate a real seed-1337 world (version 12: all grown tree species) and mesh chunks with living trees.
    let mut wg = WorldGen::new(1337);
    let mut tree_chunks = 0;
    for cz in -3..=3 {
        for cx in -3..=3 {
            let chunks: [Chunk; 27] = std::array::from_fn(|i| {
                let (dx, dy, dz) = ((i % 3) as i32 - 1, (i / 3 % 3) as i32 - 1, (i / 9) as i32 - 1);
                wg.generate(IVec3::new(cx + dx, 2 + dy, cz + dz))
            });
            let refs: [&Chunk; 27] = std::array::from_fn(|i| &chunks[i]);
            let m = Mesher::new().mesh(&refs, &DAYLIGHT, None);
            if m.shaped_opaque > 0 && m.shaped_cutout > 0 {
                tree_chunks += 1;
                let end_quads: Vec<_> = opaque_log_quads(&m).into_iter().filter(|q| q.1 >= 4).collect();
                if !end_quads.is_empty() {
                    let p = end_quads[0].0[0];
                    let (lx, ly, lz) =
                        ((p[0] as i32 - 200) / 100, (p[1] as i32 - 200) / 100, (p[2] as i32 - 200) / 100);
                    let mut g = crate::mesher::tree_grid::TreeGrid::default();
                    g.fill(&refs);
                    let mut nodes = super::node::Nodes::default();
                    let n = nodes.of(&g, [lx, ly, lz]);
                    let mut near = Vec::new();
                    super::node::joins(&g, &n, &mut nodes, &mut near);
                    let below = g.at(lx, ly - 1, lz);
                    let above = g.at(lx, ly + 1, lz);
                    panic!(
                        "chunk ({cx}, 2, {cz}) has {} end quads; first ({lx},{ly},{lz}) block={} leafy={} trunk={} r={} near={} below={} above={} kind={}",
                        end_quads.len(),
                        crate::block::DEFS[n.block as usize].name,
                        n.leafy,
                        n.trunk,
                        n.radius,
                        near.len(),
                        crate::block::DEFS[below as usize].name,
                        crate::block::DEFS[above as usize].name,
                        end_quads[0].1
                    );
                }
            }
        }
    }
    assert!(tree_chunks >= 10, "expected to test many real grown tree chunks, got {tree_chunks}");
}

#[test]
fn every_tree_species_grows_without_cut_log_caps() {
    use crate::math::IVec3;
    use crate::worldgen::{grow, height_of, KINDS};
    for kind in 0..KINDS.len() {
        for seed in [1u32, 17, 42, 99, 2026] {
            let mut cols: [Chunk; 2] = [Chunk::uniform(AIR), Chunk::uniform(AIR)];
            for y in 0..=3 {
                for z in 0..32 {
                    for x in 0..32 {
                        cols[0].set(x, y, z, STONE);
                    }
                }
            }
            let h = height_of(kind, seed.wrapping_mul(0x9E37_79B1));
            grow(kind, IVec3::new(16, 3, 16), h, seed, crate::worldgen::WORLDGEN_VERSION, |p, b, _| {
                if (0..32).contains(&p.x) && (0..32).contains(&p.z) && (0..64).contains(&p.y) {
                    cols[(p.y / 32) as usize].set(p.x as usize, (p.y % 32) as usize, p.z as usize, b);
                }
            });
            let air = Chunk::uniform(AIR);
            for cy in 0..2 {
                let mut refs = [&air; 27];
                refs[neighbor_index(0, 0, 0)] = &cols[cy];
                if cy == 0 {
                    refs[neighbor_index(0, 1, 0)] = &cols[1];
                } else {
                    refs[neighbor_index(0, -1, 0)] = &cols[0];
                }
                let m = Mesher::new().mesh(&refs, &DAYLIGHT, None);
                let end_quads: Vec<_> = opaque_log_quads(&m).into_iter().filter(|q| q.1 >= 4).collect();
                if !end_quads.is_empty() {
                    let p = end_quads[0].0[0];
                    let (lx, ly, lz) =
                        ((p[0] as i32 - 200) / 100, (p[1] as i32 - 200) / 100, (p[2] as i32 - 200) / 100);
                    let mut g = crate::mesher::tree_grid::TreeGrid::default();
                    g.fill(&refs);
                    let mut nodes = super::node::Nodes::default();
                    let n = nodes.of(&g, [lx, ly, lz]);
                    let mut near = Vec::new();
                    super::node::joins(&g, &n, &mut nodes, &mut near);
                    panic!(
                        "species {kind} seed {seed} cy={cy} has {} end quads; first ({lx},{ly},{lz}) block={} leafy={} trunk={} w={} r={:.2} near={} kind={}",
                        end_quads.len(),
                        crate::block::DEFS[n.block as usize].name,
                        n.leafy,
                        n.trunk,
                        n.width,
                        n.radius,
                        near.len(),
                        end_quads[0].1
                    );
                }
            }
        }
    }
}

#[test]
fn palm_trunks_have_no_open_seams_above_ground_and_meet_across_chunk_borders() {
    use crate::block::{PALM_LOG, SAND};
    use crate::math::IVec3;
    use crate::worldgen::{grow, height_of};
    const PALM: usize = 5;
    let ground_y = fixed(4.0);
    for seed in 1u32..=30 {
        let mut c = Chunk::uniform(AIR);
        for y in 0..=3 {
            for z in 0..32 {
                for x in 0..32 {
                    c.set(x, y, z, SAND);
                }
            }
        }
        let h = height_of(PALM, seed.wrapping_mul(0x9E37_79B1));
        grow(PALM, IVec3::new(16, 3, 16), h, seed, crate::worldgen::WORLDGEN_VERSION, |p, b, _| {
            if (0..32).contains(&p.x) && (0..32).contains(&p.z) && (0..32).contains(&p.y) {
                c.set(p.x as usize, p.y as usize, p.z as usize, b);
            }
        });
        let air = Chunk::uniform(AIR);
        let mut refs = [&air; 27];
        refs[neighbor_index(0, 0, 0)] = &c;
        let m = Mesher::new().mesh(&refs, &DAYLIGHT, None);
        let trunk: Vec<_> = opaque_log_quads(&m);
        assert!(!trunk.is_empty(), "palm seed {seed} emitted no trunk quads");
        assert!(trunk.iter().all(|q| q.1 < 4), "palm seed {seed} has a flat cut end cap");
        let mut edges: HashMap<([u32; 3], [u32; 3]), i32> = HashMap::new();
        for (q, _) in &trunk {
            for i in 0..4 {
                let (a, b) = (q[i], q[(i + 1) % 4]);
                if a != b && !(a[1] == ground_y && b[1] == ground_y) {
                    *edges.entry((a, b)).or_default() += 1;
                    *edges.entry((b, a)).or_default() -= 1;
                }
            }
        }
        let open_edges: Vec<_> = edges.into_iter().filter(|&(_, n)| n != 0).collect();
        assert_eq!(
            open_edges.len(),
            0,
            "palm seed {seed} (h={h}) has {} open seam edges above ground; sample: {:?}",
            open_edges.len(),
            &open_edges[..open_edges.len().min(6)]
        );
    }

    // A leaning palm trunk crossing the x = 32 chunk border combines into one closed watertight surface across both chunks.
    let stem = [(31, 4), (31, 5), (31, 6), (31, 7), (32, 8), (32, 9), (33, 10)];
    let chunks = two_chunks(|x, y, z| if z == 8 && stem.contains(&(x, y)) { PALM_LOG } else { AIR });
    let air = Chunk::uniform(AIR);
    let mut combined = Vec::new();
    for cx in 0..2 {
        let mut refs = [&air; 27];
        refs[neighbor_index(0, 0, 0)] = &chunks[cx];
        if cx == 0 {
            refs[neighbor_index(1, 0, 0)] = &chunks[1];
        } else {
            refs[neighbor_index(-1, 0, 0)] = &chunks[0];
        }
        let m = Mesher::new().mesh(&refs, &DAYLIGHT, None);
        for (mut q, k) in quads(&m).into_iter().take(m.shaped_opaque as usize) {
            for p in &mut q {
                p[0] += cx as u32 * 3200;
            }
            combined.push((q, k));
        }
    }
    assert!(!combined.is_empty());
    assert!(closed(&combined), "leaning palm trunk has an open seam across the chunk border");
}

/// The branch skeleton as it is drawn: every node (lowest corner, middle, radius) and every join between two nodes,
/// for one grown tree standing alone on stone.
struct Skeleton {
    nodes: std::collections::HashSet<[i32; 3]>,
    joins: Vec<([i32; 3], [i32; 3])>,
}

impl Skeleton {
    /// Separate pieces of wood, by union-find over the joins.
    fn pieces(&self) -> usize {
        let mut up: HashMap<[i32; 3], [i32; 3]> = self.nodes.iter().map(|&k| (k, k)).collect();
        fn root(up: &mut HashMap<[i32; 3], [i32; 3]>, mut k: [i32; 3]) -> [i32; 3] {
            while up[&k] != k {
                let next = up[&up[&k]];
                up.insert(k, next);
                k = next;
            }
            k
        }
        let mut pieces = self.nodes.len();
        for &(a, b) in &self.joins {
            let (a, b) = (root(&mut up, a), root(&mut up, b));
            if a != b {
                up.insert(a, b);
                pieces -= 1;
            }
        }
        pieces
    }

    /// Independent loops: a forest has `nodes - pieces` joins and no more.
    fn loops(&self) -> usize {
        self.joins.len() + self.pieces() - self.nodes.len()
    }
}

/// `height` None: as a planted sapling grows it.
fn skeleton(kind: usize, height: Option<i32>, seed: u32) -> Skeleton {
    use crate::math::IVec3;
    use crate::worldgen::{grow, grow_young, WORLDGEN_VERSION};
    let mut cols: [Chunk; 2] = [Chunk::uniform(AIR), Chunk::uniform(AIR)];
    for y in 0..=3 {
        for z in 0..32 {
            for x in 0..32 {
                cols[0].set(x, y, z, STONE);
            }
        }
    }
    let ground = IVec3::new(16, 3, 16);
    let put = |p: IVec3, b: BlockId, replace: bool| {
        let (x, y, z) = (p.x as usize, p.y as usize, p.z as usize);
        if replace || cols[y / 32].get(x, y % 32, z) == AIR {
            cols[y / 32].set(x, y % 32, z, b);
        }
    };
    match height {
        Some(h) => grow(kind, ground, h, seed, WORLDGEN_VERSION, put),
        None => grow_young(kind, ground, seed, seed, WORLDGEN_VERSION, put),
    }
    let mut s = Skeleton { nodes: std::collections::HashSet::new(), joins: Vec::new() };
    let air = Chunk::uniform(AIR);
    for cy in 0..2 {
        let mut refs = [&air; 27];
        refs[neighbor_index(0, 0, 0)] = &cols[cy];
        refs[neighbor_index(0, if cy == 0 { 1 } else { -1 }, 0)] = &cols[1 - cy];
        let mut g = crate::mesher::tree_grid::TreeGrid::default();
        g.fill(&refs);
        let (mut nodes, mut near) = (super::node::Nodes::default(), Vec::new());
        let up = cy as i32 * 32;
        for y in 0..32 {
            for z in 0..32 {
                for x in 0..32 {
                    if !crate::block::is_log(g.at(x, y, z)) {
                        continue;
                    }
                    let n = nodes.of(&g, [x, y, z]);
                    if n.corner != [x, y, z] {
                        continue;
                    }
                    let key = [x, y + up, z];
                    s.nodes.insert(key);
                    super::node::joins(&g, &n, &mut nodes, &mut near);
                    for o in &near {
                        let other = [o.corner[0], o.corner[1] + up, o.corner[2]];
                        // A wide trunk may be squared differently from another of its cells: keep the node it names.
                        s.nodes.insert(other);
                        // Each join once, from its lower-keyed end.
                        if (key[1], key[2], key[0]) < (other[1], other[2], other[0]) {
                            s.joins.push((key, other));
                        }
                    }
                }
            }
        }
    }
    s
}

/// A grown tree's drawn wood is a tree: one piece (a bamboo clump: one a culm) and no loop anywhere in it, for every
/// species, mature and sapling-grown, across seeds.
#[test]
fn a_grown_trees_drawn_wood_is_a_tree_with_no_loops() {
    use crate::worldgen::{height_of, KINDS};
    for (kind, k) in KINDS.iter().enumerate() {
        for seed in 1..=60u32 {
            let h = height_of(kind, seed.wrapping_mul(0x9E37_79B1));
            for (s, what) in [(skeleton(kind, Some(h), seed), "mature"), (skeleton(kind, None, seed), "young")] {
                assert_eq!(s.loops(), 0, "kind {kind} seed {seed} {what}");
                if k.log != crate::block::BAMBOO {
                    assert_eq!(s.pieces(), 1, "kind {kind} seed {seed} {what}: loose wood");
                }
            }
        }
    }
}

/// A crooked living oak limb out of a trunk, among leaves, with a much thinner limb going on from it.
fn oak_limb(c: &mut Chunk) {
    c.set(8, 2, 8, STONE);
    for y in 3..10 {
        c.set(8, y, 8, OAK_TREE_LOG);
    }
    for (x, y, z) in [(9, 8, 8), (10, 9, 8), (11, 9, 9), (12, 10, 9), (13, 10, 9), (14, 11, 10)] {
        c.set(x, y, z, OAK_TREE_LOG);
    }
    for y in 6..14 {
        for z in 5..13 {
            for x in 5..18 {
                if c.get(x, y, z) == AIR {
                    c.set(x, y, z, LEAVES);
                }
            }
        }
    }
}

/// A ring of a stretch of wood: its middle and radius.
type Hoop = ([f32; 3], f32);

/// Every quad of wood, the twigs of the cutout list too.
fn all_wood(out: &MeshOutput) -> Vec<([[u32; 3]; 4], u32)> {
    quads(out).into_iter().filter(|q| (1..=6).contains(&q.1)).collect()
}

/// The wood's stretches: each its two end rings and the sides round it.
fn stretches(wood: &[([[u32; 3]; 4], u32)]) -> Vec<([Hoop; 2], usize)> {
    let (mut out, mut from) = (Vec::new(), 0);
    for i in 0..wood.len() {
        // A stretch's quads go round it: it is whole when its low ring comes back to where it began.
        if i < from + 2 || wood[i].0[1] != wood[from].0[0] {
            continue;
        }
        let quads = &wood[from..=i];
        let ring = |corner: usize| {
            let ps: Vec<[f32; 3]> = quads.iter().map(|(q, _)| q[corner].map(|v| v as f32 / 100.0 - 2.0)).collect();
            let mid: [f32; 3] = std::array::from_fn(|k| ps.iter().map(|p| p[k]).sum::<f32>() / ps.len() as f32);
            let r = ps.iter().map(|&p| super::dot(super::sub(p, mid), super::sub(p, mid)).sqrt()).fold(0.0, f32::max);
            (mid, r)
        };
        out.push(([ring(0), ring(3)], quads.len()));
        from = i + 1;
    }
    out
}

#[test]
fn oak_twigs_all_grow_out_of_the_wood() {
    // A twig is a 3-sided stretch: the middle of its thick end lies inside some other stretch, so no stick floats.
    let all = stretches(&all_wood(&mesh_single(oak_limb)));
    let inside = |p: [f32; 3], [(a, ra), (b, rb)]: [([f32; 3], f32); 2]| {
        let d = super::sub(b, a);
        let t = (super::dot(super::sub(p, a), d) / super::dot(d, d).max(1e-6)).clamp(0.0, 1.0);
        let off = super::sub(p, std::array::from_fn(|k| a[k] + d[k] * t));
        super::dot(off, off).sqrt() < ra + (rb - ra) * t + 0.015
    };
    let mut twigs = 0;
    for (i, (ends, _)) in all.iter().enumerate().filter(|(_, s)| s.1 == 3) {
        let foot = if ends[0].1 > ends[1].1 { ends[0].0 } else { ends[1].0 };
        assert!(all.iter().enumerate().any(|(j, s)| j != i && inside(foot, s.0)), "a twig floats at {foot:?}");
        twigs += 1;
    }
    assert!(twigs >= 5 * 8, "every limb log throws twigs: {twigs}");
}
#[test]
fn living_limbs_of_natural_woods_are_curved_and_throw_twigs_and_no_others_do() {
    use crate::block::{
        BIRCH_LEAVES, BIRCH_LOG, CHERRY_BLOSSOM, CHERRY_LOG, PINE_LEAVES, PINE_LOG, REDWOOD_LOG, REDWOOD_NEEDLES,
    };
    let wood_of = |leaf: BlockId, log: BlockId| {
        let m = mesh_single(|c| {
            oak_limb(c);
            for i in 0..32 * 32 * 32 {
                let (x, y, z) = (i % 32, i / 32 % 32, i / 1024);
                match c.get(x, y, z) {
                    OAK_TREE_LOG => c.set(x, y, z, log),
                    LEAVES => c.set(x, y, z, leaf),
                    _ => {}
                }
            }
        });
        let limbs = opaque_log_quads(&m).len();
        (limbs, all_wood(&m).len() - limbs)
    };
    let plain = wood_of(LEAVES, SNAG_LOG);
    assert_eq!(plain.1, 0, "a snag has no row in `habit.rs`");
    for (leaf, log) in [(PINE_LEAVES, PINE_LOG), (REDWOOD_NEEDLES, REDWOOD_LOG)] {
        assert_eq!(wood_of(leaf, log).1, 0, "a conifer's needles hide its twigs, so it has none");
    }
    for (leaf, log) in [(LEAVES, OAK_TREE_LOG), (BIRCH_LEAVES, BIRCH_LOG), (CHERRY_BLOSSOM, CHERRY_LOG)] {
        let (limbs, twigs) = wood_of(leaf, log);
        assert!(limbs * 5 > plain.0 * 6, "log {log}: curved limbs take more quads ({limbs} to {})", plain.0);
        // Twigs go to the cutout list, which the host draws only near the camera: two a log, four 3-sided stretches
        // each, from the six limb logs and the trunk's thin top.
        assert!(twigs > 6 * 24 && twigs % 24 == 0, "log {log}: {twigs}");
        assert_eq!(wood_of(AIR, log).1, 0, "bare wood throws none");
    }
}

/// The distant wood of a chunk: `MeshOutput::shaped_far` without its leaf cards.
fn far_wood(out: &MeshOutput) -> Vec<([[u32; 3]; 4], u32)> {
    quads_slice(&out.shaped_far).into_iter().filter(|q| q.1 != 0).collect()
}

#[test]
fn distant_wood_of_every_species_holds_together_with_a_fraction_of_the_quads() {
    use crate::math::IVec3;
    use crate::worldgen::{grow, height_of, KINDS};
    for kind in 0..KINDS.len() {
        for seed in [1u32, 17, 42, 99, 2026] {
            // One tree in the middle of a chunk column, meshed chunk by chunk.
            let mut cols: [Chunk; 2] = [Chunk::uniform(AIR), Chunk::uniform(AIR)];
            for i in 0..32 * 32 * 4 {
                cols[0].set(i % 32, i / 1024, i / 32 % 32, STONE);
            }
            let h = height_of(kind, seed.wrapping_mul(0x9E37_79B1));
            grow(kind, IVec3::new(16, 3, 16), h, seed, crate::worldgen::WORLDGEN_VERSION, |p, b, _| {
                if (0..32).contains(&p.x) && (0..32).contains(&p.z) && (4..64).contains(&p.y) {
                    cols[(p.y / 32) as usize].set(p.x as usize, (p.y % 32) as usize, p.z as usize, b);
                }
            });
            let air = Chunk::uniform(AIR);
            let (mut wood, mut near) = (Vec::new(), 0);
            for cy in 0..2 {
                let mut refs = [&air; 27];
                refs[neighbor_index(0, 0, 0)] = &cols[cy];
                refs[neighbor_index(0, if cy == 0 { 1 } else { -1 }, 0)] = &cols[1 - cy];
                let mut mesher = Mesher::new();
                mesher.set_origin([0, cy as i32 * 32, 0]);
                let m = mesher.mesh(&refs, &DAYLIGHT, None);
                near += opaque_log_quads(&m).len();
                let up = |p: [u32; 3]| [p[0], p[1] + cy as u32 * 3200, p[2]];
                wood.extend(far_wood(&m).into_iter().map(|(q, k)| (q.map(up), k)));
            }
            let tag = format!("species {kind} seed {seed}");
            // Oaks and birches a quarter to a third; a crooked cherry, a fork at every other log, about half.
            let share = if kind <= 3 { 40 } else { 60 };
            assert!(wood.len() * 100 < near * share, "{tag}: {} quads for {near} near ones", wood.len());
            assert!(wood.iter().all(|q| q.1 < 4), "{tag}: a living tree shows no cut");
            // Each end of a stretch is a point, stands on the ground, or lies in or on another stretch.
            let all = stretches(&wood);
            assert_eq!(all.iter().map(|s| s.1).sum::<usize>(), wood.len(), "{tag}: every quad is part of a whole ring");
            for (i, (ends, _)) in all.iter().enumerate() {
                for &(p, r) in ends {
                    let held = r < 0.05
                        || p[1] < 4.05
                        || all.iter().enumerate().any(|(j, &([(a, ra), (b, rb)], _))| {
                            let d = super::sub(b, a);
                            let t = (super::dot(super::sub(p, a), d) / super::dot(d, d).max(1e-6)).clamp(0.0, 1.0);
                            let off = super::sub(p, std::array::from_fn(|k| a[k] + d[k] * t));
                            j != i && super::dot(off, off).sqrt() < ra + (rb - ra) * t + 0.05
                        });
                    assert!(held, "{tag}: a stretch ends in the air at {p:?}, {r} thick");
                }
            }
        }
    }
}

#[test]
fn a_distant_stump_shows_its_cut_and_logs_come_last_among_the_opaque_quads() {
    let stump = |c: &mut Chunk| {
        c.set(5, 4, 5, STONE);
        for y in 5..8 {
            c.set(5, y, 5, OAK_TREE_LOG);
        }
    };
    let far = far_wood(&mesh_single(stump));
    assert_eq!(far.iter().filter(|q| q.1 == END_Y).count(), super::far::sides(0.4) / 2, "one cut, on top");
    assert!(closed(&far_wood(&mesh_single(|c| c.set(5, 5, 5, OAK_TREE_LOG)))), "a lone log is closed");
    // The host takes the opaque list's last quads without the rigid mark for the logs the far wood stands in for.
    let m = mesh_single(|c| {
        stump(c);
        c.set(12, 5, 12, crate::block::WOOD_FENCE);
        c.set(2, 5, 2, LOG);
    });
    let rigid: Vec<bool> = m.shaped[..m.shaped_opaque as usize * 12].chunks(12).map(|q| q[0] & 1 << 30 != 0).collect();
    let first_log = rigid.iter().position(|r| !r).unwrap();
    assert!(first_log > 0 && rigid[first_log..].iter().all(|r| !r), "blocks, then logs");
}
