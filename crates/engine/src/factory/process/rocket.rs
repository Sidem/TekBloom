//! The rocket on a launch site (presentation only; `launch.rs` owns the batch): the `rocket` of the site's Sculta recipe,
//! a booster with 33 engines under a ship with four flaps. `model.rs` places it on the mount (a `Look::Rocket` part) and
//! says how far it has climbed and how hard its engines burn; the plume and the cloud of exhaust boiling off the pad come
//! from `plume.rs` and `smoke.rs`.
//!
//! To change the shape: `tools/sculta/families/launch_site.mjs`; its engines' mouth is `ENGINES` over its foot.

use std::f32::consts::{FRAC_PI_2, TAU};

use crate::block::LAUNCH_SITE;
use crate::math::Vec3;

use super::super::plume::push_plume;
use super::super::{sculta, smoke};
use super::model::local;
use super::pose::axes;

/// The height of the engines' mouths over the rocket's foot, in blocks.
const ENGINES: f64 = 0.05;
/// The plume at full thrust: its width at the nozzles, and its length off the pad and once climbing.
const PLUME_WIDE: f32 = 1.1;
const PLUME_PAD: f32 = 6.0;
const PLUME_CLIMB: f32 = 15.0;
/// Blocks of climb over which the cloud of exhaust round the pad thins away.
const CLOUD_CLIMB: f64 = 40.0;

/// Draws the rocket standing on camera-relative `base` (the mount's top centre) on a site facing `dir`, `climb` blocks up,
/// its engines at `thrust` (0 off to 1 full).
pub(super) fn draw(out: &mut Vec<f32>, base: Vec3, dir: u8, climb: f64, thrust: f32, time: f64) {
    let foot = base + Vec3::new(0.0, climb, 0.0);
    if let Some(rocket) = sculta::variant(LAUNCH_SITE, "rocket", 0) {
        rocket.push(out, foot, axes(dir), 0);
    }
    if thrust <= 0.0 {
        return;
    }
    let length = thrust * (PLUME_PAD + (PLUME_CLIMB - PLUME_PAD) * (climb / 6.0).min(1.0) as f32);
    let yaw = f32::from(dir) * FRAC_PI_2;
    push_plume(out, foot + Vec3::new(0.0, ENGINES, 0.0), yaw, 0.0, PLUME_WIDE * thrust.sqrt(), length, time, 0.3);
}

/// Records the boiling exhaust cloud around the launch mount into `track` (`factory/smoke.rs`).
pub(super) fn record_smoke(
    track: &mut smoke::SmokeTrack,
    pos: crate::math::IVec3,
    base: Vec3,
    yaw: f32,
    climb: f64,
    thrust: f32,
) {
    if thrust <= 0.0 {
        return;
    }
    let cloud = (1.0 - climb / CLOUD_CLIMB) as f32 * thrust;
    if cloud > 0.05 {
        for k in 0..6u8 {
            let a = f32::from(k) / 6.0 * TAU;
            let puff = local(base, yaw, [f64::from(2.2 * a.cos()), -0.2, f64::from(2.2 * a.sin())]);
            track.record(
                smoke::source_key(smoke::TAG_ROCKET, pos, k),
                puff,
                2.6 * cloud,
                f64::from(k) / 6.0,
                cloud,
                smoke::KIND_ROCKET,
            );
        }
    }
}
