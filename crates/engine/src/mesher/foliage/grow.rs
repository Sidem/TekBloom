//! How a crown's twigs hang together: every leaf block has a joint, and its main twig runs to it from the joint of a
//! leaf block one step nearer the wood, or from the wood itself. So a twig never starts in the air.
//! Invariants: a joint is a hash of its world cell and the wood's points are the drawn wood's (`logs/anchor.rs`), so
//! twigs meet across a chunk border too. Leaves joined to no log within `TreeGrid::REACH` (a hedge) have no foot.

use super::{r, SEED};
use crate::block::{is_leaves, is_log};
use crate::math::hash3;
use crate::mesher::logs::Wood;
use crate::mesher::tree_grid::{TreeGrid, SIDE};

type V = [f32; 3];

/// How far a joint strays from its block's middle.
const STRAY: f32 = 0.25;

/// Where a leaf block's main twig runs, in its cell's own coordinates.
pub(super) struct Stem {
    /// Where it starts; `None` for leaves that hang on no wood.
    pub foot: Option<V>,
    pub joint: V,
    /// How many twigs lie between it and the wood, itself included (0 without a foot).
    pub step: u8,
}

pub(super) struct Growth {
    /// `levels[n]`: the cells that `n` leaf blocks lead from to a log, itself included (0: the logs), as
    /// `TreeGrid::rows`. Empty until the first twig asks.
    levels: Vec<Vec<u64>>,
    wood: Wood,
}

impl Growth {
    pub fn new(wood: Wood) -> Self {
        Self { levels: Vec::new(), wood }
    }

    /// The main twig of the leaf block at `c` (in the chunk): from the nearest joint, or wood, one step nearer a log.
    pub fn stem(&mut self, g: &TreeGrid, c: [i32; 3]) -> Stem {
        if self.levels.is_empty() {
            self.levels = levels(g);
        }
        let own = joint(g, c);
        let local = |p: V| std::array::from_fn(|k| p[k] - c[k] as f32);
        let cell = TreeGrid::index(c[0], c[1], c[2]);
        let (row, x) = (cell / SIDE, cell % SIDE);
        let Some(step) = self.levels.iter().position(|l| l[row] >> x & 1 == 1) else {
            return Stem { foot: None, joint: local(own), step: 0 };
        };
        let mut best = (own, f32::MAX);
        let nearer = &self.levels[step - 1];
        for dy in 0..3 {
            for dz in 0..3 {
                let mut bits = nearer[row + dy * SIDE + dz - SIDE - 1] >> (x - 1) & 7;
                while bits != 0 {
                    let dx = bits.trailing_zeros() as i32;
                    bits &= bits - 1;
                    let b = [c[0] + dx - 1, c[1] + dy as i32 - 1, c[2] + dz as i32 - 1];
                    let p = if step == 1 { self.wood.foot(g, b, own) } else { joint(g, b) };
                    let d = (0..3).map(|k| (p[k] - own[k]) * (p[k] - own[k])).sum();
                    if d < best.1 {
                        best = (p, d);
                    }
                }
            }
        }
        Stem { foot: Some(local(best.0)), joint: local(own), step: step.min(255) as u8 }
    }
}

/// `Growth::levels`: each the leaves touching the one before, across edges and corners too.
#[inline(never)]
fn levels(g: &TreeGrid) -> Vec<Vec<u64>> {
    let mut left = g.rows(is_leaves);
    let mut out = vec![g.rows(is_log)];
    let mut wide = vec![0; SIDE * SIDE];
    loop {
        // Spread by one cell along x and z, then along y.
        let last = &out[out.len() - 1];
        for (i, w) in wide.iter_mut().enumerate() {
            let z = i % SIDE;
            let at = |j: usize| last[j] | last[j] << 1 | last[j] >> 1;
            *w = at(i) | if z > 0 { at(i - 1) } else { 0 } | if z + 1 < SIDE { at(i + 1) } else { 0 };
        }
        let mut any = 0;
        let next: Vec<u64> = (0..SIDE * SIDE)
            .map(|i| {
                let below = if i >= SIDE { wide[i - SIDE] } else { 0 };
                let above = wide.get(i + SIDE).copied().unwrap_or(0);
                let new = (wide[i] | below | above) & left[i];
                left[i] &= !new;
                any |= new;
                new
            })
            .collect();
        if any == 0 {
            return out;
        }
        out.push(next);
    }
}
/// The joint of the leaf block at `c`, chunk-local.
fn joint(g: &TreeGrid, c: [i32; 3]) -> V {
    let w = g.world(c);
    let h = hash3(SEED ^ 0x51, w[0], w[1], w[2]);
    std::array::from_fn(|k| c[k] as f32 + 0.5 + r(h, k as u32) * STRAY)
}
