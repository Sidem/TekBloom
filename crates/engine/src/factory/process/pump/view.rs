//! What moves on a pumpjack (presentation only), after a classic beam pumping unit: the crank arms with their weights and
//! wrist pins, the pitman arms up to the walking beam's tail, the beam with its horsehead, and the bridle hanging from
//! that down to the carrier bar and the polished rod. Its still body and these pieces are the Sculta family
//! `pumpjack`.
//!
//! The motion is the real linkage, solved each frame ([`pose`]): the crank turns at `Pump::crank` (blended into the
//! tick, so it glides), its pins swing the pitman arms, and the beam is wherever the pitman arm's length puts its tail
//! on the circle about the saddle bearing. The horsehead's face is an arc about that bearing, so the bridle always
//! hangs plumb over the well and the rod rises by the arc it unwinds. Model units are blocks, origin the footprint's
//! centre, front (the well) towards +z; a compact pumpjack (`pump.rs`) is the same drawn at `COMPACT` scale.
//!
//! The constants are the linkage's points, the same as in the recipe. `tests.rs` holds the two together, the linkage to
//! its lengths, and every piece inside the footprint.

use std::f64::consts::TAU;

use crate::block::PUMPJACK;
use crate::factory::sculta::variant;
use crate::math::Vec3;
use crate::TICK;

use super::super::pose::{about_x, axes, point};
use super::super::{hybrid, Extra, Processor};

/// The saddle bearing the beam rocks on, (y, z).
pub(super) const PIVOT: [f64; 2] = [0.72, 0.2];
/// The horsehead's face: its radius about the bearing.
pub(super) const HEAD: f64 = 0.95;
/// From the bearing back to the equalizer.
pub(super) const TAIL: f64 = 0.75;
/// The crank shaft, (y, z), and the wrist pins' radius on it.
pub(super) const CRANK: [f64; 2] = [-0.62, -0.55];
pub(super) const CRANK_R: f64 = 0.26;
/// The carrier bar hangs this far below the bearing with the beam level.
const BRIDLE: f64 = 1.05;
/// The status lamp's place on the box at the back.
const LIGHT: [f64; 3] = [-0.32, -0.835, -1.3];
/// A compact pumpjack's scale: its 3 blocks deep and high in one.
pub(in crate::factory::process) const COMPACT: f64 = 1.0 / 3.0;

/// Where the moving parts are at one angle of the crank: (y, z) points in the model's side view.
#[derive(Clone, Copy, Debug)]
pub(super) struct Pose {
    /// The beam's tilt, radians, the horsehead up positive.
    pub beam: f64,
    /// A wrist pin, and the equalizer at the beam's tail.
    pub pin: [f64; 2],
    pub tail: [f64; 2],
}

/// The linkage at crank angle `crank` (radians).
pub(super) fn pose(crank: f64) -> Pose {
    let pin = [CRANK[0] + CRANK_R * crank.sin(), CRANK[1] + CRANK_R * crank.cos()];
    // The tail is where the circle about the bearing (radius TAIL) meets the circle about the pin (the pitman arm):
    // of the two crossings, the one behind.
    let (dy, dz) = (pin[0] - PIVOT[0], pin[1] - PIVOT[1]);
    let d = (dy * dy + dz * dz).sqrt();
    let a = (TAIL * TAIL - pitman() * pitman() + d * d) / (2.0 * d);
    let h = (TAIL * TAIL - a * a).max(0.0).sqrt();
    let base = [PIVOT[0] + dy * a / d, PIVOT[1] + dz * a / d];
    let cross = [base[0] + dz * h / d, base[1] - dy * h / d];
    let other = [base[0] - dz * h / d, base[1] + dy * h / d];
    let tail = if cross[1] < other[1] { cross } else { other };
    Pose { beam: (PIVOT[0] - tail[0]).atan2(PIVOT[1] - tail[1]), pin, tail }
}

/// The pitman arm's length: the beam is level with the pins at the crank's front and back.
pub(super) fn pitman() -> f64 {
    (CRANK_R * CRANK_R + (PIVOT[0] - CRANK[0]).powi(2)).sqrt()
}

/// Draws `p` about `centre` (its footprint's centre, camera-relative) at render `time`.
pub fn draw(p: &Processor, out: &mut Vec<f32>, centre: Vec3, time: f64) {
    let Extra::Pump(pump) = &p.extra else { return };
    let turn = (pump.crank + (time / TICK).fract() * pump.spin) * TAU;
    let scale = if pump.compact { COMPACT } else { 1.0 };
    let (frame, lit) = (axes(p.dir), hybrid::tint(p, true));
    // A piece at `at`, its own y leaning towards its z by `lean`, its height `tall` times the recipe's.
    let mut put = |name: &str, at: [f64; 3], lean: f64, tall: f64| {
        let Some(mesh) = variant(PUMPJACK, name, p.tier).or_else(|| variant(PUMPJACK, name, 0)) else { return };
        let size = [scale as f32, (scale * tall) as f32, scale as f32];
        mesh.scaled(size).push(out, centre + point(frame, at.map(|v| v * scale)), about_x(frame, lean), lit);
    };
    let Pose { beam, pin, tail } = pose(turn);
    put("light", LIGHT, 0.0, 1.0);
    put("crank", [0.0, CRANK[0], CRANK[1]], -turn, 1.0);
    put("pitman", [0.0, pin[0], pin[1]], (tail[1] - pin[1]).atan2(tail[0] - pin[0]), 1.0);
    put("beam", [0.0, PIVOT[0], PIVOT[1]], -beam, 1.0);
    // The bridle leaves the arc where it faces straight ahead, so it hangs plumb; the rod rises by the arc unwound.
    let (z, down) = (PIVOT[1] + HEAD + 0.012, BRIDLE - HEAD * beam);
    put("bridle", [0.0, PIVOT[0], z], 0.0, down);
    put("carrier", [0.0, PIVOT[0] - down, z], 0.0, 1.0);
}
