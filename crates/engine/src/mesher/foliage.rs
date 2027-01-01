//! Leaves as cards: each leaf block of the chunk becomes a few cutout cards of leaves in the shaped list
//! (`shaped.rs`), not a cube and not one smooth mass. A card is one whole painted twig (`sprig.rs`) or palm frond
//! (`palm.rs`). Cards overlap their neighbours, stray a little from the grid and lie as the species' twigs do
//! (`style.rs`: reaching out and up, hanging, in flat layers), each growing out of the wood or another twig (`grow.rs`),
//! so a crown has a ragged edge and gaps, and the branches inside show through them. Their light comes from the crown's
//! shape, not the card's: the normal points out of the crown (the open cells around the leaf), so a crown is
//! lit as one rounded volume, and a leaf deep inside it is shaded. Cards are drawn from both sides. A chunk's outer leaves
//! come first in its list, so from wherever it is seen they hide most of the inner ones before those are lit.
//!
//! Invariants: a leaf block's cards depend only on the blocks within `TreeGrid::REACH` of it (`tree_grid.rs`) and its world cell
//! (their scatter is a hash of it), so they are the same whichever chunk was meshed before; each chunk draws its own
//! leaves' cards and no others. To give a leaf block its own look: a row in `style.rs`.

use super::logs::Wood;
use super::shaped::{pack, Shaped, Vert, KIND_CARD};
use super::tree_grid::{TreeGrid, STEP_Y, STEP_Z};
use super::{pidx, N};
use crate::block::{is_leaves, BlockId, PALM_FRONDS};
use crate::math::hash3;

mod grow;
mod palm;
mod phenology;
mod season;
mod sprig;
mod style;
use grow::Growth;
pub use season::{pack_foliage, pack_ground, season_layers, sheds_litter, species_of, SPECIES_COUNT};
use style::{style_of, twig, Style};

const SEED: u32 = 0x1EAF_CA2D;
/// How far round a leaf the crown's shape is read, in blocks.
const WINDOW: i32 = 2;
/// Far-LOD card scale (> 64 blocks from camera): fewer, larger cards keep the crown silhouette intact (GFX-LEAF).
const FAR_SCALE: f32 = 1.55;
const FACES: [[i32; 3]; 6] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

/// Every leaf block of the chunk as cards, into `out`'s cutout list. `origin` is the chunk's lowest world block,
/// `wood` what `mesh_logs` found out about the logs.
pub fn mesh_leaves(g: &TreeGrid, wood: Wood, light: &[u8], origin: [i32; 3], out: &mut Shaped) {
    let mut growth = Growth::new(wood);
    let mut leaves = Vec::new();
    for y in 0..N as i32 {
        for z in 0..N as i32 {
            for x in 0..N as i32 {
                let b = g.at(x, y, z);
                if is_leaves(b) {
                    let c = [x, y, z];
                    leaves.push((around(g, c), c, b));
                }
            }
        }
    }
    for (a, c, b) in outer_first(&leaves) {
        leaf(g, &mut growth, light, origin, a, *c, *b, out);
    }
}

/// `leaves` by how much tree is round them, the least first, else in the order they came (a counting sort: small in wasm).
fn outer_first(leaves: &[(Around, [i32; 3], BlockId)]) -> impl Iterator<Item = &(Around, [i32; 3], BlockId)> {
    const MOST: usize = ((2 * WINDOW + 1) * (2 * WINDOW + 1) * (2 * WINDOW + 1)) as usize;
    let mut at = [0; MOST + 1];
    for l in leaves {
        at[l.0.full as usize + 1] += 1;
    }
    for i in 0..MOST {
        at[i + 1] += at[i];
    }
    let mut order = vec![0; leaves.len()];
    for (i, l) in leaves.iter().enumerate() {
        let to = &mut at[l.0.full as usize];
        order[*to] = i;
        *to += 1;
    }
    order.into_iter().map(|i| &leaves[i])
}

/// What a leaf sees round it: its open faces, the way out of its crown, and how deep in it it is (0..1).
struct Around {
    open: usize,
    out: [f32; 3],
    depth: f32,
    /// How many of the blocks round it are tree.
    full: u32,
}

/// Precomputed inverse-squared direction weights `(dx, dy, dz) / (dx² + dy² + dz²)` for the 5×5×5 crown window.
const CROWN_SIDE: usize = (2 * WINDOW + 1) as usize;
const CROWN_WEIGHT: [[f32; 3]; CROWN_SIDE * CROWN_SIDE * CROWN_SIDE] = {
    let mut w = [[0.0f32; 3]; CROWN_SIDE * CROWN_SIDE * CROWN_SIDE];
    let mut iy = 0;
    while iy < CROWN_SIDE {
        let dy = iy as i32 - WINDOW;
        let mut iz = 0;
        while iz < CROWN_SIDE {
            let dz = iz as i32 - WINDOW;
            let mut ix = 0;
            while ix < CROWN_SIDE {
                let dx = ix as i32 - WINDOW;
                let d2 = (dx * dx + dy * dy + dz * dz) as f32;
                if d2 > 0.0 {
                    w[(iy * CROWN_SIDE + iz) * CROWN_SIDE + ix] = [dx as f32 / d2, dy as f32 / d2, dz as f32 / d2];
                }
                ix += 1;
            }
            iz += 1;
        }
        iy += 1;
    }
    w
};

/// `around` for a leaf in the chunk (so its window lies in the grid), reading the grid's tree mask row by row.
fn around(g: &TreeGrid, c: [i32; 3]) -> Around {
    let centre = TreeGrid::index(c[0], c[1], c[2]);
    let tree = |d: [i32; 3]| {
        let off = d[1] as isize * STEP_Y as isize + d[2] as isize * STEP_Z as isize + d[0] as isize;
        g.tree_at((centre as isize + off) as usize)
    };
    let (mut o, mut full) = ([0f32; 3], 0u32);
    let mut wi = 0usize;
    for dy in -WINDOW..=WINDOW {
        for dz in -WINDOW..=WINDOW {
            let row = TreeGrid::index(c[0] - WINDOW, c[1] + dy, c[2] + dz);
            for k in 0..CROWN_SIDE {
                if g.tree_at(row + k) {
                    full += 1;
                } else {
                    let w = CROWN_WEIGHT[wi];
                    o[0] += w[0];
                    o[1] += w[1];
                    o[2] += w[2];
                }
                wi += 1;
            }
        }
    }
    full = full.saturating_sub(1); // exclude the leaf itself at the centre of the window
    let len = dot(o, o).sqrt();
    let out = if len < 0.3 { unit([o[0], o[1] + 0.3, o[2]]) } else { o.map(|v| v / len) };
    let side = (2 * WINDOW + 1) as f32;
    let open = FACES.iter().filter(|&&d| !tree(d)).count();
    Around { open, out, depth: full as f32 / (side * side * side - 1.0), full }
}

/// The way out of the crown at `c`, for the wood in it (`logs/limbs.rs`).
pub(super) fn way_out(g: &TreeGrid, c: [i32; 3]) -> [f32; 3] {
    around(g, c).out
}

#[inline(never)]
#[allow(clippy::too_many_arguments)]
fn leaf(
    g: &TreeGrid,
    growth: &mut Growth,
    light: &[u8],
    origin: [i32; 3],
    a: &Around,
    c: [i32; 3],
    b: BlockId,
    out: &mut Shaped,
) {
    let st = style_of(b);
    let count = if a.open == 0 { st.buried } else { st.cards };
    let w = [origin[0] + c[0], origin[1] + c[1], origin[2] + c[2]];
    let card = Card {
        cell: c,
        light: light[pidx(c[0] as usize + 1, c[1] as usize + 1, c[2] as usize + 1)],
        occlusion: (7.0 - ((a.depth - 0.3).max(0.0) * 9.0)).round().clamp(1.0, 7.0) as u32,
        lit: unit([a.out[0] * 0.75, a.out[1] * 0.75 + 0.25, a.out[2] * 0.75]),
        block: b,
        fall: hash3(SEED ^ 0xFA11, w[0], w[1], w[2]) & 63,
    };
    if b == PALM_FRONDS {
        let crown = palm::palm_crown(g, c);
        card.palm_fronds(&st, a.out, crown, w, out);
        return;
    }
    let stem = growth.stem(g, c);
    for k in 0..count {
        let h = hash3(SEED ^ k.wrapping_mul(0x9E37_79B9), w[0], w[1], w[2]);
        let h2 = hash3(h, w[2], w[0], w[1]);
        card.sprig(&st, a.out, &stem, k, [h, h2], 1.0, false, out);
        // Far-LOD canopy: skip buried blocks and half of dense crown faces/edges (open <= 2 with high depth),
        // emitting one larger card per kept exposed block so distant crowns keep their silhouette at ~1/4..1/5 the vertices.
        if k == 0 && (a.open >= 3 || (a.open > 0 && (a.depth <= 0.40 || ((w[0] + w[1] + w[2]) & 1) == 0))) {
            card.sprig(&st, a.out, &stem, k, [h, h2], FAR_SCALE, true, out);
        }
    }
}

/// A value in -1..=1 from five bits of `h` (`i` picks which).
fn r(h: u32, i: u32) -> f32 {
    ((h >> (i * 5)) & 31) as f32 / 31.0 * 2.0 - 1.0
}

/// What a leaf block's cards share.
#[derive(Clone, Copy)]
struct Card {
    cell: [i32; 3],
    light: u8,
    occlusion: u32,
    lit: [f32; 3],
    block: BlockId,
    /// When its main twig falls among those as far from the wood, 0..64.
    fall: u32,
}

impl Card {
    /// The texture layer of its species' twig `pick`, with the species in its paint bits.
    fn layer(&self, pick: u32) -> u16 {
        twig(self.block, pick) | (u16::from(species_of(self.block)) << 11)
    }

    /// A card vertex: `u` 0 or 1 across, `v` 0, 1 or 2 halves down its texture (2 is the stalk), shown once, edge to
    /// edge. `drop` 0..64 is when the card falls (`shaped.ts` scrambles the bits that say so, undone here), `carries`
    /// whether other twigs grow on it, and `sway` 0..1.25 how much of the wind it takes there.
    fn vert(&self, off: [f32; 3], u: u32, v: u32, drop: u32, carries: bool, sway: f32) -> [u32; 3] {
        let hash = ((drop + 64 - 13) * 37) & 63;
        let sway = ((sway * 12.0).round_ties_even() as u32).min(15);
        let bits = u | v << 1 | (hash & 15) << 3 | u32::from(carries) << 7 | sway << 8;
        let vert = Vert {
            cell: self.cell,
            off,
            normal: self.lit,
            u: bits as f32 / 256.0,
            kind: KIND_CARD,
            occlusion: self.occlusion,
            light: self.light,
            layer: 0,
        };
        let mut w = pack(&vert);
        // Bits 30..32 of word 0 carry 2 extra hash bits (paired with `part` in word 1) for gradual per-card leaf drop.
        w[0] |= (hash >> 4) << 30;
        w
    }
}

fn cross(a: [f32; 3], b: [f32; 3]) -> [f32; 3] {
    [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
}

fn dot(a: [f32; 3], b: [f32; 3]) -> f32 {
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}

fn unit(a: [f32; 3]) -> [f32; 3] {
    let l = dot(a, a).sqrt().max(1e-6);
    a.map(|v| v / l)
}

#[cfg(test)]
mod tests;
