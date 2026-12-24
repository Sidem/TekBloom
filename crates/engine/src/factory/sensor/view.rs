//! The sensor block's model (`tools/sculta/families/sensor.mjs`): a field instrument that shows at a glance what it does
//! and what it says. Its lid is the sign of its mode (`textures/logic.rs`), the caged lamp at its front is green while it
//! says yes and red while it says no, the dial at its back shows its reading on both sides, a lever stands on one that
//! is a switch, and a mast carries the colour of the radio channel it sends on. Signal wires come in at the horn and
//! leave at the front stud (`signal_in`, `signal_out`), so a circuit reads in the direction it runs.
//!
//! The case and its sign are cached with their chunk (`static_view.rs`), what shows its state is drawn every frame: the
//! lamp at any distance, the rest near the camera. Points match the recipe. Presentation only.

use std::f32::consts::FRAC_PI_2;

use crate::block::{tex, SENSOR};
use crate::math::Vec3;

use super::super::render::{push_box, push_mesh, push_shape, UPRIGHT};
use super::super::{sculta, DIRS};
use super::{channel_layer, LogicOp, Sensor};

/// How far the wires' ends stand out from the middle and how high, in blocks from the cell's centre.
const NOSE: f64 = 0.46;
const NOSE_Y: f64 = -0.16;
/// The middle of the dial, the lever's axle, the mast's foot and the ball on it, in the sensor's frame (front to -z).
const DIAL: [f64; 3] = [0.0, 0.15, 0.32];
const AXLE: [f64; 3] = [0.0, -0.02, 0.05];
const MAST: [f64; 3] = [0.30, -0.07, 0.30];
const BALL: [f64; 3] = [0.30, 0.31, 0.30];
/// How far a switch's lever leans either way, and the needle from the middle of its dial.
const LEVER_LEAN: f64 = 0.55;
const SWING: f64 = 1.22;
/// The dial, the lever and the mast are drawn within this many blocks of the camera.
const NEAR: f64 = 48.0;

/// `[x, y, z]` in the frame of a sensor facing `dir`, as a direction in the world.
fn turned(dir: u8, [x, y, z]: [f64; 3]) -> Vec3 {
    let (s, c) = [(0.0, 1.0), (1.0, 0.0), (0.0, -1.0), (-1.0, 0.0)][usize::from(dir & 3)];
    Vec3::new(c * x - s * z, y, s * x + c * z)
}

impl Sensor {
    /// Where its output wires start and its input wires end, from the cell's centre.
    pub(in crate::factory) fn signal_out(&self) -> Vec3 {
        DIRS[self.dir as usize].as_vec3() * NOSE + Vec3::new(0.0, NOSE_Y, 0.0)
    }

    pub(in crate::factory) fn signal_in(&self) -> Vec3 {
        DIRS[self.dir as usize].as_vec3() * -NOSE + Vec3::new(0.0, NOSE_Y, 0.0)
    }

    /// The case with the sign of its mode.
    pub(in crate::factory) fn write_static(&self, out: &mut Vec<f32>, rel: Vec3) {
        let yaw = f32::from(self.dir) * FRAC_PI_2;
        if let Some(m) = sculta::body(SENSOR, 0) {
            push_mesh(out, rel + turned(self.dir, m.centre), yaw, 0.0, m.size, m.id, tex::MAT_METAL, 0);
        }
        let sign = tex::LOGIC_FIRST + self.op as u16;
        let at = rel + turned(self.dir, [0.0, -0.05, 0.05]);
        push_box(out, at, yaw, [0.48, 0.03, 0.38], 0.0, [sign, tex::FRAME, tex::FRAME], false);
    }

    /// The lamp, and near the camera the needles, the lever and the mast.
    pub(in crate::factory) fn write_dynamic(&self, out: &mut Vec<f32>, rel: Vec3) {
        let part = |name| sculta::variant(SENSOR, name, 0);
        let dir = |v| turned(self.dir, v);
        let upright = [dir([1.0, 0.0, 0.0]), dir([0.0, 1.0, 0.0]), dir([0.0, 0.0, 1.0])];
        if let Some(m) = part("lens") {
            // The status lamp's states (`process/hybrid.rs`), as on the Power Breaker.
            m.push(out, rel, upright, if self.on { 1 << 3 } else { 3 << 3 });
        }
        if rel.length() > NEAR {
            return;
        }
        if let Some(m) = part("needle") {
            for side in [-1.0, 1.0] {
                m.push(out, rel + dir(DIAL), self.needle_axes(side).map(dir), 0);
            }
        }
        if let Some(m) = part("lever").filter(|_| self.op == LogicOp::Switch) {
            let (s, c) = if self.on { -LEVER_LEAN } else { LEVER_LEAN }.sin_cos();
            m.push(out, rel + dir(AXLE), [[1.0, 0.0, 0.0], [0.0, c, s], [0.0, -s, c]].map(dir), 0);
        }
        if let Some(m) = part("antenna").filter(|_| self.out_ch > 0) {
            m.push(out, rel + dir(MAST), upright, 0);
            let ball = [channel_layer(self.out_ch); 3];
            push_shape(out, UPRIGHT, rel + dir(BALL), 0.0, [0.12, 0.10, 0.12], ball, self.on);
        }
    }

    /// The axes of the needle on the dial's back (`side` 1) or front (-1), in the sensor's frame: low is on its reader's
    /// left on both.
    fn needle_axes(&self, side: f64) -> [[f64; 3]; 3] {
        let (s, c) = ((self.reading() * 2.0 - 1.0) * SWING).sin_cos();
        [[side * c, -s, 0.0], [side * s, c, 0.0], [0.0, 0.0, side]]
    }

    /// Where its needle stands, 0 to 1: the reading between the ends of its scale, a timer's place in its round, and for
    /// a mode that reads nothing simply whether it is on.
    fn reading(&self) -> f64 {
        let (lo, hi) = match self.op {
            LogicOp::Timer => (0, i32::from(self.on_at.max(1)) + i32::from(self.off_at.max(1))),
            _ => (i32::from(self.stat.bounds().0), i32::from(self.stat.bounds().1)),
        };
        match self.last_val.filter(|_| matches!(self.op, LogicOp::Timer | LogicOp::Threshold)) {
            Some(v) => (f64::from(i32::from(v) - lo) / f64::from((hi - lo).max(1))).clamp(0.0, 1.0),
            None if self.on => 0.85,
            None => 0.15,
        }
    }

    /// What the crosshair hits (`hitbox.rs`): the case and its dial, the same in every mode and state.
    pub(in crate::factory) fn hit_model(&self, out: &mut Vec<f32>, rel: Vec3) {
        let yaw = f32::from(self.dir) * FRAC_PI_2;
        for (at, size) in [([0.0, -0.29, 0.0], [0.82, 0.42, 0.86]), ([0.0, 0.135, 0.32], [0.40, 0.43, 0.12])] {
            push_box(out, rel + turned(self.dir, at), yaw, size, 0.0, [tex::MAT_METAL; 3], false);
        }
    }
}

#[cfg(test)]
mod tests;
