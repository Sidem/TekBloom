//! What stands and moves on a drone port's deck (`hangar.rs`): the masts with their status lamps, one moving head a Mk
//! (windsock, wind gauge, radar dish, scanner bar, the wind screens), and where its drones wait. The meshes are
//! attachments of the Sculta recipe (`tools/sculta/drone-components.mjs`), whose measures the constants here match.
//! Presentation only: the wind and the turns come from the render clock, the screens ease in `Processor::display_turn`
//! (a port shows no product), the parked drones are the fleet at home, drawn by `drone_view.rs`.

use std::f64::consts::{FRAC_PI_4, TAU};

use crate::block::{tex, DRONE_PORT};
use crate::factory::sculta::variant;
use crate::factory::{push_mesh, Factory};
use crate::item::CARGO_DRONE;
use crate::math::{anim_sin, Vec3};

use super::hybrid::tint;
use super::model::{local_sc, DIR_SC};
use super::Processor;

/// The deck's top on every Mk, from the footprint's middle.
const DECK: f64 = 0.23;
/// Where the heads of Mk1 to Mk4 turn, in the machine's frame (front towards +z).
const HEADS: [[f64; 3]; 4] = [[1.37, 1.26, -1.37], [1.37, 1.26, -1.37], [1.37, 1.05, -1.37], [1.06, 0.845, 1.06]];
/// The wind screens' hinges: how many, how far out and how high.
const SCREENS: usize = 8;
const HINGE: (f64, f64) = (1.33, 0.262);
/// How far a screen leans in when the port is shut and open, in radians. Every other one leans a little more, so
/// neighbours pass over each other.
const SHUT: f64 = 0.72;
const OPEN: f64 = -0.16;
const WEAVE: f64 = 0.07;
/// Radians a second a powered dish or scanner turns, and how much of its way a screen goes in a second.
const SWEEP: f64 = 0.8;
const UNFOLD: f64 = 0.9;
/// The longest step one frame may move them, in seconds (a port back in sight doesn't jump).
const MAX_STEP: f64 = 0.1;

/// Where drones wait on the deck, by Mk, in the machine's frame. Mk4's cab takes the front right place.
const BERTHS: [&[[f64; 2]]; 5] = [
    &[[-0.88, 0.88], [0.88, 0.88], [-0.88, -0.88], [0.88, -0.88]],
    &RING,
    &RING,
    &[[-0.95, 0.95], [-0.95, -0.95], [0.95, -0.95], [0.0, 0.95], [0.0, -0.95], [-0.95, 0.0], [0.95, 0.0]],
    &[[0.8, 0.0], [0.4, 0.693], [-0.4, 0.693], [-0.8, 0.0], [-0.4, -0.693], [0.4, -0.693]],
];
const RING: [[f64; 2]; 8] =
    [[-0.95, 0.95], [0.95, 0.95], [-0.95, -0.95], [0.95, -0.95], [0.0, 0.95], [0.0, -0.95], [-0.95, 0.0], [0.95, 0.0]];
/// How high a waiting drone's middle is over the deck, and a cargo drone's, which stands on its crate.
const PARKED: f64 = 0.15;
const PARKED_CARGO: f64 = 0.48;

pub(super) fn draw_port(p: &Processor, out: &mut Vec<f32>, centre: Vec3, yaw: f32, time: f64) {
    let (s, c) = DIR_SC[p.dir as usize & 3];
    let lit = tint(p, true);
    if let Some(m) = variant(DRONE_PORT, "rig", p.tier) {
        push_mesh(out, local_sc(centre, s, c, m.centre), yaw, 0.0, m.size, m.id, tex::MAT_METAL, lit);
    }
    let Some(head) = variant(DRONE_PORT, "head", p.tier) else { return };
    let Some(&at) = HEADS.get(usize::from(p.tier)) else {
        let open = p.eased(time, |open, dt| {
            let goal = if p.port().is_some_and(|(_, port)| port.busy) { 1.0 } else { 0.0 };
            open + (goal - open).clamp(-UNFOLD * dt, UNFOLD * dt)
        });
        for k in 0..SCREENS {
            let (foot, axes) = screen(k, open);
            head.push(out, centre + foot, axes, lit);
        }
        return;
    };
    let turn = match p.tier {
        0 => windsock(time),
        1 => (time * 2.4).rem_euclid(TAU) + 0.6 * anim_sin(time * 0.7),
        _ => p.eased(time, |turn, dt| if p.speed > 0 { (turn + SWEEP * dt) % TAU } else { turn }),
    };
    let (ts, tc) = turn.sin_cos();
    let axes = [Vec3::new(tc, 0.0, ts), Vec3::new(0.0, 1.0, 0.0), Vec3::new(-ts, 0.0, tc)];
    head.push(out, local_sc(centre, s, c, at), axes, lit);
}

/// Where a windsock points, about the vertical: every one in the world swings in the same breeze.
fn windsock(time: f64) -> f64 {
    0.6 + 0.30 * anim_sin(time * 0.31) + 0.10 * anim_sin(time * 1.7)
}

/// The hinge of screen `k` from the port's middle and its axes, `open` 0 (shut) to 1 (upright, leaning out a little). Its
/// inner face (+z) looks at the middle.
fn screen(k: usize, open: f64) -> (Vec3, [Vec3; 3]) {
    let (s, c) = (k as f64 * FRAC_PI_4).sin_cos();
    let (inward, up) = (Vec3::new(-s, 0.0, -c), Vec3::new(0.0, 1.0, 0.0));
    let lean = SHUT + (OPEN - SHUT) * open + if k % 2 == 1 { WEAVE } else { 0.0 };
    let (ls, lc) = lean.sin_cos();
    let along = up * lc + inward * ls;
    let face = inward * lc - up * ls;
    let across = Vec3::new(
        along.y * face.z - along.z * face.y,
        along.z * face.x - along.x * face.z,
        along.x * face.y - along.y * face.x,
    );
    (Vec3::new(s * HINGE.0, HINGE.1, c * HINGE.0), [across, along, face])
}

impl Processor {
    /// Steps the value a machine without a product display keeps for its moving part: `next(value, seconds)`.
    pub(super) fn eased(&self, time: f64, next: impl Fn(f64, f64) -> f64) -> f64 {
        let (last, value) = self.display_turn.get();
        let value = next(f64::from(value), (time - last).clamp(0.0, MAX_STEP));
        self.display_turn.set((time, value as f32));
        value
    }
}

impl Factory {
    /// Calls `each` with the middle of every drone waiting on the deck of a port that `near` accepts by its middle, its
    /// heading, and whether it is a cargo drone.
    pub(crate) fn parked_drones(&self, near: impl Fn(Vec3) -> bool, mut each: impl FnMut(Vec3, f32, bool)) {
        for p in self.processors.iter().filter(|p| p.spec.block == DRONE_PORT) {
            let middle = p.pos.as_vec3() + Vec3::new(0.5, 0.5, 0.5) + p.footprint().centre(p.dir);
            if !near(middle) {
                continue;
            }
            let (s, c) = DIR_SC[p.dir as usize & 3];
            let cargo = p.input.count(CARGO_DRONE) > 0;
            let high = DECK + if cargo { PARKED_CARGO } else { PARKED };
            let berths = BERTHS[usize::from(p.tier).min(BERTHS.len() - 1)];
            for (k, &[x, z]) in berths.iter().enumerate().take(p.input.total() as usize) {
                // Set down by hand: no two at quite the same angle.
                let heading = p.dir as f32 * std::f32::consts::FRAC_PI_2 + (k as f32 * 2.4).sin() * 0.25;
                each(local_sc(middle, s, c, [x, high, z]), heading, cargo);
            }
        }
    }
}

#[cfg(test)]
mod tests;
