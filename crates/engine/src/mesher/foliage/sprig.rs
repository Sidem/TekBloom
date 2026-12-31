//! Sprig cards: one card is one whole leafy twig (one of its species' four layers, painted by `tools/art/sprigs.py`)
//! with its own outline. A block's first card is its main twig, from the wood or the twig it grows on to its own joint
//! and beyond (`grow.rs`); the others are side shoots off that one, reaching out of the crown, up to the light, hanging,
//! or lying in flat layers (`Style`).
//! Invariants: a card's stalk is at its foot, painted straight up its middle, so whatever starts on a card's middle line
//! starts on its twig. A twig falls no later than what grows on it (`rank`) and sways as much as what it hangs on.

use super::grow::Stem;
use super::{cross, dot, r, unit, Card, Style};
use crate::mesher::shaped::{Shaped, SHAPED_OFFSET};

type V = [f32; 3];

/// A main twig is at least this much longer than the way to its joint, so its painted stem passes it.
const PAST: f32 = 1.4;
/// A side shoot's length as a share of a main twig's.
const SHOOT: f32 = 0.85;
/// The widest half of a card, in blocks, near and far.
const WIDEST: [f32; 2] = [1.2, 1.5];
/// Twigs' falling order has 64 ranks; each step away from the wood starts this many later.
const RANKS: u32 = 64;
const RANKS_A_STEP: u32 = 11;

/// How much of the wind a twig takes this many steps from the wood (`Card::vert` packs it).
pub(super) fn limber(step: f32) -> f32 {
    (step * 0.3).min(1.0)
}

impl Card {
    /// Twig `k` of its block; `h` and `h2` scatter it. `far`: into the far canopy's list, `scale` times as large.
    #[allow(clippy::too_many_arguments)]
    pub(super) fn sprig(
        &self,
        st: &Style,
        away: V,
        stem: &Stem,
        k: u32,
        [h, h2]: [u32; 2],
        scale: f32,
        far: bool,
        out: &mut Shaped,
    ) {
        let mut len = st.size * scale * (1.0 + r(h, 3) * 0.15);
        // Out and up (or down) out of the crown.
        let free = unit([away[0] * 0.8 + r(h, 4) * 0.7, away[1] * 0.5 + st.rise, away[2] * 0.8 + r(h2, 3) * 0.7]);
        let step = f32::from(stem.step);
        let (foot, up, sway) = match stem.foot {
            None => (std::array::from_fn(|i| stem.joint[i] - free[i] * len * 0.5), free, [0.0, 1.0]),
            Some(foot) => {
                let d: V = std::array::from_fn(|i| stem.joint[i] - foot[i]);
                let dist = dot(d, d).sqrt().max(1e-3);
                let on = d.map(|v| v / dist);
                let (low, high) = (limber(step - 1.0), limber(step));
                if k == 0 {
                    len = len.max(dist * PAST);
                    (foot, on, [low, low + (high - low) * len / dist])
                } else {
                    len *= SHOOT;
                    let t = 0.65 + 0.3 * r(h2, 4);
                    let from = low + (high - low) * t;
                    let up = unit(std::array::from_fn(|i| free[i] + on[i] * 0.25));
                    (std::array::from_fn(|i| foot[i] + d[i] * t), up, [from, from + 0.4])
                }
            }
        };
        // It faces out of the crown, or up where crowns lie in layers, as far as the way it grows lets it.
        let level = [0.0, st.flat, 0.0];
        let want: V = std::array::from_fn(|i| away[i] * (1.0 - st.flat) + level[i] + r(h2, i as u32) * st.tilt);
        let lean = dot(want, up);
        let mut face: V = std::array::from_fn(|i| want[i] - up[i] * lean);
        if dot(face, face) < 0.04 {
            face = cross(up, if up[0].abs() < 0.7 { [1.0, 0.0, 0.0] } else { [0.0, 0.0, 1.0] });
        }
        let face = unit(face);
        let right = cross(up, face);
        let corners = |len: f32| {
            let half = (len * 0.5).min(WIDEST[usize::from(far)]);
            let at = |su: f32, sv: f32| -> V { std::array::from_fn(|i| foot[i] + right[i] * su * half + up[i] * sv) };
            [at(-1.0, 0.0), at(1.0, 0.0), at(1.0, len), at(-1.0, len)]
        };
        // A twig out of what a chunk's vertices can say (`shaped.rs`) is a shorter one.
        let floor = |i: usize| 0.05 - (SHAPED_OFFSET + self.cell[i]) as f32;
        let mut q = corners(len);
        for _ in 0..8 {
            if q.iter().all(|p| (0..3).all(|i| p[i] > floor(i))) {
                break;
            }
            len *= 0.88;
            q = corners(len);
        }
        // Mostly the crown's light, a little the twig's own, so neighbouring twigs stand apart.
        let lit = unit(std::array::from_fn(|i| self.lit[i] + face[i] * 0.4));
        let own = Card { lit, ..*self };
        let layer = self.layer(h >> 30);
        let drop = rank(stem.step, k, h2 >> 20 & 63, self.fall);
        // The stalk is at the bottom of its texture (v 2), the tip at the top.
        let at = [(0, 2, sway[0]), (1, 2, sway[0]), (1, 0, sway[1]), (0, 0, sway[1])];
        let verts = std::array::from_fn(|i| own.vert(q[i], at[i].0, at[i].1, drop, k == 0, at[i].2));
        if far {
            out.packed_far(verts, layer);
        } else {
            out.packed(true, verts, layer);
        }
    }
}

/// When a twig falls, of 64 ranks, the last first: a main twig after all that grows on it. `any` is its own chance and
/// `main` its block's main twig's, both 0..64.
fn rank(step: u8, k: u32, any: u32, main: u32) -> u32 {
    if step == 0 {
        return any;
    }
    let low = (u32::from(step) - 1).min(4) * RANKS_A_STEP;
    let own = low + if step < 5 { main * RANKS_A_STEP / RANKS } else { 0 };
    if k == 0 {
        own
    } else {
        own + (RANKS - own) * any / RANKS
    }
}
