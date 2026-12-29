//! What a scan looks like in the world (SCAN-VIEW): the shape, colour and ground of every deposit the latest scan found,
//! the ground its wave of light runs over, and the blocks a deposit still holds.
//!
//! Queries for the host (`api/prospect.rs`, then `web/src/render/scan-pass.ts`), like the reading itself: they change
//! nothing. The basic scanner sees a round blur of about the right size; the advanced one (`SCANNERS`' flag) the true
//! shape, which way a vein runs, and block by block what is left. How long each keeps a scan lit is here too, so the
//! two differ only by constants. To add something drawn: append it to the shape record and raise `SHAPE_FIELDS`.

use rustc_hash::FxHashSet;

use super::{Found, READING_SCAN};
use crate::deposits::{Deposit, DepositState, Tier};
use crate::math::{anim_cos, anim_sin, IVec3};
use crate::minimap::ore_color;
use crate::telescope::column_top;
use crate::Game;

/// Points round a deposit's outline where the ground's height is read, so its ring of light follows the ground.
pub const RIM: usize = 24;
/// Shape record: the radii along x, y and z in blocks, the y of the ground over the centre, the ore's colour
/// (0xRRGGBB), then the ground's y at the `RIM` points of the outline (point i at the angle i / RIM of a turn, from +x
/// to +z).
pub const SHAPE_FIELDS: usize = 5 + RIM;
/// The wave's ground: heights along this many spokes, at the origin and this many steps out to the range.
pub const WAVE_SPOKES: usize = 48;
pub const WAVE_STEPS: usize = 12;
/// Numbers per block of `deposit_blocks`: x, y, z and the open sides (bits +x, -x, +y, -y, +z, -z).
pub const BLOCK_FIELDS: usize = 4;
/// Seconds a scan stays lit: the basic scanner's and the advanced one's.
const LIT_SECONDS: [f32; 2] = [25.0, 90.0];

const SIDES: [IVec3; 6] = [
    IVec3::new(1, 0, 0),
    IVec3::new(-1, 0, 0),
    IVec3::new(0, 1, 0),
    IVec3::new(0, -1, 0),
    IVec3::new(0, 0, 1),
    IVec3::new(0, 0, -1),
];

/// Seconds a scan taken with an advanced scanner (or not) stays lit.
pub fn lit_seconds(advanced: bool) -> f32 {
    LIT_SECONDS[usize::from(advanced)]
}

/// How big a deposit is on one scale for every tier, 1 to 5, so an outcrop never looks as good as a lode: an outcrop,
/// a vein that is not or is a large one, a lode that is not or is.
pub fn rank(f: &Found) -> i32 {
    let big = i32::from(f.band == 2);
    match f.deposit.tier() {
        Tier::Outcrop => 1,
        Tier::Vein => 2 + big,
        Tier::Lode => 4 + big,
    }
}

/// The radii a deposit is drawn with: its own, or for the basic scanner a round blur that covers the same ground.
/// `left` is the share of it still there.
fn drawn_radii(d: &Deposit, left: f32, advanced: bool) -> [f32; 3] {
    let [x, y, z] = d.radii;
    if advanced {
        return d.radii;
    }
    let (flat, shrink) = ((x * z).sqrt(), left.clamp(0.05, 1.0).cbrt());
    [flat * shrink, y * shrink, flat * shrink]
}

fn spoke(i: usize, of: usize) -> (f32, f32) {
    let turn = i as f64 / of as f64 * std::f64::consts::TAU;
    (anim_cos(turn) as f32, anim_sin(turn) as f32)
}

impl Game {
    /// The y of the ground's upper face over column (x, z).
    fn scan_ground(&self, x: f32, z: f32) -> f32 {
        (column_top(&self.sim.world, x.floor() as i32, z.floor() as i32).0 + 1) as f32
    }

    /// A shape record for each deposit of the latest scan that `keep` lets through (by its place in the scan).
    pub(crate) fn scan_shapes_of(&self, keep: impl Fn(usize) -> bool) -> Vec<f32> {
        let mut out = Vec::new();
        for (_, f) in self.prospect.found.iter().enumerate().filter(|(i, _)| keep(*i)) {
            let d = &f.deposit;
            let [rx, ry, rz] = drawn_radii(d, f.left, self.prospect.advanced);
            let (x, z) = (d.center.x as f32 + 0.5, d.center.z as f32 + 0.5);
            out.extend_from_slice(&[rx, ry, rz, self.scan_ground(x, z), ore_color(d.ore()) as f32]);
            out.extend((0..RIM).map(|i| {
                let (c, s) = spoke(i, RIM);
                self.scan_ground(x + c * rx, z + s * rz)
            }));
        }
        out
    }

    /// The ground round the latest scan's origin, for the wave: per spoke, the height at the origin and each step out.
    pub(crate) fn scan_wave_ground(&self) -> Vec<f32> {
        let (at, range) = (self.prospect.origin, self.prospect.range as f32);
        let mut out = Vec::with_capacity(WAVE_SPOKES * (WAVE_STEPS + 1));
        for i in 0..WAVE_SPOKES {
            let (c, s) = spoke(i, WAVE_SPOKES);
            for step in 0..=WAVE_STEPS {
                let r = range * step as f32 / WAVE_STEPS as f32;
                out.push(self.scan_ground(at.x as f32 + 0.5 + c * r, at.z as f32 + 0.5 + s * r));
            }
        }
        out
    }

    /// The blocks the `nth` deposit of the latest scan still holds that have an open side, `BLOCK_FIELDS` numbers each;
    /// empty unless an advanced scanner took it. A query, though it may generate the deposit's chunks: ask once.
    pub(crate) fn deposit_blocks(&mut self, nth: usize) -> Vec<i32> {
        let p = &self.prospect;
        let (true, Some(d)) = (p.kind == READING_SCAN && p.advanced, p.found.get(nth).map(|f| f.deposit)) else {
            return Vec::new();
        };
        let (world, ore) = (&mut self.sim.world, d.ore());
        let surveyed;
        let st = match self.sim.factory.deposits.get(&d.key) {
            Some(st) => st,
            None => {
                surveyed = DepositState::survey(world, d);
                &surveyed
            }
        };
        let left: FxHashSet<IVec3> =
            st.members().iter().copied().filter(|&p| world.block_anywhere(p).unwrap_or(ore) == ore).collect();
        let mut out = Vec::new();
        // In the members' own order: the set is only asked, never walked.
        for &p in st.members().iter().filter(|p| left.contains(p)) {
            let open = (0..6).filter(|&s| !left.contains(&(p + SIDES[s]))).fold(0, |m, s| m | 1 << s);
            if open != 0 {
                out.extend_from_slice(&[p.x, p.y, p.z, open]);
            }
        }
        out
    }
}

#[cfg(test)]
mod tests;
