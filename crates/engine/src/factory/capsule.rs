//! The drop pod in flight (presentation only; `pods.rs` owns where it is): the Sculta model of its item, an egg on four
//! legs (`tools/sculta/items/drones.mjs`), and the canted plumes (`plume.rs`) of the four thrusters round its waist as it
//! rises out of its launcher or brakes onto its pad. `drone_view.rs` draws one for every pod in sight.
//! The constants here match the recipe's nozzles.

use std::f32::consts::{FRAC_PI_2, FRAC_PI_4};

use crate::math::Vec3;

use super::plume::push_plume;
use super::pose::axes;
use super::sculta;
use crate::item::DROP_POD;

/// The thrusters: how far out and up their nozzles sit, their cant outwards (radians), plume width and length.
const NOZZLE_OUT: f32 = 0.74;
const NOZZLE_UP: f32 = 0.36;
const CANT: f32 = 0.35;
const PLUME_WIDE: f32 = 0.24;
const PLUME_LONG: f32 = 2.2;

/// Pushes a capsule whose feet stand at camera-relative `at`, its thrusters at `thrust` (0 off to 1 full); `seed` (0..1)
/// staggers the flicker of pods side by side.
pub(crate) fn push_capsule(out: &mut Vec<f32>, at: Vec3, thrust: f32, time: f64, seed: f64) {
    if let Some(pod) = sculta::item(DROP_POD) {
        pod.body.push(out, at, axes(0), 0);
    }
    for k in 0..4 {
        // The thrusters sit on the diagonals; each yaw turns a lean outwards along its own angle.
        let a = k as f32 * FRAC_PI_2 + FRAC_PI_4;
        let (c, s) = (a.cos(), a.sin());
        let outward = c.atan2(-s);
        let nozzle = at + Vec3::new(f64::from(c * NOZZLE_OUT), f64::from(NOZZLE_UP), f64::from(s * NOZZLE_OUT));
        if thrust > 0.0 {
            let (wide, long) = (PLUME_WIDE * thrust.sqrt(), PLUME_LONG * thrust);
            push_plume(out, nozzle, outward, CANT, wide, long, time, seed + k as f64 * 0.25);
        }
    }
}
