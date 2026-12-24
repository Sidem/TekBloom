//! How a Farm Depot looks (presentation only): the barn is its Sculta body; the tractor that drives the field's rows, its
//! wheels, the implement it carries for its job (disc harrow, seed drill, combine header with its reel) and the field's
//! corner posts are attachments (`tools/sculta/families/farm_depot.mjs`) posed here from the job's progress.

use crate::block::FARM_DEPOT;
use crate::factory::sculta;
use crate::math::{anim_angle, anim_sin, Vec3};

use super::super::super::DIRS;
use super::super::hybrid::tint;
use super::super::model::{part, Look, Part};
use super::super::pose::{about_x, axes, point};
use super::super::{Extra, Processor, Status};
use super::{serpentine_place, FarmJob, FarmState, CELL_TICKS, FIELD_CELLS, FIELD_SPAN, RETURN_TICKS};

pub(super) const PARTS: [Part; 1] = [part([0.0; 3], [0.0; 3], Look::FarmRig)];

/// The wheels in the tractor's frame: which, their middle, their radius.
const WHEELS: [(&str, [f64; 3], f64); 4] = [
    ("wheel", [-0.52, 0.34, 0.48], 0.34),
    ("wheel", [0.52, 0.34, 0.48], 0.34),
    ("small", [-0.36, 0.24, -0.56], 0.24),
    ("small", [0.36, 0.24, -0.56], 0.24),
];
/// Where the beacon stands on the cab, and the axles of the harrow's discs and the header's reel.
const BEACON_AT: [f64; 3] = [0.0, 1.165, 0.22];
const DISCS_AT: [f64; 3] = [0.0, 0.16, -1.05];
const REEL_AT: [f64; 3] = [0.0, 0.56, -1.20];
/// The beacon's lamp colour (`push_mesh`'s tint): amber.
const AMBER: u16 = 2 << 3;

/// Draws the tractor with its implement and the posts at the field's corners.
pub(in crate::factory::process) fn draw_farm_rig(p: &Processor, out: &mut Vec<f32>, rel: Vec3, time: f64) {
    let Extra::Farm(f) = &p.extra else { return };
    let back = DIRS[p.dir as usize % 4].as_vec3();
    let right = DIRS[(p.dir as usize + 1) % 4].as_vec3();
    let up = Vec3::new(0.0, 1.0, 0.0);

    let mesh = |name| sculta::variant(FARM_DEPOT, name, p.tier);
    let lit = tint(p, true);
    if let Some(post) = mesh("post") {
        for (ahead, side) in [(2.0, -7.0), (2.0, 8.0), (1.0 + FIELD_SPAN as f64, -7.0), (1.0 + FIELD_SPAN as f64, 8.0)]
        {
            post.push(out, rel + back * ahead + right * side, axes(p.dir), lit);
        }
    }

    let (at, fwd, gone) = rig_pose(f, rel, back, right, p.status == Status::Working, time);
    // The rig's nose is its mesh's -z.
    let frame = [Vec3::new(-fwd.z, 0.0, fwd.x), up, fwd * -1.0];
    let working = p.status == Status::Working && f.job.working();
    let mut put = |name, place: [f64; 3], turn: f64, tint: u16| {
        if let Some(m) = mesh(name) {
            m.push(out, at + point(frame, place), about_x(frame, turn), tint);
        }
    };
    put("tractor", [0.0; 3], 0.0, lit);
    put(if f.job == FarmJob::Harvest { "tank" } else { "box" }, [0.0; 3], 0.0, lit);
    for (name, place, radius) in WHEELS {
        put(name, place, f64::from(anim_angle(-gone / radius)), lit);
    }
    let blink = working && (time * 4.0) as i64 % 2 == 0;
    put("beacon", BEACON_AT, 0.0, (lit & 7) | if blink { AMBER } else { 0 });
    match f.job {
        FarmJob::Till => {
            put("harrow", [0.0; 3], 0.0, lit);
            put("discs", DISCS_AT, f64::from(anim_angle(-gone / 0.155)), lit);
        }
        FarmJob::Sow => put("drill", [0.0; 3], 0.0, lit),
        FarmJob::Harvest => {
            put("header", [0.0; 3], 0.0, lit);
            put("reel", REEL_AT, if working { f64::from(anim_angle(time * -5.2)) } else { -0.4 }, lit);
        }
        FarmJob::Idle | FarmJob::Return => {}
    }
}

/// Where the rig stands on the ground (camera-relative), which way it drives, and how far it has gone, in blocks.
fn rig_pose(f: &FarmState, rel: Vec3, back: Vec3, right: Vec3, working: bool, time: f64) -> (Vec3, Vec3, f64) {
    let bay = rel + back * 0.85 + right * 0.50 + Vec3::new(0.0, -0.40, 0.0);
    let ground_y = -0.50;
    let to_world =
        |(ahead, side): (i32, i32)| rel + back * ahead as f64 + right * side as f64 + Vec3::new(0.0, ground_y, 0.0);

    match f.job {
        FarmJob::Idle => (bay, back, 0.0),
        FarmJob::Return => {
            let t = (f64::from(f.step_ticks) / f64::from(RETURN_TICKS)).clamp(0.0, 1.0);
            let ease = t * t * (3.0 - 2.0 * t);
            let last = to_world(serpentine_place(FIELD_CELLS - 1));
            let pos = last + (bay - last) * ease;
            let dir = unit_xz(bay - last, back * -1.0);
            (pos, dir, (bay - last).length() * ease)
        }
        FarmJob::Till | FarmJob::Sow | FarmJob::Harvest => {
            let col = f.col.min(FIELD_CELLS - 1);
            let cur = to_world(serpentine_place(col));
            let next = to_world(serpentine_place((col + 1).min(FIELD_CELLS - 1)));
            let frac = (f64::from(f.step_ticks) / f64::from(CELL_TICKS)).clamp(0.0, 1.0);
            let bob = if working { anim_sin(time * 14.0) * 0.015 } else { 0.0 };
            let pos = cur + (next - cur) * frac + Vec3::new(0.0, bob, 0.0);
            let row = i32::from(col) / FIELD_SPAN;
            let row_dir = if row % 2 == 0 { right } else { right * -1.0 };
            let heading = unit_xz(next - cur, row_dir);
            (pos, heading, f64::from(col) + frac)
        }
    }
}

#[inline]
fn unit_xz(v: Vec3, fallback: Vec3) -> Vec3 {
    let len = (v.x * v.x + v.z * v.z).sqrt();
    if len > 1e-4 {
        Vec3::new(v.x / len, 0.0, v.z / len)
    } else {
        fallback
    }
}
