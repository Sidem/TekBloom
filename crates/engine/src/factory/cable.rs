//! How cables look (their rules are `pole.rs`): a copper knot in the cell with a thin arm towards every
//! neighbouring cell that holds a cable, pole or machine, so a cable hung down a shaft reads as one
//! line. A cable with nothing beside it draws a short vertical stub. Presentation only.
//!
//! `write_cables` draws the placed ones (called with the other machines: `render.rs`); `preview_cable`
//! draws one for the placement ghost (`power_tools.rs`).

use std::f32::consts::{FRAC_PI_2, PI};

use crate::block::{tex, CABLE};
use crate::math::{IVec3, Vec3};

use super::render::{push_box, push_mesh, push_round, Axis, INSTANCE_FLOATS, PITCH};
use super::{sculta, Factory};

/// The six neighbours: +x, -x, +y, -y, +z, -z.
const AROUND: [(i32, i32, i32); 6] = [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)];
const THIN: f32 = 0.07;

/// One cable at camera-relative `rel` (its cell's centre) with an arm towards each neighbour in `arms` (the placement
/// ghost: copper; placed cables wear their grid's colour).
pub fn preview_cable(out: &mut Vec<f32>, rel: Vec3, arms: [bool; 6]) {
    cable(out, rel, arms, tex::COPPER_WIRE);
}

fn cable(out: &mut Vec<f32>, rel: Vec3, arms: [bool; 6], layer: u16) {
    let colour = [layer; 3];
    let stub = !arms.iter().any(|&a| a);
    if let (Some(hub), Some(arm)) = (sculta::body(CABLE, 0), sculta::variant(CABLE, "arm", 0)) {
        let [hx, hy, hz] = hub.centre;
        push_mesh(out, rel + Vec3::new(hx, hy, hz), 0.0, 0.0, hub.size, hub.id, tex::MAT_METAL, 0);
        // Live grid-coloured collar ring wrapping the junction hub.
        push_round(out, rel, 0.0, Axis::Up, [0.20, 0.055, 0.20], 1.0, colour, false);
        let reach = arm.centre[1];
        for (i, &(x, y, z)) in AROUND.iter().enumerate() {
            if arms[i] || stub && y != 0 {
                let at = rel + Vec3::new(f64::from(x) * reach, f64::from(y) * reach, f64::from(z) * reach);
                // Arm is authored along +Y; R_z(roll) * R_x(pitch) maps +Y to (-sin r * cos p, cos r * cos p, sin p).
                let (pitch, roll) = match (x, y, z) {
                    (0, 1, 0) => (0.0, 0.0),
                    (0, -1, 0) => (PI, 0.0),
                    (0, 0, 1) => (FRAC_PI_2, 0.0),
                    (0, 0, -1) => (-FRAC_PI_2, 0.0),
                    (1, 0, 0) => (0.0, -FRAC_PI_2),
                    _ => (0.0, FRAC_PI_2),
                };
                push_mesh(out, at, 0.0, pitch, arm.size, arm.id, tex::MAT_METAL, 0);
                let idx = out.len() - INSTANCE_FLOATS;
                out[idx + PITCH + 1] = roll;
            }
        }
        return;
    }
    push_box(out, rel, 0.0, [0.16, 0.16, 0.16], 0.0, colour, false);
    for (i, &(x, y, z)) in AROUND.iter().enumerate() {
        if arms[i] || stub && y != 0 {
            let at = rel + Vec3::new(x as f64, y as f64, z as f64) * 0.25;
            let size =
                [if x != 0 { 0.5 } else { THIN }, if y != 0 { 0.5 } else { THIN }, if z != 0 { 0.5 } else { THIN }];
            push_box(out, at, 0.0, size, 0.0, colour, false);
        }
    }
}

impl Factory {
    /// Boxes for one cable `i` (from `self.poles`) at offset-relative `rel`.
    pub(super) fn write_cable_one(&self, out: &mut Vec<f32>, i: usize, rel: Vec3) {
        let c = &self.poles[i];
        let arms = AROUND.map(|(x, y, z)| self.at.contains_key(&(c.pos + IVec3::new(x, y, z))));
        cable(out, rel, arms, self.power.pole_layer(i as u32));
    }

    /// Boxes for every cable within `range` of the camera.
    pub(super) fn write_cables(&self, out: &mut Vec<f32>, eye: Vec3, range: f64) {
        for (i, c) in self.poles.iter().enumerate().filter(|(_, p)| p.is_cable()) {
            let rel = c.pos.as_vec3() + Vec3::new(0.5, 0.5, 0.5) - eye;
            if rel.x * rel.x + rel.y * rel.y + rel.z * rel.z <= range * range {
                self.write_cable_one(out, i, rel);
            }
        }
    }
}
