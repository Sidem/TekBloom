//! Placed and operated lifters (`PALLET_JACK` and `FORKLIFT`), plus their first-person operator rig (tiller or mast, forks
//! and the carried `Storage` box). The trucks are the Sculta models of their items (`tools/sculta/items/lifters.mjs`), whose
//! `forks` rise with the load; the forklift's driver sees its `cab` instead of the whole truck, so no roof clips the eye.

use crate::factory::pose::yawed;
use crate::factory::{sculta, Storage, INSTANCE_FLOATS};
use crate::item::{FORKLIFT, PALLET_JACK};
use crate::math::Vec3;

use super::Lifter;

/// How much further ahead than a parked truck's the forks sit that a driver sees before the cab.
const CAB_FORKS_AHEAD: f64 = 0.18;

/// Rotates local `(lx, ly, lz)` around Y by `yaw` (local `-Z` is forward, `+X` is right, matching player yaw).
#[inline]
fn rot(yaw: f64, lx: f64, ly: f64, lz: f64) -> Vec3 {
    let (sy, cy) = yaw.sin_cos();
    Vec3::new(lx * cy - lz * sy, ly, lx * sy + lz * cy)
}

/// Draws `cargo` rigidly mounted on the forks at `box_center`, rotated by `yaw` so the entire box (body, handles,
/// clasps, Mk studs and lid label) turns with the lifter instead of staying world-aligned.
fn write_cargo(out: &mut Vec<f32>, cargo: &Storage, box_center: Vec3, yaw: f64) {
    let start = out.len();
    cargo.write_model(out, Vec3::ZERO);
    let (sy, cy) = yaw.sin_cos();
    let yaw_f = yaw as f32;
    for rec in out[start..].chunks_exact_mut(INSTANCE_FLOATS) {
        let (lx, ly, lz) = (rec[0] as f64, rec[1] as f64, rec[2] as f64);
        let p = box_center + Vec3::new(lx * cy - lz * sy, ly, lx * sy + lz * cy);
        rec[0] = p.x as f32;
        rec[1] = p.y as f32;
        rec[2] = p.z as f32;
        rec[3] += yaw_f;
    }
}

/// Draws a world-space lifter (parked or driven by another player) with its bottom-centre at `rel` (camera-relative),
/// facing `yaw` (`0` = `-Z` north), and optional carried `Storage` box resting on its forks.
pub fn write_lifter(out: &mut Vec<f32>, lifter: &Lifter, rel: Vec3, yaw: f64) {
    let (lift, ahead) = if lifter.tier == 0 { (0.14, 0.32) } else { (0.24, 0.78) };
    let lift_y = if lifter.cargo.is_some() { lift * lifter.lift_progress() } else { 0.0 };
    draw_truck(out, lifter.tier, rel, yaw, lift_y);
    if let Some(cargo) = &lifter.cargo {
        write_cargo(out, cargo, rel + rot(yaw, 0.0, 0.50 + lift_y + 0.06, -ahead), yaw);
    }
}

/// Draws the translucent ghost preview of a lifter at `rel` facing `yaw` (used when placing a lifter from hand).
pub fn write_preview(out: &mut Vec<f32>, tier: u8, rel: Vec3, yaw: f64) {
    draw_truck(out, tier, rel, yaw, 0.0);
}

/// Draws the local player's first-person operator rig: tiller handle / forklift mast + forks + carried box sitting
/// cleanly low in front of the player so sightlines over the box stay open.
pub fn write_first_person(out: &mut Vec<f32>, lifter: &Lifter, feet_rel: Vec3, yaw: f64, aim_lift: f64) {
    let cargo_lift = if lifter.cargo.is_some() {
        let base_lift = if lifter.tier == 0 { 0.10 } else { 0.16 + aim_lift * 0.25 };
        base_lift * lifter.lift_progress()
    } else {
        0.0
    };
    // Walk-behind pallet jack: pump head and tiller right ahead of the feet, forks reaching forward. Stand-on forklift:
    // the player looks from the cab through the mast rails.
    let (back, ahead) = if lifter.tier == 0 { (0.58, 0.32) } else { (0.18, 0.96) };
    let origin = feet_rel + rot(yaw, 0.0, 0.0, -back);
    if lifter.tier == 0 {
        draw_truck(out, 0, origin, yaw, cargo_lift);
    } else if let Some(truck) = sculta::item(FORKLIFT) {
        let frame = facing(yaw);
        let forks = origin + frame[2] * CAB_FORKS_AHEAD + Vec3::new(0.0, cargo_lift, 0.0);
        for (piece, at) in [("cab", origin), ("forks", forks)] {
            if let Some(mesh) = truck.piece(piece) {
                mesh.push(out, at, frame, 0);
            }
        }
    }
    if let Some(cargo) = &lifter.cargo {
        write_cargo(out, cargo, origin + rot(yaw, 0.0, 0.50 + cargo_lift + 0.06, -ahead), yaw);
    }
}

/// The axes of a truck driving at `yaw`: a model's front is its +z.
fn facing(yaw: f64) -> [Vec3; 3] {
    yawed(yaw + std::f64::consts::PI)
}

/// The whole truck of a tier with its forks `lift_y` up.
fn draw_truck(out: &mut Vec<f32>, tier: u8, base: Vec3, yaw: f64, lift_y: f64) {
    let Some(truck) = sculta::item(if tier == 0 { PALLET_JACK } else { FORKLIFT }) else { return };
    let frame = facing(yaw);
    truck.body.push(out, base, frame, 0);
    if let Some(forks) = truck.piece("forks") {
        forks.push(out, base + Vec3::new(0.0, lift_y, 0.0), frame, 0);
    }
}
