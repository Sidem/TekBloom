//! The Power Breaker's look (`pole.rs` stores it as a pole of `BREAKER_TIER`): the Sculta disconnector
//! (`tools/sculta/families/power_breaker.mjs`), two arms that meet over its cabinet while it conducts and stand up apart
//! when it cuts. The arms, the lights and the channel's plates change with a signal, so they are drawn every frame, at
//! any distance (`static_view.rs`): the gap must show from across a base. All points are relative to the cell's middle
//! and match the recipe. Presentation only.

use crate::block::{tex, POWER_BREAKER};
use crate::math::Vec3;

use super::render::{push_box, push_mesh};
use super::sculta;

/// An arm's axle: how far out along x (one each side) and how high.
const AXLE: (f64, f64) = (0.34, 0.19);
/// How far an open arm is raised, in radians.
const RAISED: f64 = std::f64::consts::FRAC_PI_3;
/// Where its wires hang (`pole_hang.rs`): the tops of the terminal studs.
pub(super) const HANGS: [(f64, f64); 1] = [(0.44, 0.28)];

/// The cabinet and the insulator posts.
pub(super) fn draw_static(out: &mut Vec<f32>, rel: Vec3) {
    if let Some(m) = sculta::body(POWER_BREAKER, 0) {
        let [x, y, z] = m.centre;
        push_mesh(out, rel + Vec3::new(x, y, z), 0.0, 0.0, m.size, m.id, tex::MAT_METAL, 0);
    }
}

/// The arms and lights as the switch stands, and the plates of the channel that throws it.
pub(super) fn draw_dynamic(out: &mut Vec<f32>, rel: Vec3, closed: bool, channel: u8) {
    if let Some(arm) = sculta::variant(POWER_BREAKER, "arm", 0) {
        for side in [-1.0, 1.0] {
            arm.push(out, rel + Vec3::new(side * AXLE.0, AXLE.1, 0.0), arm_axes(side, closed), 0);
        }
    }
    if let Some(lens) = sculta::variant(POWER_BREAKER, "lens", 0) {
        // The status lamp's states (`process/hybrid.rs`): green while it conducts, red while it cuts.
        let state = if closed { 1 } else { 3 };
        let axes = [Vec3::new(1.0, 0.0, 0.0), Vec3::new(0.0, 1.0, 0.0), Vec3::new(0.0, 0.0, 1.0)];
        lens.push(out, rel, axes, state << 3);
    }
    if channel > 0 {
        let plate = [super::sensor::channel_layer(channel); 3];
        for z in [-0.25, 0.25] {
            push_box(out, rel + Vec3::new(0.0, 0.0, z), 0.0, [0.28, 0.10, 0.04], 0.0, plate, false);
        }
    }
}

/// The band of the grid's colour round the foot of the cabinet.
pub(super) fn draw_accent(out: &mut Vec<f32>, rel: Vec3, layer: u16) {
    push_box(out, rel + Vec3::new(0.0, -0.355, 0.0), 0.0, [0.80, 0.05, 0.72], 0.0, [layer; 3], false);
}

/// What the crosshair hits (`hitbox.rs`): the cabinet and the bridge over it, the same open or closed.
pub(super) fn hit_model(out: &mut Vec<f32>, rel: Vec3) {
    let any = [tex::MAT_METAL; 3];
    push_box(out, rel + Vec3::new(0.0, -0.275, 0.0), 0.0, [0.86, 0.45, 0.78], 0.0, any, false);
    push_box(out, rel + Vec3::new(0.0, 0.115, 0.0), 0.0, [0.94, 0.33, 0.22], 0.0, any, false);
}

/// The axes of the arm on `side` (-1 west, 1 east): its length runs to the other side, or up from the gap when open.
fn arm_axes(side: f64, closed: bool) -> [Vec3; 3] {
    let (s, c) = if closed { (0.0, 1.0) } else { RAISED.sin_cos() };
    [Vec3::new(-side * c, s, 0.0), Vec3::new(side * s, c, 0.0), Vec3::new(0.0, 0.0, -side)]
}

#[cfg(test)]
mod tests;
