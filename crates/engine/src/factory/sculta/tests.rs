//! The generated registry must fit the packed mesh id, give every entry at least one tier, clamp tiers, and hold
//! motions and anchors the driver can use; the smelter's flue smokes only on the tiers that burn fuel. Authored
//! meshes stay inside the footprint (one block of chimney above it) and a straight belt's rail corners stay in
//! the original hit hull.

use super::*;
use crate::block::{SMELTER, STONE};
use crate::factory::render::{MESH_IDS, MESH_TINTS};
use std::collections::BTreeSet;

#[test]
fn every_mesh_has_a_unique_valid_id_and_bounds() {
    let mut ids = BTreeSet::new();
    for &block in meshes::ALL {
        let bodies = meshes::bodies(block);
        assert!(!bodies.is_empty(), "{block} has no body");
        let moving = meshes::parts(block).iter().flat_map(|tiers| tiers.iter().map(|m| m.mesh));
        let variants = meshes::variants(block).iter().flat_map(|(_, tiers)| tiers.iter().copied());
        for mesh in bodies.iter().copied().chain(moving).chain(variants) {
            assert!(mesh.id > 0 && mesh.id < MESH_IDS && ids.insert(mesh.id), "mesh id {}", mesh.id);
            assert!(mesh.centre.iter().all(|v| v.is_finite()));
            assert!(mesh.size.iter().all(|v| v.is_finite() && *v > 0.0));
        }
    }
}

#[test]
fn motions_and_anchors_are_usable() {
    for &block in meshes::ALL {
        for tiers in meshes::parts(block) {
            assert!(!tiers.is_empty(), "{block} has a part with no tiers");
            for m in tiers.iter().map(|m| m.motion) {
                assert!(matches!(m.copies, 1 | 2 | 4), "{block} copies {}", m.copies);
                let numbers = [m.rate, m.amp, m.base, m.rest, m.stagger].into_iter().chain(m.pivot).chain(m.axis);
                assert!(numbers.into_iter().all(f64::is_finite), "{block} {m:?}");
            }
        }
        for a in meshes::anchors(block).iter().flat_map(|t| t.iter()) {
            assert!(a.at.iter().all(|v| v.is_finite()) && a.size > 0.0, "{block} {a:?}");
        }
    }
}

#[test]
fn tiers_past_the_last_use_the_last_and_unknown_blocks_have_none() {
    let last = *meshes::bodies(SMELTER).last().unwrap();
    assert_eq!(body(SMELTER, 200).unwrap().id, last.id);
    assert_eq!(body(SMELTER, 0).unwrap().id, meshes::bodies(SMELTER)[0].id);
    assert!(body(STONE, 0).is_none() && parts(STONE, 0).next().is_none() && anchors(STONE, 0).is_empty());
    assert_eq!(parts(SMELTER, 200).count(), meshes::parts(SMELTER).len());
}

#[test]
fn every_item_model_has_usable_meshes_of_its_own() {
    let mut blocks = BTreeSet::new();
    for &block in meshes::ALL {
        blocks.extend(meshes::bodies(block).iter().map(|m| m.id));
    }
    let mut seen = 0;
    for id in 0..crate::item::ITEM_COUNT as u16 {
        let Some(model) = item(ItemId(id)) else { continue };
        seen += 1;
        assert!(model.tint < MESH_TINTS && ItemId(id).as_block().is_none(), "item {id}");
        for mesh in std::iter::once(model.body).chain(model.pieces.iter().map(|p| p.mesh)) {
            assert!(mesh.id > 0 && mesh.id < MESH_IDS && !blocks.contains(&mesh.id), "item {id}: mesh {}", mesh.id);
            assert!(mesh.size.iter().all(|v| v.is_finite() && *v > 0.0));
        }
        assert!(model.pieces.iter().all(|p| model.piece(p.name).is_some_and(|m| m.id == p.mesh.id)), "item {id}");
    }
    assert!(seen >= 10, "{seen} items");
}

#[test]
fn only_fuel_burning_smelters_have_a_smoking_flue() {
    let smoke = |tier| anchors(SMELTER, tier).iter().filter(|a| a.kind == AnchorKind::Smoke).count();
    assert_eq!([0, 1, 2, 3, 4].map(smoke), [1, 1, 0, 0, 0]);
    assert!(smokes(SMELTER) && !smokes(STONE));
}

#[test]
fn a_working_smelter_smokes_from_its_flue_anchor_turned_with_the_machine() {
    use crate::factory::process::{spec, Processor, Status};
    use crate::factory::smoke::SmokeTrack;
    use crate::math::{IVec3, Vec3};
    let sources = |tier, status, dir| {
        let mut p = Processor::new(IVec3::new(3, 70, 4), spec(SMELTER).unwrap(), tier);
        (p.status, p.dir) = (status, dir);
        let mut track = SmokeTrack::default();
        track.begin_frame(0.016, 2.0);
        p.record_smoke(&mut track, Vec3::new(0.0, 0.0, 0.0), 1.0, true);
        track.active()
    };
    let flue = anchors(SMELTER, 0)[0].at;
    for dir in 0..4u8 {
        let found = sources(0, Status::Working, dir);
        assert_eq!(found.len(), 1, "one flue, dir {dir}");
        let p = Processor::new(IVec3::new(3, 70, 4), spec(SMELTER).unwrap(), 0);
        let centre = p.footprint().centre(dir);
        let [x, y, z] = flue;
        let (s, c) = [(0.0, 1.0), (1.0, 0.0), (0.0, -1.0), (-1.0, 0.0)][usize::from(dir)];
        let want = centre + Vec3::new(c * x - s * z, y, s * x + c * z);
        assert!((found[0].1 - want).length() < 1e-6, "dir {dir}: {:?} vs {want:?}", found[0].1);
    }
    assert!(sources(0, Status::NoInput, 0).is_empty(), "idle");
    assert!(sources(2, Status::Working, 0).is_empty(), "electric Mk3 has no flue");
}

/// Quantization slack on a mesh bound. Not a licence for a side overhang.
const EDGE: f64 = 0.02;
/// One block above the footprint. The old smelter flue already rose past its cell, and the authored chimneys do too.
/// A side or the floor still has to stay inside.
const ABOVE: f64 = 1.0;
/// Same `(sin, cos)` as `process::model::DIR_SC` and `belt_model::local`.
const DIR_SC: [(f64, f64); 4] = [(0.0, 1.0), (1.0, 0.0), (0.0, -1.0), (-1.0, 0.0)];

#[test]
fn authored_meshes_stay_inside_their_footprint_and_belt_rails_inside_the_hit_hull() {
    use crate::block::BELT;
    use crate::factory::footprint::SINGLE;
    use crate::factory::process::spec;

    let mut outside = Vec::new();
    for &block in meshes::ALL {
        let bodies = meshes::bodies(block);
        if block == BELT {
            assert!(meshes::parts(block).is_empty(), "a belt part would need the cell-bottom frame");
            for (tier, mesh) in bodies.iter().enumerate() {
                belt_inside_cell_and_hit_hull(tier as u8, mesh);
            }
            for (name, tiers) in meshes::variants(block) {
                assert_eq!(tiers.len(), bodies.len());
                for mesh in *tiers {
                    for dir in 0..4 {
                        for [x, y, z] in belt_cell_corners(mesh, dir) {
                            assert!((-EDGE..=1.0 + EDGE).contains(&x) && (-EDGE..=1.0 + EDGE).contains(&z));
                            let height = if *name == "ramp" { 1.26 } else { 0.26 };
                            assert!((-EDGE..=height + EDGE).contains(&y));
                        }
                    }
                }
            }
            continue;
        }
        if matches!(block, crate::block::LIFT | crate::block::UNDERPASS_IN | crate::block::POWER_BELT) {
            let max_y = match block {
                crate::block::LIFT => 1.26,
                crate::block::POWER_BELT => 0.85,
                _ => 0.67,
            };
            let variants = meshes::variants(block)
                .iter()
                .filter(|(name, _)| *name != "carrier")
                .flat_map(|(_, tiers)| tiers.iter());
            for mesh in bodies.iter().chain(variants) {
                for dir in 0..4 {
                    for [x, y, z] in belt_cell_corners(mesh, dir) {
                        assert!((-EDGE..=1.0 + EDGE).contains(&x) && (-EDGE..=1.0 + EDGE).contains(&z));
                        assert!((-EDGE..=max_y + EDGE).contains(&y));
                    }
                }
            }
            continue;
        }
        if block == crate::block::POLE {
            // Ordinary poles stand two blocks tall (`POLE_RISE = 1.0`, top insulator cap at y = +1.575).
            let variants = meshes::variants(block).iter().flat_map(|(_, tiers)| tiers.iter());
            for mesh in bodies.iter().chain(variants) {
                for p in aabb_corners(mesh.centre, mesh.size) {
                    assert!(
                        p[0].abs() <= 0.5 + EDGE
                            && p[2].abs() <= 0.5 + EDGE
                            && (-0.5 - EDGE..=1.60 + EDGE).contains(&p[1]),
                        "pole mesh {} corner {p:?} outside 1x2x1 pole envelope",
                        mesh.id
                    );
                }
            }
            continue;
        }
        if block == crate::block::LONG_POLE {
            for p in bodies.iter().flat_map(|mesh| aabb_corners(mesh.centre, mesh.size)) {
                assert!(p[0].abs() <= 1.0 && p[1].abs() <= 2.0 + EDGE && p[2].abs() <= 1.0, "tower corner {p:?}");
            }
            continue;
        }
        if block == crate::block::SIGN {
            let variants = meshes::variants(block).iter().flat_map(|(_, tiers)| tiers.iter());
            for mesh in bodies.iter().chain(variants) {
                for p in aabb_corners(mesh.centre, mesh.size) {
                    check_inside(&mut outside, mesh.id, [1.0, 0.5, 0.5], p);
                }
            }
            continue;
        }
        if block == crate::block::STREET {
            for p in bodies.iter().flat_map(|mesh| aabb_corners(mesh.centre, mesh.size)) {
                assert!(p[0].abs() <= 0.5 && p[1].abs() <= 2.0 + EDGE && p[2].abs() <= 0.5, "street lamp corner {p:?}");
            }
            continue;
        }
        if block == crate::block::BED {
            for mesh in bodies {
                for p in aabb_corners(mesh.centre, mesh.size) {
                    assert!(
                        p[0].abs() <= 0.5 + EDGE && p[2].abs() <= 1.0 + EDGE && (-EDGE..=1.05 + EDGE).contains(&p[1]),
                        "bed mesh {} corner {p:?} outside 1x1x2 ground-origin bed envelope",
                        mesh.id
                    );
                }
            }
            continue;
        }
        let footprint = spec(block).map(|s| s.footprint).unwrap_or(SINGLE);
        // `Footprint::size` is `[width_x, depth_z, height_y]`, whereas mesh bounds are `[x, y, z]`.
        let [w, d, h] = footprint.size;
        let mut half = [w, h, d].map(|v| f64::from(v) / 2.0);
        if matches!(block, crate::block::LOADING_DOCK | crate::block::UNLOADING_DOCK) {
            // A dock is a gantry over the cars: it stands a little out at both sides of its cell and three high.
            half = [0.8, 1.7, 0.6];
        }
        // The launch tower stands as tall as the rocket, its crane's hook swinging from the top.
        let top = if block == crate::block::LAUNCH_SITE { 15.1 } else { half[1] + ABOVE };
        for (tier, mesh) in bodies.iter().enumerate() {
            for corner in aabb_corners(mesh.centre, mesh.size) {
                check_under(&mut outside, mesh.id, half, top, corner);
            }
            for part in meshes::parts(block) {
                let moving = &part[tier];
                for corner in part_corners(moving) {
                    check_under(&mut outside, moving.mesh.id, half, top, corner);
                }
            }
        }
    }
    outside.dedup_by_key(|(id, _)| *id);
    assert!(outside.is_empty(), "outside their footprints (up to {ABOVE} above): {outside:#?}");
}

/// Straight-rail corners, in the cell frame `frame_geometry` uses, must sit in the original hit hull.
fn belt_inside_cell_and_hit_hull(tier: u8, mesh: &Mesh) {
    use crate::factory::belt::Belt;
    use crate::factory::belt_shape::Shape;
    use crate::hitbox::Boxes;
    use crate::math::{IVec3, Vec3};

    for dir in 0..4u8 {
        let belt = Belt::new(IVec3::new(2, 0, 2), dir, Shape::Flat, tier);
        let mut hit = Vec::new();
        belt.frame_hit(&mut hit, Vec3::ZERO);
        let hull = Boxes::from_instances(&hit).expect("belt hull");
        let up = Vec3::new(0.0, 1.0, 0.0);
        for corner in belt_cell_corners(mesh, dir) {
            let at = Vec3::new(corner[0], corner[1], corner[2]);
            assert_eq!(
                hull.enter(at, up),
                Some(0.0),
                "belt mk{} dir {dir} mesh {} corner {corner:?} misses the rail hull",
                tier + 1,
                mesh.id
            );
            let in_cell = (-EDGE..=1.0 + EDGE).contains(&corner[0])
                && (-EDGE..=1.0 + EDGE).contains(&corner[2])
                && (-EDGE..=1.0 + ABOVE).contains(&corner[1]);
            assert!(in_cell, "belt mesh {} leaves its cell: {corner:?}", mesh.id);
        }
    }
}

fn check_inside(outside: &mut Vec<(u32, String)>, id: u32, half: [f64; 3], p: [f64; 3]) {
    check_under(outside, id, half, half[1] + ABOVE, p);
}

/// [`check_inside`] with the height `top` a model may reach.
fn check_under(outside: &mut Vec<(u32, String)>, id: u32, half: [f64; 3], top: f64, p: [f64; 3]) {
    let inside = p[0].abs() <= half[0] + EDGE && p[2].abs() <= half[2] + EDGE && p[1] >= -half[1] - EDGE && p[1] <= top;
    if !inside {
        outside.push((id, format!("corner {p:?} outside half {half:?}")));
    }
}

/// The eight corners of an axis-aligned mesh.
fn aabb_corners(centre: [f64; 3], size: [f32; 3]) -> [[f64; 3]; 8] {
    let h = size.map(|v| f64::from(v) / 2.0);
    let mut out = [[0.0; 3]; 8];
    let mut i = 0;
    for x in [centre[0] - h[0], centre[0] + h[0]] {
        for y in [centre[1] - h[1], centre[1] + h[1]] {
            for z in [centre[2] - h[2], centre[2] + h[2]] {
                out[i] = [x, y, z];
                i += 1;
            }
        }
    }
    out
}

/// Belt mesh corners in cell space. The recipe's origin is the cell bottom, then `local` turns it (`belt_model`).
fn belt_cell_corners(mesh: &Mesh, dir: u8) -> [[f64; 3]; 8] {
    let (s, c) = DIR_SC[usize::from(dir)];
    let mut out = aabb_corners(mesh.centre, mesh.size);
    for p in &mut out {
        let (x, z) = (p[0], p[2]);
        *p = [0.5 + c * x - s * z, p[1], 0.5 + s * x + c * z];
    }
    out
}

/// Where an animated part can reach, using the same turns as `hybrid::draw_dynamic`: spin is the whole circle,
/// slide and hinge are the rest pose and both ends of the travel (and a hinge's highest points in between).
fn part_corners(moving: &Moving) -> Vec<[f64; 3]> {
    let (mesh, mo) = (moving.mesh, moving.motion);
    let copies = usize::from(mo.copies);
    let mut points = Vec::new();
    let mut push = |p: [f64; 3]| {
        for q in 0..copies {
            points.push(turn_y(p, q * 4 / copies));
        }
    };
    match mo.kind {
        Kind::Spin | Kind::Sway => {
            for corner in aabb_corners(mesh.centre, mesh.size) {
                let at = add(mo.pivot, corner);
                let r = (at[0] - mo.pivot[0]).hypot(at[2] - mo.pivot[2]);
                let y = at[1];
                for (x, z) in [
                    (mo.pivot[0] + r, mo.pivot[2]),
                    (mo.pivot[0] - r, mo.pivot[2]),
                    (mo.pivot[0], mo.pivot[2] + r),
                    (mo.pivot[0], mo.pivot[2] - r),
                ] {
                    push([x, y, z]);
                }
            }
        }
        Kind::Slide => {
            for d in travel(mo.rest, mo.amp) {
                let centre = add(add(mo.pivot, mesh.centre), mo.axis.map(|v| v * d));
                for corner in aabb_corners(centre, mesh.size) {
                    push(corner);
                }
            }
        }
        Kind::Turn | Kind::Rock => {
            // The whole circle about its axis: along it the corner stays, across it goes round.
            let k = mo.axis;
            for corner in aabb_corners(mesh.centre, mesh.size) {
                let along: f64 = (0..3).map(|i| corner[i] * k[i]).sum();
                let r = (0..3).map(|i| (corner[i] - k[i] * along).powi(2)).sum::<f64>().sqrt();
                for i in 0..3 {
                    let wide = r * (1.0 - k[i] * k[i]).sqrt();
                    for s in [-wide, wide] {
                        let mut p = k.map(|v| v * along);
                        p[i] += s;
                        push(add(mo.pivot, p));
                    }
                }
            }
        }
        Kind::Level | Kind::Run => {
            for d in [0.0, mo.amp] {
                let centre = add(add(mo.pivot, mesh.centre), mo.axis.map(|v| v * d));
                for corner in aabb_corners(centre, mesh.size) {
                    push(corner);
                }
            }
        }
        Kind::Hinge if mo.amp >= std::f64::consts::PI => {
            // The working swing covers a full turn about X, so each corner reaches its circle, plus wherever it rests.
            for corner in aabb_corners(mesh.centre, mesh.size) {
                let r = corner[1].hypot(corner[2]);
                for p in [[corner[0], r, 0.0], [corner[0], -r, 0.0], [corner[0], 0.0, r], [corner[0], 0.0, -r]] {
                    push(add(mo.pivot, p));
                }
                push(add(mo.pivot, rot_x(corner, mo.rest)));
            }
        }
        Kind::Hinge => {
            for pitch in hinge_pitches(&mesh, &mo) {
                for corner in aabb_corners(mesh.centre, mesh.size) {
                    push(add(mo.pivot, rot_x(corner, pitch)));
                }
            }
        }
    }
    points
}

/// Rest, and both ends of a slide (`amp * sin` reaches ±amp while it works).
fn travel(rest: f64, amp: f64) -> Vec<f64> {
    let mut offsets = vec![rest, amp, -amp];
    offsets.sort_by(f64::total_cmp);
    offsets.dedup_by(|a, b| (*a - *b).abs() < 1e-12);
    offsets
}

/// Rest, the ends of the swing, and any pitch in between where a corner is as high or as far as it gets.
fn hinge_pitches(mesh: &Mesh, mo: &Motion) -> Vec<f64> {
    let (lo, hi) = (mo.base - mo.amp, mo.base + mo.amp);
    let mut pitches = vec![mo.rest, lo, hi];
    if hi - lo >= std::f64::consts::TAU {
        return pitches;
    }
    for corner in aabb_corners(mesh.centre, mesh.size) {
        let ph = corner[2].atan2(corner[1]);
        for p in [-ph, std::f64::consts::PI - ph, std::f64::consts::FRAC_PI_2 - ph, -std::f64::consts::FRAC_PI_2 - ph] {
            let p = lo + (p - lo).rem_euclid(std::f64::consts::TAU);
            if p <= hi + 1e-9 {
                pitches.push(p);
            }
        }
    }
    pitches
}

fn rot_x(p: [f64; 3], pitch: f64) -> [f64; 3] {
    let (s, c) = pitch.sin_cos();
    [p[0], c * p[1] - s * p[2], s * p[1] + c * p[2]]
}

fn turn_y(p: [f64; 3], quarter: usize) -> [f64; 3] {
    let (s, c) = DIR_SC[quarter & 3];
    [c * p[0] - s * p[2], p[1], s * p[0] + c * p[2]]
}

fn add(a: [f64; 3], b: [f64; 3]) -> [f64; 3] {
    [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
}

#[test]
fn starter_miners_and_storage_emit_authored_meshes_and_preserve_6face_basis() {
    use crate::block::{COAL_MINER, MINER, STORAGE};
    use crate::factory::render::{INSTANCE_FLOATS, MESH_SHIFT, PITCH};
    use crate::factory::{Factory, MinerStatus, FACES};
    use crate::math::{IVec3, Vec3};
    use crate::world::World;

    let mesh_ids = |out: &[f32]| -> Vec<u32> {
        out.chunks_exact(INSTANCE_FLOATS).map(|r| (r[11] as u32) >> MESH_SHIFT).filter(|&id| id > 0).collect()
    };

    // Storage Box Mk1-Mk5 static geometry uses a single authored mesh per tier.
    for tier in 0..5u8 {
        let mut s = crate::factory::Storage::new(IVec3::ZERO);
        s.set_tier(tier);
        let mut out = Vec::new();
        s.write_static(&mut out, Vec3::ZERO);
        assert_eq!(out.len(), INSTANCE_FLOATS, "storage Mk{} static mesh", tier + 1);
        assert_eq!(mesh_ids(&out), vec![body(STORAGE, tier).unwrap().id]);
    }

    // Burner Miner and Electric Miner Mk1-Mk5 emit body, yoke and rotor across all 6 drill faces and spin phases,
    // with exact box-glsl Euler reconstruction (R_y(yaw) * R_z(roll) * R_x(pitch)) free of gimbal lock.
    for (block, tier) in [(COAL_MINER, 0u8), (MINER, 0), (MINER, 4)] {
        let expect_body = body(block, tier).unwrap().id;
        let expect_parts: Vec<u32> = parts(block, tier).map(|p| p.mesh.id).collect();
        assert_eq!(expect_parts.len(), 2);
        for drill in 0..6u8 {
            let (mut world, mut f) = (World::new(1, 2), Factory { by_hand: true, ..Factory::default() });
            let pos = IVec3::new(0, 64, 0);
            f.place(&mut world, block, pos, 0, pos + FACES[drill as usize], tier);
            f.miners[0].status = MinerStatus::Running;
            f.miners[0].draw_rate = 1.0;
            for step in 0..8 {
                let t = f64::from(step) * (std::f64::consts::PI / 96.0);
                let mut out = Vec::new();
                f.write_instances(&mut out, Vec3::new(0.5, 64.5, 0.5), t, 40.0);
                let ids = mesh_ids(&out);
                assert!(ids.contains(&expect_body), "block {block} d{drill} missing body");
                for pid in &expect_parts {
                    assert!(ids.contains(pid), "block {block} d{drill} missing part {pid}");
                }
                // Check every emitted mesh's local +Y maps to -FACES[drill] (away from the ore block).
                let want_up = FACES[drill as usize].as_vec3() * -1.0;
                for r in out.chunks_exact(INSTANCE_FLOATS).filter(|r| (r[11] as u32) >> MESH_SHIFT > 0) {
                    let (sy, cy) = f64::from(r[3]).sin_cos();
                    let (sp, cp) = f64::from(r[PITCH]).sin_cos();
                    let (sr, cr) = f64::from(r[PITCH + 1]).sin_cos();
                    // Column 1 of R_y(yaw) * R_z(roll) * R_x(pitch):
                    let r1 = [-sr * cp, cr * cp, sp];
                    let up = Vec3::new(cy * r1[0] - sy * r1[2], r1[1], sy * r1[0] + cy * r1[2]);
                    assert!((up - want_up).length() < 1e-4, "block {block} d{drill} t={t}: up {up:?} vs {want_up:?}");
                }
            }
        }
    }
}
