//! Living wood in the natural look (the species with a row in `habit.rs`): a limb curves through each of its logs instead of
//! turning at it, side limbs swell out of that curve, a free end thins to a point that turns up to the light, and
//! every limb log throws forking twigs into the leaves.
//! Invariant: where a curve ends in the middle of a join, its ring is the join's own (`ring::basis` of the way between
//! the two logs), so it meets what the neighbour draws there, whichever chunk or look that is. Twigs are drawn whole by
//! the chunk that owns their log, stay within two blocks of it, and show only near the camera (`Ring::list`).

use super::habit::Habit;
use super::node::Node;
use super::ring::{basis, Ring, MAX_SIDES, TURN};
use super::{dot, sub, unit, Seg};
use crate::math::hash3;
use crate::mesher::shaped::{List, Shaped, KIND_SIDE};

type V = [f32; 3];

/// Two ways out of a log less opposed than this (the cosine between them) are a fork, not one limb passing through.
const THROUGH: f32 = 0.3;
const SEED: u32 = 0x07A1_6B0C;

/// How far the limb log at world cell `w` strays from its cell, so its curve doesn't follow the grid.
pub fn wander(hb: &Habit, w: [i32; 3]) -> V {
    let h = hash3(SEED, w[0], w[1], w[2]);
    std::array::from_fn(|k| ((h >> (k * 8) & 255) as f32 / 127.5 - 1.0) * hb.wander)
}

/// The wood of one living log as curves: `segs` as `logs::segs` found them, `near` the logs it joins; `free`: a limb
/// that ends here. Also returns the middle of that wood, which a curve moves off the node's own.
pub fn curves(hb: &Habit, n: &Node, segs: &[Seg], near: &[Node], free: bool) -> (Vec<Curve>, V) {
    let mut all = Vec::with_capacity(segs.len());
    let way = |s: &Seg| unit(sub(s.to, n.centre));
    if let [s] = segs {
        let d = way(s);
        // A limb that goes on only as much thinner wood narrows into the thickest of it.
        let thin = near.iter().filter(|o| dot(unit(sub(o.centre, n.centre)), d) < 0.9);
        let on =
            thin.fold(None, |a: Option<&Node>, o| if a.is_some_and(|a| a.radius >= o.radius) { a } else { Some(o) });
        let (end, reach, r) = match on {
            Some(o) if !free => (unit(sub(o.centre, n.centre)), 0.5, o.radius),
            _ => (unit([-d[0], -d[1] + hb.rise, -d[2]]), hb.tip, 0.012),
        };
        let tip = End { p: add(n.centre, end, reach), way: end, r, sides: s.sides };
        let c = Curve { a: End::of(s, d), ctrl: n.centre, mid: n.radius, b: tip, tiles: s.tiles };
        let root = c.at(0.5);
        all.push(c);
        return (all, root);
    }
    // The limb passing through: the two most opposed ways, thick wood (a trunk) before the side limbs that cross it.
    let thick = segs.iter().map(|s| s.r1).fold(0.0, f32::max) * 0.7;
    let mut main = (0, 0, f32::MAX);
    for (i, a) in segs.iter().enumerate() {
        for (j, b) in segs.iter().enumerate().skip(i + 1) {
            let c = dot(way(a), way(b));
            let rank = c + if a.r1.min(b.r1) < thick { 1.0 } else { 0.0 };
            if c < THROUGH && rank < main.2 {
                main = (i, j, rank);
            }
        }
    }
    let mut root = n.centre;
    if main.0 != main.1 {
        let (a, b) = (&segs[main.0], &segs[main.1]);
        let c = Curve { a: End::of(a, way(a)), ctrl: n.centre, mid: n.radius, b: End::of(b, way(b)), tiles: a.tiles };
        root = c.at(0.5);
        all.push(c);
    }
    for (i, s) in segs.iter().enumerate() {
        if main.0 != main.1 && (i == main.0 || i == main.1) {
            continue;
        }
        let d = way(s);
        let len = dot(sub(s.to, n.centre), d);
        // A side limb leaves its parent's middle with a swollen collar and straightens towards its own way.
        let collar = (s.r1 * 1.6).min(n.radius * 0.9);
        let bow = add(s.to, d, -0.45 * len);
        let from = End { p: root, way: unit(sub(root, bow)), r: collar, sides: s.sides };
        all.push(Curve { a: from, ctrl: bow, mid: s.r1 * 1.1, b: End::of(s, d), tiles: s.tiles });
    }
    (all, root)
}

/// A stretch of limb from `a` to `b` that `ctrl` pulls to itself (a quadratic Bézier, so it leaves both ends along their
/// joins), its radius going through `mid`.
pub struct Curve {
    a: End,
    ctrl: V,
    mid: f32,
    b: End,
    tiles: f32,
}

impl Curve {
    /// The straight stretches it is drawn in.
    fn steps(&self) -> usize {
        if dot(self.a.way, self.b.way) < -0.985 || self.mid < 0.09 {
            2
        } else {
            3
        }
    }

    /// Points along the middle of the wood as drawn: where its stretches meet, and their middles.
    pub fn spots(&self) -> impl Iterator<Item = V> + '_ {
        let n = self.steps();
        (1..2 * n).map(move |i| {
            let (a, b) = (self.at((i / 2) as f32 / n as f32), self.at(i.div_ceil(2) as f32 / n as f32));
            std::array::from_fn(|k| (a[k] + b[k]) * 0.5)
        })
    }

    /// Its middle line at `t`, 0..1.
    pub fn at(&self, t: f32) -> V {
        let (wa, wc, wb) = ((1.0 - t) * (1.0 - t), 2.0 * t * (1.0 - t), t * t);
        std::array::from_fn(|k| self.a.p[k] * wa + self.ctrl[k] * wc + self.b.p[k] * wb)
    }
}

/// One end of a curve: its middle, the way out of the log there, its radius and sides.
pub(super) struct End {
    pub p: V,
    pub way: V,
    pub r: f32,
    pub sides: usize,
}

impl End {
    fn of(s: &Seg, way: V) -> Self {
        End { p: s.to, way, r: s.r1, sides: s.sides }
    }

    /// The ring at this end, seen along `t` (the way the curve runs): the join's own points, counted from the one
    /// nearest `near`.
    pub(super) fn hoop(&self, t: V, near: Option<V>) -> Hoop {
        let (_, axis, e1, e2) = basis(self.way);
        let e2 = if dot(axis, t) < 0.0 { e2.map(|v| -v) } else { e2 };
        let mut h = Hoop { p: self.p, r: self.r, t, e1, e2, turn: 0, sides: self.sides };
        if let Some(near) = near {
            let off = |k: usize| dot(h.radial(k), near);
            h.turn = (1..h.sides).fold(0, |best, k| if off(k) > off(best) { k } else { best });
        }
        h
    }
}

/// A ring of bark across a curve: `e1`, `e2` and the curve's way `t` are right-handed.
pub(super) struct Hoop {
    p: V,
    r: f32,
    t: V,
    e1: V,
    e2: V,
    turn: usize,
    sides: usize,
}

impl Hoop {
    pub(super) fn radial(&self, i: usize) -> V {
        let (c, s) = TURN[(i + self.turn) * (MAX_SIDES / self.sides) % MAX_SIDES];
        std::array::from_fn(|k| self.e1[k] * c + self.e2[k] * s)
    }
}

/// Bark along a curve.
#[inline(never)]
pub fn curve(f: &Ring, c: &Curve, out: &mut Shaped) {
    let Curve { a, ctrl, mid, b, tiles } = c;
    let (ctrl, mid, tiles) = (*ctrl, *mid, *tiles);
    let steps = c.steps();
    let mut last = a.hoop(a.way.map(|v| -v), None);
    let sides = a.sides.max(b.sides);
    for i in 1..=steps {
        let t = i as f32 / steps as f32;
        let (wa, wc, wb) = ((1.0 - t) * (1.0 - t), 2.0 * t * (1.0 - t), t * t);
        let next = if i == steps {
            b.hoop(b.way, Some(last.radial(0)))
        } else {
            let p = c.at(t);
            let along = unit(std::array::from_fn(|k| (ctrl[k] - a.p[k]) * (1.0 - t) + (b.p[k] - ctrl[k]) * t));
            // Carry the last ring's first point along, so the bark doesn't twist.
            let e1 = last.radial(0);
            let e1 = unit(add(e1, along, -dot(e1, along)));
            Hoop { p, r: a.r * wa + mid * wc + b.r * wb, t: along, e1, e2: cross(along, e1), turn: 0, sides }
        };
        tube(f, &last, &next, tiles, out);
        last = next;
    }
}

/// Bark between two rings.
pub(super) fn tube(f: &Ring, lo: &Hoop, hi: &Hoop, tiles: f32, out: &mut Shaped) {
    let d = sub(hi.p, lo.p);
    let len = dot(d, d).sqrt().max(1e-3);
    let slope = (lo.r - hi.r) / len;
    let along = basis(d.map(|v| v / len)).0 as u32;
    let mut rings = [[[0u32; 3]; MAX_SIDES + 1]; 2];
    for (ring, h) in rings.iter_mut().zip([lo, hi]) {
        for (i, slot) in ring.iter_mut().take(h.sides + 1).enumerate() {
            let radial = h.radial(i);
            let normal = unit(add(radial, h.t, slope));
            *slot = f.vert(h.p, radial.map(|v| v * h.r), normal, tiles * i as f32 / h.sides as f32, KIND_SIDE + along);
        }
    }
    f.stitch(&rings[0], lo.sides, &rings[1], hi.sides, out);
}

/// The twigs of the limb log at world cell `w`, out of its wood at `root`: each bends as it grows and forks into two smaller ones. `away` is
/// the way out of the crown there.
pub fn twigs(f: &Ring, hb: &Habit, n: &Node, root: V, w: [i32; 3], away: V, out: &mut Shaped) {
    let f = &Ring { list: List::Cutout, ..*f };
    for k in 0..hb.twigs {
        let h = hash3(SEED ^ k.wrapping_mul(0x9E37_79B9), w[0], w[1], w[2]);
        let roll = |i: u32| (h >> (i * 5) & 31) as f32 / 15.5 - 1.0;
        let stray = [roll(0), roll(1) * 0.7, roll(2)];
        let d = unit(std::array::from_fn(|i| away[i] * 0.55 + stray[i] + if i == 1 { hb.lift } else { 0.0 }));
        let len = hb.twig + 0.25 * roll(3);
        let thick = (n.radius * 0.4).clamp(0.025, hb.thick);
        let fork = add(root, d, len * 0.5);
        let on = unit([d[0] + roll(4) * 0.25, d[1] + hb.turn, d[2] - roll(4) * 0.25]);
        f.strip(root, thick, fork, thick * 0.7, 3, 1.0, out);
        f.strip(fork, thick * 0.7, add(fork, on, len * 0.55), 0.006, 3, 1.0, out);
        let across = unit(cross(d, if d[1].abs() < 0.8 { [0.0, 1.0, 0.0] } else { [1.0, 0.0, 0.0] }));
        for side in [-1.0f32, 1.0] {
            let way = unit(std::array::from_fn(|i| on[i] * 0.8 + across[i] * side * 0.75));
            // One shoot leaves just before the fork, the other just after it.
            let from = if side > 0.0 { add(fork, d, -0.08 * len) } else { add(fork, on, 0.12 * len) };
            f.strip(from, thick * 0.5, add(from, way, len * 0.42), 0.005, 3, 1.0, out);
        }
    }
}

fn add(p: V, d: V, by: f32) -> V {
    std::array::from_fn(|k| p[k] + d[k] * by)
}

fn cross(a: V, b: V) -> V {
    [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
}
