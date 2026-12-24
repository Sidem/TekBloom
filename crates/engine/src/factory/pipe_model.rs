//! 3D models for pipework (pipes, pumps and outlets; presentation only), from the Sculta meshes of `sculta`.
//!
//! - Pipes: a straight length, or a hub ball with one arm per joined face, in the variant of the network's fluid; water
//!   and steam on one network light the collars red. Meshes run along +Y from the cell's centre and `along` turns them.
//! - Pumps: a body per tier with the same arms, a fan that spins with the pressure, a status lamp and near Mk studs.
//! - Outlets: a valve body turned to its facing, a status lamp on the gauge, and a dynamic multi-segment parabolic
//!   water jet whose thickness, forward throw and spray scale visually with hydraulic pressure (`Pipework::pressure`).

use std::f32::consts::{FRAC_PI_2, PI};

use crate::block::{tex, OUTLET, PIPE, PUMP};
use crate::math::{anim_angle, Vec3};

use super::pipes::{Flow, Fluid, Part, Pipework};
use super::render::{push_box, push_framed, push_mesh, Framed};
use super::sculta::{self, Mesh};
use super::{tier_mark, tiers, DIRS, FACES};

/// A mesh tint whose `status_lamp` material shows a problem (`push_mesh`).
const FAULT: u16 = 3 << 3;
/// The mouth of an outlet's spout: this far towards its facing and up from the cell's centre.
const MOUTH: (f64, f64) = (0.41, -0.23);

impl Pipework {
    /// Camera- and time-independent pipework geometry (pipes, hubs, arms, pump and outlet bodies).
    pub(super) fn write_static(&self, out: &mut Vec<f32>, rel: Vec3) {
        let (run, arm, tint) = match self.fluid {
            Fluid::Water => (sculta::body(PIPE, 0), "arm", 0),
            Fluid::Steam => (sculta::variant(PIPE, "steam", 0), "arm_steam", 0),
            Fluid::Mixed => (sculta::variant(PIPE, "mixed", 0), "arm_mixed", FAULT),
        };
        let joined = || (0..6).filter(|&f| self.arms & (1 << f) != 0);
        if self.part == Part::Pipe {
            // Joined along one axis (or none: then as it was placed) it is a straight length.
            let face = joined().next().unwrap_or(if DIRS[self.facing as usize].x != 0 { 0 } else { 4 });
            if joined().all(|f| f / 2 == face / 2) {
                along(out, rel, face & !1, run, tint);
                return;
            }
            stand(out, rel, 0.0, sculta::variant(PIPE, "hub", 0), 0);
        }
        let arm = sculta::variant(PIPE, arm, 0);
        for f in joined() {
            along(out, rel, f, arm, tint);
        }
        match self.part {
            Part::Pipe => {}
            Part::Pump => stand(out, rel, 0.0, sculta::body(PUMP, self.tier), self.tier_tint()),
            Part::Outlet => {
                let d = DIRS[self.facing as usize];
                stand(out, rel, (-d.x as f32).atan2(d.z as f32), sculta::body(OUTLET, 0), 0);
            }
        }
    }

    /// Animated and near-camera parts of a pump or outlet (fan, pressure jet, status lamp, tier studs).
    pub(super) fn write_dynamic(&self, out: &mut Vec<f32>, rel: Vec3, time: f64) {
        match self.part {
            Part::Pipe => {}
            Part::Pump => {
                tier_mark::ring(out, rel + Vec3::new(0.0, -0.43, 0.0), 0.0, [0.43, 0.43], self.tier);
                let share = 0.4 + 0.6 * (f64::from(self.pressure) / 1000.0);
                for fan in sculta::parts(PUMP, self.tier) {
                    let turning = self.flow == Flow::Working;
                    let spin = if turning { anim_angle(time * fan.motion.rate * share) } else { 0.0 };
                    let [x, y, z] = fan.motion.pivot;
                    stand(out, rel + Vec3::new(x, y, z), spin, Some(fan.mesh), self.tier_tint());
                }
                let lamp = [lamp(self.flow); 3];
                push_box(out, rel + Vec3::new(0.0, 0.37, 0.18), 0.0, [0.12, 0.08, 0.02], 0.0, lamp, false);
            }
            Part::Outlet => draw_outlet_dynamic(out, rel, self.facing, self.flow, self.pressure, time),
        }
    }

    /// The colour of a pump's kit, for its tier materials.
    fn tier_tint(&self) -> u16 {
        u16::from(tiers::family(PUMP).map_or(self.tier, |f| f.colour(self.tier)))
    }
}

/// Pushes `mesh` upright about `rel`, turned by `yaw`.
fn stand(out: &mut Vec<f32>, rel: Vec3, yaw: f32, mesh: Option<Mesh>, tint: u16) {
    let Some(m) = mesh else { return };
    let ([x, y, z], (s, c)) = (m.centre, f64::from(yaw).sin_cos());
    let at = rel + Vec3::new(c * x - s * z, y, s * x + c * z);
    push_mesh(out, at, yaw, 0.0, m.size, m.id, tex::MAT_METAL, tint);
}

/// Pushes `mesh`, made along +Y from the cell's centre, towards face `f` of `FACES`. Only yaw and pitch turn it, as an
/// icon keeps no roll (`shape_of`).
fn along(out: &mut Vec<f32>, rel: Vec3, f: usize, mesh: Option<Mesh>, tint: u16) {
    let Some(m) = mesh else { return };
    let (yaw, pitch) =
        [(-FRAC_PI_2, FRAC_PI_2), (FRAC_PI_2, FRAC_PI_2), (0.0, 0.0), (0.0, PI), (0.0, FRAC_PI_2), (0.0, -FRAC_PI_2)]
            [f];
    push_mesh(out, rel + FACES[f].as_vec3() * m.centre[1], yaw, pitch, m.size, m.id, tex::MAT_METAL, tint);
}
/// Dynamic outlet elements: status/pressure lamp on the top gauge, plus a pressure-driven parabolic water jet
/// arching out of the copper spout into the `front` voxel (and spray droplets at medium/high pressure).
fn draw_outlet_dynamic(out: &mut Vec<f32>, rel: Vec3, facing: u8, flow: Flow, pressure: u16, time: f64) {
    // Status lamp on top of the pressure gauge (y = +0.30 .. +0.38).
    push_box(out, rel + Vec3::new(0.0, 0.34, 0.0), 0.0, [0.12, 0.08, 0.12], 0.0, [lamp(flow); 3], false);
    if flow != Flow::Working || pressure == 0 {
        return;
    }
    let d = DIRS[facing as usize].as_vec3();
    let right = Vec3::new(d.z, 0.0, -d.x);
    let p = (f64::from(pressure) / 1000.0).clamp(0.2, 1.0);
    let width = (0.08 + 0.11 * p) as f32;
    let throw = 0.22 + 0.42 * p;
    let drop = 0.58;
    let scroll = (time * (2.0 + 3.0 * p)) as f32;
    let start = rel + d * MOUTH.0 + Vec3::new(0.0, MOUTH.1, 0.0);

    // Four parabolic jet segments connecting the spout mouth cleanly into the falling water voxel.
    const SEGS: usize = 4;
    for k in 0..SEGS {
        let t0 = k as f64 / SEGS as f64;
        let t1 = (k + 1) as f64 / SEGS as f64;
        let pt = |t: f64| start + d * (throw * t) - Vec3::new(0.0, 0.08 * t + drop * t * t, 0.0);
        let (a, b) = (pt(t0), pt(t1));
        let seg = b - a;
        let len = (seg.x * seg.x + seg.y * seg.y + seg.z * seg.z).sqrt();
        if len < 1e-4 {
            continue;
        }
        let mid = (a + b) * 0.5;
        let y_ax = seg * (1.0 / len);
        let z_ax = cross(right, y_ax);
        let w = width * (1.0 - 0.06 * k as f32);
        push_framed(
            out,
            mid,
            [right, y_ax, z_ax],
            [w, len as f32 * 1.08, w],
            [tex::WATER; 3],
            Framed { taper: Some(1.0), slide: Some(scroll) },
        );
    }

    // Animated white foam spray around the jet at medium/high pressure.
    if p >= 0.45 {
        for k in 0..3usize {
            let phase = (time * (2.2 + p) + k as f64 / 3.0).fract();
            let lateral = ((k as f64 - 1.0) * 0.10) * (0.4 + phase);
            let pos = start + d * (throw * (0.2 + 0.85 * phase)) + right * lateral
                - Vec3::new(0.0, 0.10 * phase + (drop + 0.18) * phase * phase, 0.0);
            let sz = ((0.08 + 0.05 * p) * (1.0 - 0.65 * phase)) as f32;
            push_box(out, pos, pos.x.atan2(pos.z) as f32, [sz; 3], 0.0, [tex::SMOKE_THIN; 3], false);
        }
    }
}

/// Right-handed cross product `a × b`.
fn cross(a: Vec3, b: Vec3) -> Vec3 {
    Vec3::new(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x)
}

/// Draws a see-through placement preview of an outlet at `rel` facing `facing`, with connecting stubs for `arms`
/// and a preview water arc so the player immediately sees which way the spout will pour.
pub fn preview_outlet(out: &mut Vec<f32>, rel: Vec3, facing: u8, arms: u8, time: f64) {
    let mut p = Pipework::new(crate::math::IVec3::ZERO, OUTLET, facing);
    p.arms = arms;
    p.flow = Flow::Working;
    p.pressure = 750;
    p.write_static(out, rel);
    p.write_dynamic(out, rel, time);
}

/// The status lamp: green working, yellow full or blocked, red without power, water or head pressure.
fn lamp(flow: Flow) -> u16 {
    match flow {
        Flow::Working => tex::LAMP_GREEN,
        Flow::Full | Flow::Blocked => tex::LAMP_YELLOW,
        Flow::NoPower | Flow::NoWater | Flow::TooHigh => tex::LAMP_RED,
        Flow::Idle => tex::FRAME,
    }
}

#[cfg(test)]
mod tests;
