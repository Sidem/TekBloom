//! What moves on the solar machines (`solar.rs`): a panel's table leans after the sun, an accumulator's four cells stand
//! as full as its charge, with bright rings running up them while it charges and down while it gives. The meshes are
//! attachments of the Sculta recipes (`tools/sculta/families/solar_panel.mjs`, `accumulator.mjs`), whose measures the
//! constants here match. Presentation only: the sun's place comes from the render clock, the charge from live state.

use std::f64::consts::TAU;

use crate::block::{ACCUMULATOR, SOLAR_PANEL};
use crate::daytime::sun_time;
use crate::factory::sculta::{variant, Mesh};
use crate::math::Vec3;
use crate::TICK;

use super::hybrid::tint;
use super::solar::CHARGE_CAP;
use super::Processor;

/// The joint the table leans about, above the footprint's middle.
const JOINT: f64 = 0.04;
/// How steeply the table leans at sunrise and sunset, and always a little to the south (+z) where the sun stands at
/// noon (`web/src/render/sky.ts`): slopes, together 24 degrees, which keeps its rim off the ground.
const LEAN: f64 = 0.424;
const SOUTH: f64 = 0.14;
/// The floor of an accumulator's cells and the room above it, from the footprint's middle.
const CELL_FLOOR: f64 = -0.70;
const CELL_HIGH: f64 = 1.16;
/// Half a ring's height, and how often a ring runs the length of a cell in a second.
const RING: f64 = 0.03;
const RING_RATE: f64 = 0.55;

/// The world's axes: what stands the same whichever way its machine faces.
const UPRIGHT: [Vec3; 3] = [Vec3::new(1.0, 0.0, 0.0), Vec3::new(0.0, 1.0, 0.0), Vec3::new(0.0, 0.0, 1.0)];

/// A panel's table at render time `time`. Every panel leans the same way, however it was placed.
pub(super) fn draw_table(p: &Processor, out: &mut Vec<f32>, centre: Vec3, time: f64) {
    if let Some(m) = variant(SOLAR_PANEL, "table", 0) {
        m.push(out, centre + Vec3::new(0.0, JOINT, 0.0), table_axes(time), tint(p, true));
    }
}

/// The table's axes at render time `time`: it faces east at sunrise and west at sunset, and swings back by night.
fn table_axes(time: f64) -> [Vec3; 3] {
    let sun = sun_time((time / TICK).max(0.0) as u64);
    let slope = LEAN * ((sun - 0.25) * TAU).cos();
    let unit = |v: Vec3| v * (1.0 / v.length());
    let up = unit(Vec3::new(slope, 1.0, SOUTH));
    let x = unit(Vec3::new(up.y, -up.x, 0.0));
    [x, up, Vec3::new(x.y * up.z - x.z * up.y, x.z * up.x - x.x * up.z, x.x * up.y - x.y * up.x)]
}

/// The charge in an accumulator's cells, and the rings that show which way power flows.
pub(super) fn draw_cells(p: &Processor, out: &mut Vec<f32>, centre: Vec3, time: f64) {
    let floor = centre + Vec3::new(0.0, CELL_FLOOR, 0.0);
    let full = f64::from(p.store.charge) / f64::from(CHARGE_CAP);
    let lit = tint(p, true);
    if let Some(m) = variant(ACCUMULATOR, "charge", 0).filter(|_| full > 0.002) {
        // The mesh is a full cell standing on its origin.
        let ([x, y, z], [w, h, d]) = (m.centre, m.size);
        Mesh { centre: [x, y * full, z], size: [w, h * full as f32, d], ..m }.push(out, floor, UPRIGHT, lit);
    }
    let flow = match (p.store.taken, p.store.given) {
        (0, 0) => return,
        (0, _) => -1.0,
        _ => 1.0,
    };
    if let Some(m) = variant(ACCUMULATOR, "pulse", 0) {
        let at = RING + (CELL_HIGH - 2.0 * RING) * (flow * time * RING_RATE).rem_euclid(1.0);
        m.push(out, floor + Vec3::new(0.0, at, 0.0), UPRIGHT, lit);
    }
}

#[cfg(test)]
mod tests;
