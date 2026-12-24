//! How poles are drawn (`pole.rs`): the ordinary pole and the long-distance tower as their Sculta bodies, the Power
//! Breaker in `pole_breaker.rs`. The tower (`tools/sculta/families/long_pole.mjs`, 2×2×4 on `LONG_FOOTPRINT`) carries its
//! wires at its arm tips (`HANGS`) and none at its peak (`TOP`). Its grid-coloured sleeves are drawn apart
//! (`long_accent`) because the grid's colour is the factory's, not the pole's. The tower's points are relative to its
//! footprint's centre, y from -2 (the ground) to 2, and match the recipe's.

use crate::block::{tex, LONG_POLE, POLE};
use crate::math::Vec3;

use super::pole::{Pole, INSULATOR_X, INSULATOR_Y, LONG_FOOTPRINT, POLE_RISE};
use super::pole_mount::mount_model;
use super::render::{push_box, push_mesh, push_round, Axis};
use super::{pole_breaker, sculta, tier_mark};

impl Pole {
    /// Slender legacy hit hull for crosshair picking (`hitbox.rs`): never turns a slender pole into a solid AABB.
    pub(super) fn hit_model(&self, out: &mut Vec<f32>, rel: Vec3) {
        if self.is_breaker() {
            return pole_breaker::hit_model(out, rel);
        }
        self.write_static_geometry(out, rel, false);
        self.write_dynamic(out, rel);
    }

    /// Camera-independent pole geometry (post, base/mount, stripe, crossarm, insulators, or long-distance tower).
    pub(super) fn write_static(&self, out: &mut Vec<f32>, rel: Vec3) {
        self.write_static_geometry(out, rel, true);
    }

    fn write_static_geometry(&self, out: &mut Vec<f32>, rel: Vec3, authored: bool) {
        if self.is_cable() {
            return;
        }
        if self.is_long() {
            return long_model(out, rel + LONG_FOOTPRINT.centre(0));
        }
        if self.is_breaker() {
            return pole_breaker::draw_static(out, rel);
        }
        if authored {
            let mesh =
                if self.wall == 0 { sculta::body(POLE, self.tier) } else { sculta::variant(POLE, "wall", self.tier) };
            if let Some(m) = mesh {
                let [x, y, z] = m.centre;
                let tint = u16::from(self.tier).min(7);
                push_mesh(out, rel + Vec3::new(x, y, z), 0.0, 0.0, m.size, m.id, tex::MAT_METAL, tint);
                if self.wall != 0 {
                    mount_model(out, rel, self.wall, self.tier, true);
                }
                return;
            }
        }
        if self.wall == 0 {
            push_box(out, rel + Vec3::new(0.0, -0.42, 0.0), 0.0, [0.38, 0.15, 0.38], 0.0, [tex::FRAME; 3], false);
        } else {
            mount_model(out, rel, self.wall, self.tier, false);
        }
        let post = 0.85 + POLE_RISE as f32;
        let frame = [tex::FRAME; 3];
        // A round steel post tapering to the crossarm, the tier's band round its foot.
        let mid = rel + Vec3::new(0.0, -0.04 + POLE_RISE / 2.0, 0.0);
        push_round(out, mid, 0.0, Axis::Up, [0.13, post, 0.13], POST_TAPER, frame, true);
        if self.tier > 0 {
            let band = [tex::stripe(self.tier); 3];
            push_round(out, rel + Vec3::new(0.0, -0.28, 0.0), 0.0, Axis::Up, [0.16, 0.12, 0.16], 1.0, band, false);
        }
        let top = POLE_RISE;
        push_box(out, rel + Vec3::new(0.0, 0.34 + top, 0.0), 0.0, [0.72, 0.08, 0.11], 0.0, frame, false);
        for x in [-INSULATOR_X, INSULATOR_X] {
            let (glass, wire) = ([tex::FLASK_GLASS; 3], [tex::COPPER_WIRE; 3]);
            let seat = rel + Vec3::new(x, INSULATOR_Y - 0.105 + top, 0.0);
            push_round(out, seat, 0.0, Axis::Up, [0.085, 0.18, 0.085], 1.0, glass, false);
            for h in [-0.04, 0.032] {
                push_round(
                    out,
                    seat + Vec3::new(0.0, h, 0.0),
                    0.0,
                    Axis::Up,
                    [0.15, 0.045, 0.15],
                    0.74,
                    [tex::PIGMENT_WHITE; 3],
                    false,
                );
            }
            push_box(out, rel + Vec3::new(x, INSULATOR_Y + top, 0.0), 0.0, [0.08, 0.05, 0.08], 0.0, wire, false);
        }
    }

    /// Near-camera Mk collars on an ordinary pole, or the arms, lights and channel of a Power Breaker.
    pub(super) fn write_dynamic(&self, out: &mut Vec<f32>, rel: Vec3) {
        if self.is_breaker() {
            return pole_breaker::draw_dynamic(out, rel, self.breaker_closed, self.breaker_ch);
        }
        if !self.is_cable() && !self.is_long() {
            tier_mark::collars(out, rel + Vec3::new(0.0, -0.08, 0.0), 0.13, self.tier);
        }
    }
}

/// How much narrower an ordinary pole's post is at its top than at its foot (top over foot width).
const POST_TAPER: f32 = 0.78;

/// How high the earth-wire peak stands above the footprint's centre (the tower's wire point, for side tests and props).
pub const TOP: f64 = 1.95;

/// How far below a crossarm's tip the insulator string's copper clamp hangs.
const CLAMP_DROP: f64 = 0.31;

/// Where a tower's wires hang (`pole_hang.rs`), lowest level first: how far out a clamp stands from the middle and how
/// high, relative to the footprint's centre. Each is one arm's tip, mirrored to the other side.
pub const HANGS: [(f64, f64); 2] = [(ARMS[0].1, ARMS[0].0 - CLAMP_DROP), (ARMS[1].1, ARMS[1].0 - CLAMP_DROP)];

/// The crossarms: their height and how far out their tips reach (the lower ones further).
const ARMS: [(f64, f64); 2] = [(0.85, 0.92), (1.45, 0.7)];
/// The lowest stretch of a leg, foot to knee: its distance from the middle (along x and z) and its height.
const FOOT: (f64, f64) = (0.80, -1.84);
const KNEE: (f64, f64) = (0.50, -1.05);
/// The grid's sleeve on that stretch, bottom and top.
const SLEEVE: (f64, f64) = (-1.42, -1.34);

/// The tower; `c` is its footprint's centre relative to the camera.
fn long_model(out: &mut Vec<f32>, c: Vec3) {
    if let Some(m) = sculta::body(LONG_POLE, 0) {
        let [x, y, z] = m.centre;
        push_mesh(out, c + Vec3::new(x, y, z), 0.0, 0.0, m.size, m.id, tex::MAT_METAL, 0);
    }
}

/// The tower's grid colour as accents: a sleeve round each leg low down and a collar on the tip of each crossarm; `c` is
/// its footprint's centre relative to the camera.
pub fn long_accent(out: &mut Vec<f32>, c: Vec3, layer: u16) {
    let tex = [layer; 3];
    let leg = |y: f64| FOOT.0 + (KNEE.0 - FOOT.0) * (y - FOOT.1) / (KNEE.1 - FOOT.1);
    for (sx, sz) in [(-1.0, -1.0), (1.0, -1.0), (-1.0, 1.0), (1.0, 1.0)] {
        let at = |y: f64| c + Vec3::new(sx * leg(y), y, sz * leg(y));
        strut(out, at(SLEEVE.0), at(SLEEVE.1), 0.125, tex);
    }
    for (y, reach) in ARMS {
        for s in [-1.0, 1.0] {
            push_box(out, c + Vec3::new(s * (reach - 0.015), y, 0.0), 0.0, [0.03, 0.09, 0.09], 0.0, tex, false);
        }
    }
}

/// A square bar `t` thick from `a` to `b` (camera-relative), a little longer so joints close: a box turned by its yaw
/// and leaned by its pitch (the shader turns local up to (-sin yaw sin pitch, cos pitch, cos yaw sin pitch)).
fn strut(out: &mut Vec<f32>, a: Vec3, b: Vec3, t: f32, tex: [u16; 3]) {
    let d = b - a;
    let run = (d.x * d.x + d.z * d.z).sqrt();
    let len = (run * run + d.y * d.y).sqrt();
    let yaw = if run > 1e-9 { (-d.x).atan2(d.z) } else { 0.0 };
    push_box(out, (a + b) * 0.5, yaw as f32, [t, len as f32 + t, t], 0.0, tex, false);
    let at = out.len() - 4;
    out[at] = run.atan2(d.y) as f32;
}
