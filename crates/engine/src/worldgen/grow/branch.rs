//! Trees from generator version 17 (`BRANCHING`): recursive branching. A limb is a shoot that walks cell by cell
//! along a bending heading and throws smaller shoots off its sides, down to twigs; where the trunk ends, where it
//! splits and how limbs fork is a species' `Habit`. Palms and bamboo keep their shapes (`shapes.rs`, which also
//! still grows every older world's trees). The rules that keep the wood free of loops are `wood.rs`.
//! To tune a species: `habit`.

use std::f32::consts::TAU;

use super::kinds::{Crown, Kind, BAOBAB, BIRCH, BROAD, CHERRY, EUCALYPTUS, GOLDEN, OAK};
use super::shapes::{aim, cell, raise, unit3, CLEAR, V};
use super::wood::{point, Around, Branches, Stop};
use super::{Plot, REACH};
use crate::math::IVec3;

/// How a broadleaf branches.
struct Habit {
    /// The share of the height where the trunk ends in scaffold limbs; `None`: one leader to the top.
    split: Option<f32>,
    /// Scaffolds at the split: the least and how many more.
    scaffolds: (u32, u32),
    /// Generations of side shoots off a limb.
    depth: u32,
    /// A side shoot's length as a share of its limb's.
    ratio: f32,
    /// A side shoot's angle from its limb (radians).
    spread: f32,
    /// How much a shoot turns up towards the light along its length (negative: hangs).
    lift: f32,
    /// Scaffold length as a share of what would reach the tree's height, and the size of its leaf clusters as a
    /// share of the kind's. Both keep a tree's wood and leaves near what felling it has always paid.
    arm: f32,
    leaf: f32,
}

fn habit(k: &Kind, kind: usize) -> Habit {
    let h = |split, scaffolds, depth, ratio, spread, lift, arm, leaf| Habit {
        split,
        scaffolds,
        depth,
        ratio,
        spread,
        lift,
        arm,
        leaf,
    };
    match kind {
        OAK => h(Some(0.5), (3, 0), 2, 0.5, 0.95, 0.25, 0.75, 1.0),
        BROAD => h(Some(0.4), (3, 1), 2, 0.5, 1.0, 0.15, 0.75, 1.0),
        CHERRY => h(Some(0.4), (3, 0), 2, 0.55, 0.85, 0.3, 0.9, 0.9),
        BIRCH => h(None, (0, 0), 1, 0.55, 0.8, 0.35, 1.0, 1.0),
        EUCALYPTUS => h(Some(0.58), (2, 1), 2, 0.45, 0.8, 0.3, 0.85, 0.88),
        BAOBAB => h(Some(1.0), (4, 2), 2, 0.55, 1.0, 0.4, 0.85, 0.95),
        // Acacias.
        _ => h(Some(k.bole), (3, 1), 1, 0.65, 0.8, 0.0, 0.8, 1.0),
    }
}

/// Builds `k`'s tree (species `kind`) of trunk `height` into `plot`, keeping to `around`; returns the height its
/// bole is clear to.
pub(super) fn build(kind: usize, k: &Kind, plot: &mut Plot, height: i32, seed: u32, around: Around) -> i32 {
    let mut b = Branches::new(plot, around, seed);
    match k.crown {
        Crown::Cone => b.conifer(k, height),
        _ => {
            let mut h = habit(k, kind);
            // A young tree forks higher, with more branches that reach up: more of it within its narrow spread.
            if around.spread < REACH && k.crown != Crown::Umbrella {
                let split = h.split.map(|s| s + 0.15);
                let scaffolds = (h.scaffolds.0 + 1, h.scaffolds.1);
                h = Habit { split, scaffolds, lift: h.lift + 0.7, arm: 1.2, leaf: 1.0, spread: 0.7, ..h };
            }
            b.broadleaf(k, &h, height)
        }
    }
}

impl Branches<'_> {
    /// A limb and, `depth` generations down, the shoots off its sides; leaf clusters at every tip. Turns round its
    /// parent until it finds room.
    #[allow(clippy::too_many_arguments)]
    fn limb(&mut self, k: &Kind, h: &Habit, parent: &[IVec3], from: V, dir: V, len: f32, depth: u32, stop: Stop) {
        let lift = h.lift - k.droop;
        let mut path = Vec::new();
        for turn in [0.0f32, 0.6, -0.6, 1.3, -1.3] {
            let (s, c) = turn.sin_cos();
            let aimed = [dir[0] * c - dir[2] * s, dir[1], dir[0] * s + dir[2] * c];
            path = self.shoot(parent, from, aimed, len, lift, stop);
            if path.len() >= 2 || len < 1.5 && !path.is_empty() {
                break;
            }
            // A stub goes again: taking a tip back leaves the wood a tree.
            for &(p, _) in &path {
                self.plot.unwood(p);
            }
            path.clear();
        }
        let Some(&(tip, _)) = path.last() else { return };
        let n = path.len();
        if depth > 0 && n >= 3 {
            let mut side = if self.f() < 0.5 { 1.0 } else { -1.0 };
            let shoots = if len > 6.0 { 3 } else { 2 };
            for i in 0..shoots {
                let at = (n - 1) * (i + 1) / (shoots + 1) + usize::from(n > 4);
                let (cell, heading) = path[at.min(n - 2)];
                let roll = self.f() * 1.2 - 0.3;
                let aimed = branch_off(heading, h.spread * (0.85 + 0.3 * self.f()), side, roll);
                let long = len * h.ratio * (1.0 - 0.3 * i as f32 / shoots as f32);
                self.limb(k, h, &[cell], point(cell), aimed, long, depth - 1, stop);
                side = -side;
            }
        }
        let (rx, ry) = (k.cluster.0 * h.leaf, k.cluster.1 * h.leaf);
        let r = (0.75 + 0.3 * self.f()) * if depth == 0 { 0.85 } else { 1.0 };
        self.cluster(raise(point(tip), ry * 0.3), rx * r, ry * r, k.fill);
        if depth > 0 && n > 3 {
            let (mid, _) = path[n * 3 / 5];
            self.cluster(point(mid), rx * 0.55, ry * 0.65, k.fill);
        }
    }

    /// Broadleaves and acacias: a trunk that splits into scaffolds (or one leader), with side limbs below.
    fn broadleaf(&mut self, k: &Kind, h: &Habit, height: i32) -> i32 {
        let foot = self.plot.foot();
        // A fork no lower than 4: over a player's head.
        let top = h.split.map_or(height, |s| ((height as f32 * s).round() as i32).max(4).min(height));
        let trunk = self.trunk(k, top, height);
        let (rx, ry) = (k.cluster.0 * h.leaf, k.cluster.1 * h.leaf);
        let umbrella = k.crown == Crown::Umbrella;
        let ceil = if umbrella { (foot.y + height) as f32 } else { f32::MAX };
        let stop = Stop { room: rx * 0.8, ceil };
        let az0 = self.f() * TAU;
        let lo =
            if h.split.is_some() { top - 1 } else { ((height as f32 * k.bole).round() as i32).min(height - 1).max(2) };
        let reach = k.reach * height as f32;
        if h.split.is_some() {
            let n = self.count(h.scaffolds);
            for i in 0..n {
                let az = az0 + i as f32 * TAU / n as f32 + 0.5 * self.f();
                let wide = k.width > 1;
                let angle = if wide || umbrella { k.angle } else { k.angle * (0.45 + 0.35 * self.f()) };
                let layer = &trunk[(top - (i % 2) as i32) as usize];
                let (cells, from) = (layer.cells.clone(), layer.centre);
                // Enough to carry the crown to about the tree's height.
                let rise = (height - top) as f32 + 1.0;
                let full = if wide { reach * 0.7 } else { (rise / angle.cos().max(0.5)).max(reach * 0.8) };
                let len = full * h.arm * (0.85 + 0.3 * self.f());
                let from =
                    [from[0] + angle.sin() * az.cos() * half(k), from[1], from[2] + angle.sin() * az.sin() * half(k)];
                self.limb(k, h, &cells, from, aim(az, angle), len, h.depth, stop);
            }
        }
        // Side limbs on the trunk: all of a leader's crown, or a couple under the scaffolds of a split trunk.
        let (first, last, n) = match h.split {
            None => (lo, height - 1, self.count(k.limbs) + 1),
            Some(_) if umbrella || k.width > 1 => (top, top, 0),
            Some(_) => ((top * 3 / 4).max(3), top - 1, 2),
        };
        for i in 0..n {
            let s = (i as f32 + 0.3 + 0.4 * self.f()) / n as f32;
            let dy = first + (s * (last - first).max(0) as f32).round() as i32;
            let az = az0 + 1.0 + i as f32 * GOLDEN;
            let angle = k.angle * (1.15 - 0.35 * s);
            let len = if h.split.is_some() { reach * 0.55 } else { reach * (1.0 - 0.45 * s) * (0.85 + 0.3 * self.f()) };
            let layer = &trunk[dy.clamp(1, top) as usize];
            let (cells, from) = (layer.cells.clone(), layer.centre);
            self.limb(k, h, &cells, from, aim(az, angle), len, h.depth.min(1), stop);
        }
        if h.split.is_none() {
            self.cluster(raise(trunk[height as usize].centre, ry * 0.5), rx * 0.85, ry, k.fill);
        }
        match h.split {
            Some(_) => (top - 2).max(1),
            None => lo - 1,
        }
    }

    /// Conifers: one leader, whorls of near-level limbs up it, longest at the bottom, needles along them, a spire.
    fn conifer(&mut self, k: &Kind, height: i32) -> i32 {
        let trunk = self.trunk(k, height, height);
        let lo = ((height as f32 * k.bole).round() as i32).max(CLEAR).min(height - 2).max(1);
        let (rx, ry) = k.cluster;
        // A wide trunk's limbs have further to go before they show.
        let reach = (k.reach * height as f32).max(if k.width > 1 { 4.5 } else { 0.0 });
        let stop = Stop { room: rx, ceil: f32::MAX };
        let mut dy = lo;
        let mut whorl = 0;
        while dy < height - 1 {
            let s = (dy - lo) as f32 / (height - lo) as f32;
            let m = self.count((3, 1));
            let az0 = whorl as f32 * GOLDEN + self.f();
            for j in 0..m {
                let az = az0 + j as f32 * TAU / m as f32 + 0.3 * self.f();
                let len = reach * (1.0 - s) * (0.75 + 0.4 * self.f()) + 0.8;
                let layer = &trunk[dy as usize];
                let (cells, from) = (layer.cells.clone(), layer.centre);
                let from = [from[0] + az.cos() * half(k), from[1], from[2] + az.sin() * half(k)];
                let dir = aim(az, k.angle);
                // Wood for the inner part; needles run on past its end.
                let path = self.shoot(&cells, from, dir, len * 0.75, -k.droop, stop);
                let r = rx * (0.95 + 0.35 * (1.0 - s));
                for &(p, _) in &path {
                    self.cluster(point(p), r, ry, k.fill);
                }
                if let Some(&(tip, heading)) = path.last() {
                    let past = [heading[0], heading[1] * 0.5, heading[2]];
                    let end = point(tip);
                    let q = [end[0] + past[0], end[1] + past[1], end[2] + past[2]];
                    if (q[0] - trunk[0].centre[0]).abs().max((q[2] - trunk[0].centre[2]).abs()) <= REACH as f32 - r {
                        self.cluster(q, r * 0.8, ry * 0.8, k.fill);
                    }
                }
            }
            whorl += 1;
            dy += if k.width > 1 { 3 } else { 2 } + i32::from(self.f() < 0.25);
        }
        // Needles hugging the leader between the whorls, so the upper trunk doesn't show through.
        for y in (height * 2 / 3).max(lo)..height {
            self.cluster(trunk[y as usize].centre, rx * 0.8, 0.8, k.fill);
        }
        let top = trunk[height as usize].centre;
        self.cluster(raise(top, -0.5), rx * 0.9, 1.6, k.fill);
        for up in 1..=2 {
            self.plot.leaf(cell(top) + IVec3::new(0, up, 0));
        }
        lo - 1
    }
}

/// How far out from a wide trunk's middle its limbs start.
fn half(k: &Kind) -> f32 {
    (k.width - 1) as f32 / 2.0
}

/// A heading `spread` off `d` to one `side` (±1), rolled towards up by `roll` radians.
fn branch_off(d: V, spread: f32, side: f32, roll: f32) -> V {
    // Level and square to `d`; any level way off a heading that is straight up.
    let across = if d[0].abs() + d[2].abs() < 0.1 { [1.0, 0.0, 0.0] } else { unit3([-d[2], 0.0, d[0]]) };
    let mut over =
        [d[1] * across[2] - d[2] * across[1], d[2] * across[0] - d[0] * across[2], d[0] * across[1] - d[1] * across[0]];
    if over[1] < 0.0 {
        over = over.map(|v| -v);
    }
    let (sr, cr) = roll.sin_cos();
    let (ss, cs) = spread.sin_cos();
    unit3(std::array::from_fn(|i| d[i] * cs + (across[i] * side * cr + over[i] * sr) * ss))
}
