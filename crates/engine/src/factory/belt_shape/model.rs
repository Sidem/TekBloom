//! Presentation of non-flat belt shapes, independent of their simulation paths.
use super::Shape;
use crate::block::{tex, LIFT, UNDERPASS_IN};
use crate::factory::belt::{Belt, BELT_HEIGHT, BELT_TIERS};
use crate::factory::render::{mark_belt_scroll, push_box, push_mesh, INSTANCE_FLOATS, PITCH};
use crate::factory::sculta::{self, Mesh};
use crate::math::Vec3;
use std::f32::consts::{FRAC_PI_2, FRAC_PI_4, PI, SQRT_2};

impl Belt {
    /// The static parts of the model that differ from a flat belt (tier studs live in `Belt::write_studs`).
    /// `at` maps local coordinates (forward is -z, y up from the cell bottom) to offset-relative ones.
    pub(in crate::factory) fn shape_model(
        &self,
        out: &mut Vec<f32>,
        at: &dyn Fn(f32, f32, f32) -> Vec3,
        yaw: f32,
        authored: bool,
    ) {
        let top = BELT_TIERS[self.tier as usize].top;
        let belt = [top, tex::FRAME, tex::FRAME];
        // Rails and frames wear the tier stripe on their sides.
        let rail = [tex::FRAME, tex::belt_rail(self.tier), tex::FRAME];
        match self.shape {
            Shape::Flat => {}
            Shape::Power => {
                if !(authored && sculta::body(crate::block::POWER_BELT, self.tier).is_some()) {
                    crate::factory::belt_power::draw_terminal(out, at, yaw);
                }
            }
            Shape::Up | Shape::Down => {
                if let Some(mesh) = authored.then(|| sculta::variant(crate::block::BELT, "ramp", self.tier)).flatten() {
                    let up = self.shape == Shape::Up;
                    let turn = |x, y, z| if up { at(x, y, z) } else { at(-x, y, -z) };
                    self.draw_shell(out, &turn, if up { yaw } else { yaw + PI }, mesh);
                    // Continuous tread follows the actual linear item height, meeting both neighbouring tops.
                    // Keep the legacy stepped boxes in frame_hit, never use the mesh bounds for picking.
                    let pitch = if up { FRAC_PI_4 } else { -FRAC_PI_4 };
                    let half = 0.04;
                    push_box(
                        out,
                        at(0.0, 0.5 + BELT_HEIGHT - half * pitch.cos(), -half * pitch.sin()),
                        yaw,
                        [0.84, half * 2.0, SQRT_2],
                        0.0,
                        belt,
                        true, // same world-scale UV crop as flat belts; no gold trim from the unused texture edge
                    );
                    mark_belt_scroll(out, self.tier);
                    let rec = out.len() - INSTANCE_FLOATS;
                    out[rec + PITCH] = pitch;
                    return;
                }
                // Three steps, each topped with belt, rising towards the high end.
                for i in 0..3 {
                    let rise = if self.shape == Shape::Up { i as f32 } else { 2.0 - i as f32 };
                    let h = (rise + 0.5) / 3.0 + BELT_HEIGHT;
                    let z = (1.0 - i as f32) / 3.0;
                    push_box(out, at(0.0, h * 0.5, z), yaw, [0.9, h, 1.0 / 3.0], 0.0, belt, true);
                    mark_belt_scroll(out, self.tier);
                    for x in [-0.46, 0.46] {
                        push_box(out, at(x, h - 0.06, z), yaw, [0.07, 0.14, 1.0 / 3.0], 0.0, rail, false);
                    }
                }
            }
            Shape::Lift => self.lift_model(out, at, yaw, belt, rail, authored),
            // A drop stands where a lift facing the other way would (its parts mirrored), but its boxes keep the
            // drop's own heading so the belts' arrows and scroll point the way items go: on, then down, then out.
            Shape::Drop => {
                let back = |x: f32, y: f32, z: f32| at(-x, y, -z);
                self.lift_model(out, &back, yaw, belt, rail, authored);
            }
            Shape::Entry | Shape::Exit => {
                if let Some(mesh) = authored
                    .then(|| {
                        if self.curve_from.is_some() {
                            sculta::variant(UNDERPASS_IN, "hood", self.tier)
                        } else {
                            sculta::body(UNDERPASS_IN, self.tier)
                        }
                    })
                    .flatten()
                {
                    let entry = self.shape == Shape::Entry;
                    let turn = |x, y, z| if entry { at(x, y, z) } else { at(-x, y, -z) };
                    self.draw_shell(out, &turn, if entry { yaw } else { yaw + PI }, mesh);
                    return;
                }
                // In the bent case the recessed mouth leaves the rest of the curve open,
                // including the interaction hull used for picking items.
                let bent = self.curve_from.is_some();
                let (offset, x, height, width, depth, roof_y, roof_h) = if bent {
                    (0.4, 0.46, 0.6, 0.04, 0.2, 0.635, 0.07)
                } else {
                    (0.25, 0.42, 0.64, 0.14, 0.5, 0.62, 0.1)
                };
                let z = if self.shape == Shape::Entry { -offset } else { offset };
                for x in [-x, x] {
                    push_box(out, at(x, height * 0.5, z), yaw, [width, height, depth], 0.0, rail, false);
                }
                push_box(out, at(0.0, roof_y, z), yaw, [0.96, roof_h, depth], 0.0, [tex::COPPER_INGOT; 3], false);
            }
        }
    }

    fn draw_shell(&self, out: &mut Vec<f32>, at: &dyn Fn(f32, f32, f32) -> Vec3, yaw: f32, mesh: Mesh) {
        let [x, y, z] = mesh.centre.map(|v| v as f32);
        push_mesh(out, at(x, y, z), yaw, 0.0, mesh.size, mesh.id, tex::MAT_METAL, u16::from(self.tier));
    }

    /// A lift: one belt that comes in along the floor from the back (the bottom lift), climbs the front spine
    /// (every lift, a full cell high so a stack reads as one belt) and turns forward over the top (the top lift),
    /// level with the belt one ahead and one up, which it overhangs into the cell above by `BELT_HEIGHT`.
    /// Open between stacked lifts: only the top one has a frame ring.
    fn lift_model(
        &self,
        out: &mut Vec<f32>,
        at: &dyn Fn(f32, f32, f32) -> Vec3,
        yaw: f32,
        belt: [u16; 3],
        rail: [u16; 3],
        authored: bool,
    ) {
        const FACE: f32 = -0.18; // the climbing belt's face (items rise at the centre, just behind it)
        const BELT_T: f32 = 0.06;
        const SPINE_FRONT: f32 = -0.44;
        let frame = [tex::FRAME; 3];
        // The spine and the belt climbing it. The belt is a box stood on end (pitched so its top faces back and
        // its forward scroll runs upwards): every piece is a full cell high, so stacked pieces scroll in phase.
        let spine_back = FACE - BELT_T;
        let spine = [0.92, 1.0, spine_back - SPINE_FRONT];
        let shell = authored
            .then(|| match (self.lift_below, self.lift_above) {
                (false, false) => sculta::body(LIFT, self.tier),
                (false, true) => sculta::variant(LIFT, "foot", self.tier),
                (true, false) => sculta::variant(LIFT, "head", self.tier),
                (true, true) => sculta::variant(LIFT, "middle", self.tier),
            })
            .flatten();
        if let Some(mesh) = shell {
            self.draw_shell(out, at, if self.shape == Shape::Drop { yaw + PI } else { yaw }, mesh);
        } else {
            push_box(out, at(0.0, 0.5, (spine_back + SPINE_FRONT) * 0.5), yaw, spine, 0.0, rail, true);
        }
        push_box(out, at(0.0, 0.5, FACE - BELT_T * 0.5), yaw, [0.84, BELT_T, 1.0], 0.0, belt, true);
        mark_belt_scroll(out, self.tier);
        let rec = out.len() - INSTANCE_FLOATS;
        // Stood on end: a lift's arrows run up its face, a drop's down (tipped the other way).
        out[rec + PITCH] = if self.shape == Shape::Drop { -FRAC_PI_2 } else { FRAC_PI_2 };
        if shell.is_none() {
            for x in [-0.42, 0.42] {
                push_box(out, at(x, 0.5, 0.42), yaw, [0.08, 1.0, 0.08], 0.0, frame, true);
            }
        }
        // A flat belt span with its rails at height `y`, from `back` to `front` (local z).
        let span = |out: &mut Vec<f32>, y: f32, back: f32, front: f32| {
            let (z, len) = ((back + front) * 0.5, back - front);
            push_box(out, at(0.0, y + BELT_HEIGHT * 0.5, z), yaw, [0.84, BELT_HEIGHT, len], 0.0, belt, true);
            mark_belt_scroll(out, self.tier);
            if shell.is_none() {
                for x in [-0.46, 0.46] {
                    push_box(out, at(x, y + 0.13, z), yaw, [0.08, 0.26, len], 0.0, rail, true);
                }
            }
        };
        if !self.lift_below {
            // The way in: a belt from the back edge into the foot of the climb, with a flat belt's back bar unless a
            // belt feeds it.
            span(out, 0.0, 0.5, FACE - 0.02);
            // (A drop's floor belt is its way out: no end bar.)
            if !self.fed_by_belt && self.shape == Shape::Lift {
                push_box(out, at(0.0, 0.2, 0.45), yaw, [0.83, 0.07, 0.08], 0.0, [tex::DRILL; 3], false);
            }
        }
        if !self.lift_above {
            // The way out: over the top of the spine to the front edge, where the next belt starts.
            span(out, 1.0, FACE + 0.01, -0.5);
            push_box(out, at(0.0, 0.96, 0.42), yaw, [0.84, 0.08, 0.08], 0.0, frame, true);
            let (z, len) = ((0.42 + spine_back) * 0.5, 0.42 - spine_back);
            if shell.is_none() {
                for x in [-0.42, 0.42] {
                    push_box(out, at(x, 0.96, z), yaw, [0.08, 0.08, len], 0.0, frame, true);
                }
            }
        }
    }
}
