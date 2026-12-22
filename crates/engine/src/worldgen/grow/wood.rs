//! The rules a branching tree's wood and leaves are laid by (generator 17 on; the species are `branch.rs`): a trunk
//! of square layers, shoots that walk cell by cell, and leaf clusters.
//!
//! Invariant: **the wood is a tree, never a net.** A log is only placed where it touches nothing but what it grows
//! from (`Branches::room`): any other log next to it must be hidden behind that parent, which is how the mesher
//! joins them (`mesher/logs/node.rs`). So the drawn skeleton has no loops (tested across seeds). Limbs also never
//! stack three logs straight up (the mesher would draw them as trunk), and a trunk's width never lasts one layer.
//! Trees are shy of each other: a limb stays on its own side of the line to every neighbouring trunk, `SHY` clear of
//! it, so two trees' wood never touches and a forest's drawn wood has no loops either.

use std::f32::consts::TAU;

use super::kinds::Kind;
use super::shapes::{cell, unit3, V};
use super::{Plot, BELOW, REACH};
use crate::math::{hash3, unit, IVec3, Rng};

/// How much nearer (blocks, level) a limb must be to its own trunk than to any neighbour's. Over √2, two trees' logs
/// can't touch: not even corner to corner.
const SHY: f32 = 1.45;

/// What a tree has to keep to as it spreads.
#[derive(Clone, Copy)]
pub(super) struct Around<'a> {
    /// The other trunks standing near (x, z), whose side its limbs keep off.
    pub others: &'a [(i32, i32)],
    /// The furthest a log may be from the foot, across (x or z).
    pub spread: i32,
}

impl Around<'_> {
    /// Standing alone.
    pub const OPEN: Self = Self { others: &[], spread: REACH };
    /// A planted sapling's young tree: compact, so a forester's plots (3 apart) and a garden hold it.
    pub const YOUNG: Self = Self { others: &[], spread: 2 };
}

/// What a shoot may not leave: blocks kept clear inside the plot's edge for leaves, and a height.
#[derive(Clone, Copy)]
pub(super) struct Stop {
    pub room: f32,
    pub ceil: f32,
}

/// One trunk layer's cells and its middle.
pub(super) struct Layer {
    pub cells: Vec<IVec3>,
    pub centre: V,
}

/// A tree being grown.
pub(super) struct Branches<'a> {
    pub plot: &'a mut Plot,
    pub around: Around<'a>,
    rng: Rng,
    seed: u32,
}

impl<'a> Branches<'a> {
    pub fn new(plot: &'a mut Plot, around: Around<'a>, seed: u32) -> Self {
        Self { plot, around, rng: Rng::new(u64::from(seed) | 1 << 41), seed }
    }

    /// The next roll in 0..1.
    pub fn f(&mut self) -> f32 {
        self.rng.next_f64() as f32
    }

    pub fn count(&mut self, (least, more): (u32, u32)) -> u32 {
        least + self.rng.below(more + 1)
    }

    /// Lays the trunk up to `top` blocks above the foot; index 0 of the result is the foot, with no cells.
    pub fn trunk(&mut self, k: &Kind, top: i32, height: i32) -> Vec<Layer> {
        let foot = self.plot.foot();
        let a = self.f() * TAU;
        let lean = k.lean * height as f32 * (0.6 + 0.4 * self.f());
        let mut widths: Vec<i32> = (0..=top)
            .map(|dy| {
                let t = dy as f32 / height as f32;
                if t <= k.narrow || k.width == 1 {
                    k.width
                } else {
                    (k.width - ((t - k.narrow) / (1.0 - k.narrow) * k.width as f32) as i32).max(1)
                }
            })
            .collect();
        // A width that would last one layer stays as wide as the one below: the mesher squares two layers or more.
        for i in 1..widths.len() {
            if widths[i] != widths[i - 1] && widths.get(i + 1) != Some(&widths[i]) {
                widths[i] = widths[i - 1];
            }
        }
        let (fx, fy, fz) = (foot.x as f32, foot.y as f32, foot.z as f32);
        let mut layers = vec![Layer { cells: Vec::new(), centre: [fx, fy, fz] }];
        for dy in 1..=top {
            let t = dy as f32 / height as f32;
            let off = lean * t * t;
            let (x, z) = (fx + off * a.cos(), fz + off * a.sin());
            let w = widths[dy as usize];
            let lo = |c: f32| (c - (w - 1) as f32 / 2.0 + 0.5).floor() as i32;
            let (x0, z0) = (lo(x), lo(z));
            let from = if dy == 1 && w > 1 { 1 - BELOW } else { dy };
            let mut cells = Vec::new();
            for y in from..=dy {
                for dz in 0..w {
                    for dx in 0..w {
                        let p = IVec3::new(x0 + dx, foot.y + y, z0 + dz);
                        self.plot.wood(p);
                        if y == dy {
                            cells.push(p);
                        }
                    }
                }
            }
            let half = (w - 1) as f32 / 2.0;
            let centre = [x0 as f32 + half, fy + dy as f32, z0 as f32 + half];
            self.plot.trunk_at(centre[0], centre[2], half);
            layers.push(Layer { cells, centre });
        }
        layers
    }

    /// Whether a log at `n` would join only `parent` (a log, or a trunk's layer): every other log touching `n` lies
    /// behind a parent cell, seen from `n`.
    fn room(&self, n: IVec3, parent: &[IVec3]) -> bool {
        if self.plot.is_wood(n) || !parent.iter().any(|&p| touches(p, n)) {
            return false;
        }
        for i in (0..27).filter(|&i| i != 13) {
            let d = IVec3::new(i % 3 - 1, i / 3 % 3 - 1, i / 9 - 1);
            let q = n + d;
            if !self.plot.is_wood(q) || parent.contains(&q) {
                continue;
            }
            let hidden = parent.iter().any(|&r| {
                let s = r - n;
                let part = |s: i32, d: i32| s == 0 || s == d;
                part(s.x, d.x) && part(s.y, d.y) && part(s.z, d.z)
            });
            if !hidden {
                return false;
            }
        }
        let wood = |dy: i32| self.plot.is_wood(n + IVec3::new(0, dy, 0));
        let run = |s: i32| i32::from(wood(s)) + i32::from(wood(s) && wood(2 * s));
        1 + run(1) + run(-1) < 3
    }

    /// Whether a limb may put a log at `n`: clear of every neighbouring tree's side.
    fn ours(&self, n: IVec3) -> bool {
        let foot = self.plot.foot();
        let away = |x: i32, z: i32| (((n.x - x).pow(2) + (n.z - z).pow(2)) as f32).sqrt();
        let mine = away(foot.x, foot.z);
        self.around.others.iter().all(|&(x, z)| away(x, z) - mine > SHY)
    }

    /// Grows a shoot off `parent` from `from` towards `dir`, `len` blocks, turning by `lift` along the way. Returns
    /// its cells and heading at each; it stops where there is no room.
    pub fn shoot(&mut self, parent: &[IVec3], from: V, dir: V, len: f32, lift: f32, stop: Stop) -> Vec<(IVec3, V)> {
        let foot = self.plot.foot();
        let edge = (REACH as f32 - stop.room).min(self.around.spread as f32);
        let steps = len.round().max(1.0) as i32;
        let (mut p, mut d) = (from, dir);
        let mut parent = parent.to_vec();
        let mut path = Vec::new();
        for _ in 0..steps {
            d = unit3([d[0], d[1] + lift / steps as f32, d[2]]);
            p = [p[0] + d[0], p[1] + d[1], p[2] + d[2]];
            let mut best: Option<(f32, IVec3)> = None;
            for &c in &parent {
                for i in (0..27).filter(|&i| i != 13) {
                    let step = IVec3::new(i % 3 - 1, i / 3 % 3 - 1, i / 9 - 1);
                    let n = c + step;
                    let v = [step.x as f32, step.y as f32, step.z as f32];
                    let ahead = dot(unit3(v), d);
                    let inside = (n.x - foot.x).abs() as f32 <= edge
                        && (n.z - foot.z).abs() as f32 <= edge
                        && n.y as f32 <= stop.ceil
                        // Over a player's head: nothing to walk into.
                        && n.y > foot.y + 2;
                    if ahead < 0.45 || !inside {
                        continue;
                    }
                    let off = [n.x as f32 - p[0], n.y as f32 - p[1], n.z as f32 - p[2]];
                    let score = dot(off, off).sqrt() - ahead;
                    if best.is_none_or(|b| score < b.0) && self.ours(n) && self.room(n, &parent) {
                        best = Some((score, n));
                    }
                }
            }
            let Some((_, n)) = best else { break };
            self.plot.wood(n);
            path.push((n, d));
            parent = vec![n];
        }
        path
    }

    /// A ragged ellipsoid of leaves round `c`: `rx` across, `ry` up, `fill` of its outer cells.
    pub fn cluster(&mut self, c: V, rx: f32, ry: f32, fill: f32) {
        let (ex, ey) = (rx.ceil() as i32, ry.ceil() as i32);
        let o = cell(c);
        for dy in -ey..=ey {
            for dz in -ex..=ex {
                for dx in -ex..=ex {
                    let p = o + IVec3::new(dx, dy, dz);
                    let q = [p.x as f32 - c[0], p.y as f32 - c[1], p.z as f32 - c[2]];
                    let d = (q[0] * q[0] + q[2] * q[2]) / (rx * rx) + q[1] * q[1] / (ry * ry);
                    if d <= 1.0 && (d < 0.45 || (unit(hash3(self.seed ^ 0x1EAF, p.x, p.y, p.z)) as f32) < fill) {
                        self.plot.leaf(p);
                    }
                }
            }
        }
    }
}

fn touches(a: IVec3, b: IVec3) -> bool {
    let d = a - b;
    d.x.abs().max(d.y.abs()).max(d.z.abs()) == 1
}

pub(super) fn point(p: IVec3) -> V {
    [p.x as f32, p.y as f32, p.z as f32]
}

fn dot(a: V, b: V) -> f32 {
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}
