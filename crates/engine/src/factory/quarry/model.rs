//! The quarry's model (presentation only), all from the Sculta meshes of `tools/sculta/families/quarry.mjs`: the station
//! at the rim, and the rig over the pit in its tier's way of working: Mk1 a timber cable rig dropping a chisel, Mk2 a
//! steel gantry with an auger, Mk3 an ivory portal with a twin-wheel trench cutter. Posts and shoring reach down to
//! `dig.bottom`; the bridge and trolley stand over the block being dug.
//!
//! Every movement follows the quarry's own progress on its block, so nothing pretends to work: the trolley travels in
//! the first `TRAVEL` of a block, the tool goes down as the block is dug (`plunge`) and the drum turns with the line it
//! pays out. Only the auger and cutter wheels turn by the clock, while it digs.
//! To change a look: the recipe. To add a piece: an attachment there, and where it stands here.

use std::f32::consts::{FRAC_PI_2, PI};

use crate::block::{tex, QUARRY};
use crate::math::{anim_angle, Vec3};

use super::super::render::{push_mesh, push_round, push_strand, Axis};
use super::super::{sculta, tier_mark, tiers, DIRS};
use super::{Quarry, QuarryMode, QuarryStatus};

/// How high the gantry runway sits above the quarry's top dig layer.
const GANTRY: f64 = 3.0;
/// Share of each block's dig time the head spends travelling to it.
const TRAVEL: f64 = 0.3;
/// Vertical spacing (blocks) between intermediate perimeter shoring collars inside deep pits.
const RING_STEP: i32 = 6;
/// How long the repeated modules are drawn at most, in blocks; they stretch to fill their run evenly.
const POST_BAY: f64 = 2.0;
const BEAM_BAY: f64 = 1.5;
const WALE_BAY: f64 = 4.0;
const STEM_BAY: f64 = 1.25;
/// The bridge girders above the runway, their share of a runway beam's section, and how far each lies off the head.
const BRIDGE: f64 = 0.34;
const GIRDER: f32 = 0.78;
const GIRDER_OFF: f64 = 0.26;
/// How far outside the near beam the guide mast turns the line, towards the station.
const GUIDE: f64 = 0.20;
/// How far the tool's edge ends below the top of the block, how far above it it travels, and how high the chisel is
/// lifted for its blow.
const BITE: f64 = 0.7;
const CLEAR: f64 = 0.1;
const LIFT: f64 = 0.75;

/// Where a tier's fixed points are, matching its recipe: station points in the machine's frame (pit at -z).
struct Rig {
    /// The drum's axle, and how thick the line lies on it.
    drum: [f64; 3],
    wound: f64,
    lamp: [f64; 3],
    /// Where the line leaves the station for the gantry; where it meets the trolley, above the bridge.
    lead: [f64; 3],
    meet: f64,
    line: (f32, u16),
    /// The stem hangs from here (below the bridge) and ends at this height on the tool.
    chuck: f64,
    neck: f64,
}

const RIGS: [Rig; 3] = [
    Rig {
        drum: [0.0, -0.02, -0.12],
        wound: 0.155,
        lamp: [0.40, 0.395, 0.40],
        lead: [0.0, 1.14, -0.385],
        meet: 0.69,
        line: (0.045, tex::WOOL_FLEECE),
        chuck: -0.45,
        neck: 0.98,
    },
    Rig {
        drum: [0.0, 0.54, -0.26],
        wound: 0.175,
        lamp: [0.40, 0.68, 0.38],
        lead: [0.0, 0.88, -0.37],
        meet: 0.70,
        line: (0.075, tex::MAT_RUBBER),
        chuck: 0.05,
        neck: 0.88,
    },
    Rig {
        drum: [0.235, 0.17, -0.30],
        wound: 0.155,
        lamp: [-0.205, 0.45, 0.03],
        lead: [0.0, 1.06, -0.40],
        meet: 0.70,
        line: (0.055, tex::MAT_GUNMETAL),
        chuck: 0.05,
        neck: 0.86,
    },
];

/// Pushes the rig's meshes at a tier, camera-relative.
struct Pieces<'a> {
    out: &'a mut Vec<f32>,
    tier: u8,
    tint: u16,
}

impl Pieces<'_> {
    fn mesh(&mut self, m: Option<sculta::Mesh>, at: Vec3, yaw: f32, pitch: f32, scale: [f32; 3]) {
        let Some(m) = m else { return };
        let c = [0, 1, 2].map(|k| m.centre[k] * f64::from(scale[k]));
        let ((sp, cp), (s, co)) = (f64::from(pitch).sin_cos(), f64::from(yaw).sin_cos());
        let (y, z) = (cp * c[1] - sp * c[2], sp * c[1] + cp * c[2]);
        let centre = at + Vec3::new(co * c[0] - s * z, y, s * c[0] + co * z);
        let size = [0, 1, 2].map(|k| m.size[k] * scale[k]);
        push_mesh(self.out, centre, yaw, pitch, size, m.id, tex::MAT_METAL, self.tint);
    }

    /// The attachment `name` with its origin at `at`.
    fn put(&mut self, name: &str, at: Vec3, yaw: f32, pitch: f32) {
        self.mesh(sculta::variant(QUARRY, name, self.tier), at, yaw, pitch, [1.0; 3]);
    }

    /// Fills the run from `a` to `b` (along one axis) with modules `name` of about `bay` each, `across` as thick as
    /// authored. Level modules run along their own x, upright ones along y.
    fn run(&mut self, name: &str, a: Vec3, b: Vec3, bay: f64, across: f32, yaw: f32) {
        let (d, mesh) = (b - a, sculta::variant(QUARRY, name, self.tier));
        let n = (d.length() / bay).ceil().max(1.0);
        let long = (d.length() / n) as f32;
        let (yaw, scale) = if d.y.abs() > d.x.abs() + d.z.abs() {
            (yaw, [across, long, across])
        } else if d.z.abs() > d.x.abs() {
            (FRAC_PI_2, [long, across, across])
        } else {
            (0.0, [long, across, across])
        };
        for i in 0..n as u32 {
            self.mesh(mesh, a + d * ((f64::from(i) + 0.5) / n), yaw, 0.0, scale);
        }
    }
}

/// Static quarry geometry (station casing, guide mast, corner posts, shoring wales and runway beams) relative to
/// `rel` (the station's cell centre). Cached in per-chunk `static_boxes` via `bin_boxes` (`static_view.rs`).
pub(super) fn draw_static(q: &Quarry, out: &mut Vec<f32>, rel: Vec3) {
    let centre = q.pos.as_vec3() + Vec3::new(0.5, 0.5, 0.5);
    let at = |p: Vec3| rel + (p - centre);
    let yaw = f32::from(q.facing) * FRAC_PI_2;
    let dig = q.dig_box();
    let (lo, hi) = dig.bounds();
    let (x0, x1, z0, z1) = (lo.x as f64, hi.x as f64 + 1.0, lo.z as f64, hi.z as f64 + 1.0);
    let beam = dig.top as f64 + GANTRY;
    let tint = u16::from(tiers::family(QUARRY).map_or(q.tier, |f| f.colour(q.tier)));
    let mut p = Pieces { out, tier: q.tier, tint };
    p.mesh(sculta::body(QUARRY, q.tier), rel, yaw, 0.0, [1.0; 3]);
    let near = q.pos.as_vec3() + Vec3::new(0.5, 0.0, 0.5) + DIRS[q.facing as usize].as_vec3() * 0.5;
    p.put("guide", at(Vec3::new(near.x, beam, near.z)), yaw, 0.0);

    // Corner posts: full depth for `Shaft`, base to crest for `Hillside`, on the rim for the stepped pits.
    let foot = match q.mode {
        QuarryMode::Shaft | QuarryMode::Hillside => dig.bottom as f64,
        QuarryMode::Terraced | QuarryMode::Ramp => dig.top as f64,
    };
    for (x, z, turn) in [(x0, z1, 0.0), (x0, z0, FRAC_PI_2), (x1, z0, PI), (x1, z1, PI + FRAC_PI_2)] {
        p.put("foot", at(Vec3::new(x, foot, z)), 0.0, 0.0);
        p.run("post", at(Vec3::new(x, foot, z)), at(Vec3::new(x, beam, z)), POST_BAY, 1.0, 0.0);
        p.put("cap", at(Vec3::new(x, beam, z)), turn, 0.0);
    }

    // Shoring collars round the pit, and the runway's four beams.
    for y in collars(q.mode, dig.bottom, dig.top) {
        frame(&mut p, "wale", WALE_BAY, [x0, x1, z0, z1], |x, z| at(Vec3::new(x, y, z)));
    }
    frame(&mut p, "beam", BEAM_BAY, [x0, x1, z0, z1], |x, z| at(Vec3::new(x, beam, z)));
}

/// Moving and status-dependent quarry parts (Mk studs, status lamp, winch drum, travelling bridge, trucks, trolley,
/// stem, cutter and cable lines), camera-relative.
pub(super) fn draw_dynamic(q: &Quarry, out: &mut Vec<f32>, rel: Vec3, time: f64) {
    let rig = &RIGS[usize::from(q.tier).min(RIGS.len() - 1)];
    let centre = q.pos.as_vec3() + Vec3::new(0.5, 0.5, 0.5);
    let at = |p: Vec3| rel + (p - centre);
    let yaw = f32::from(q.facing) * FRAC_PI_2;
    let loc = |[x, y, z]: [f64; 3]| {
        let (s, c) = f64::from(yaw).sin_cos();
        rel + Vec3::new(c * x - s * z, y, s * x + c * z)
    };
    let dig = q.dig_box();
    let (lo, hi) = dig.bounds();
    let (x0, x1, z0, z1) = (lo.x as f64, hi.x as f64 + 1.0, lo.z as f64, hi.z as f64 + 1.0);
    let beam = dig.top as f64 + GANTRY;
    let bridge = beam + BRIDGE;
    let working = q.status == QuarryStatus::Digging && q.progress > 0;

    // The head: over the block before while it travels, then over this one.
    let done = (q.progress as f64 / q.full_work() as f64).min(1.0);
    let (a, b) = (q.from.as_vec3(), q.head.as_vec3());
    let h = a + (b - a) * (done / TRAVEL).min(1.0) + Vec3::new(0.5, 1.0, 0.5);
    let tool = h.y + plunge(q.tier, done);

    // Near Mk studs, status lamp, and the drum turned by the line it has paid out to the tool.
    tier_mark::ring(out, loc([0.0, -0.42, 0.0]), yaw, [0.47, 0.47], q.tier);
    push_round(out, loc(rig.lamp), yaw, Axis::Up, [0.10, 0.13, 0.10], 1.0, [lamp(q.status); 3], false);
    let tint = u16::from(tiers::family(QUARRY).map_or(q.tier, |f| f.colour(q.tier)));
    let mut p = Pieces { out, tier: q.tier, tint };
    let near = |out: f64, y: f64| {
        let p = q.pos.as_vec3() + Vec3::new(0.5, 0.0, 0.5) + DIRS[q.facing as usize].as_vec3() * (0.5 - out);
        Vec3::new(p.x, y, p.z)
    };
    let (meet, top) = (Vec3::new(h.x, bridge + rig.meet, h.z), near(GUIDE, bridge + rig.meet));
    let paid = (meet - top).length() + (bridge - tool);
    p.put("drum", loc(rig.drum), yaw, (paid / rig.wound).rem_euclid(std::f64::consts::TAU) as f32);

    // The travelling bridge: twin girders on two trucks, across the way it faces.
    let along_z = DIRS[q.facing as usize].z != 0;
    let turn = if along_z { 0.0 } else { FRAC_PI_2 };
    for off in [-GIRDER_OFF, GIRDER_OFF] {
        let (a, b) = if along_z {
            (Vec3::new(x0, bridge, h.z + off), Vec3::new(x1, bridge, h.z + off))
        } else {
            (Vec3::new(h.x + off, bridge, z0), Vec3::new(h.x + off, bridge, z1))
        };
        p.run("beam", at(a), at(b), BEAM_BAY, GIRDER, 0.0);
    }
    for s in [0.0, 1.0] {
        let (x, z) = if along_z { (x0 + (x1 - x0) * s, h.z) } else { (h.x, z0 + (z1 - z0) * s) };
        p.put("truck", at(Vec3::new(x, beam + 0.30, z)), turn, 0.0);
    }
    p.put("trolley", at(Vec3::new(h.x, bridge, h.z)), turn, 0.0);

    // The stem down to the tool. The auger turns with its stem; the chisel an eighth of a turn between blows; the two
    // cutter wheels against each other.
    let clock = if working { time } else { 0.0 };
    let spin = [f64::from(q.next % 8) * f64::from(PI) / 4.0, clock * 7.0, 0.0][usize::from(q.tier).min(2)];
    let spin = anim_angle(spin);
    let (stem, bit) = (at(Vec3::new(h.x, bridge + rig.chuck, h.z)), at(Vec3::new(h.x, tool, h.z)));
    let neck = bit + Vec3::new(0.0, rig.neck, 0.0);
    // The rope runs on up through the deck to its sheave.
    let hang = if q.tier == 0 { at(Vec3::new(h.x, bridge + 0.40, h.z)) } else { stem };
    p.run("stem", neck, hang, STEM_BAY, 1.0, if q.tier == 1 { spin } else { turn });
    p.put("tool", bit, turn, 0.0);
    if q.tier < 2 {
        p.put("cutter", bit, spin, 0.0);
    } else {
        for side in [-1.0, 1.0] {
            let (x, z) = if along_z { (0.0, 0.215 * side) } else { (0.215 * side, 0.0) };
            let roll = anim_angle(clock * 8.0) * side as f32;
            p.put("cutter", bit + Vec3::new(x, 0.20, z), turn, if along_z { roll } else { -roll });
        }
    }

    // The line from the station up over the runway and across to the trolley.
    let (thick, layer) = rig.line;
    push_strand(out, loc(rig.lead), at(top), thick, layer);
    push_strand(out, at(top), at(meet), thick, layer);
}

pub(super) fn draw(q: &Quarry, out: &mut Vec<f32>, rel: Vec3, time: f64) {
    draw_static(q, out, rel);
    draw_dynamic(q, out, rel, time);
}

/// Four runs of module `name` round the rectangle `[x0, x1, z0, z1]`, whose corners `at` places.
fn frame(p: &mut Pieces, name: &str, bay: f64, [x0, x1, z0, z1]: [f64; 4], at: impl Fn(f64, f64) -> Vec3) {
    for z in [z0, z1] {
        p.run(name, at(x0, z), at(x1, z), bay, 1.0, 0.0);
    }
    for x in [x0, x1] {
        p.run(name, at(x, z0), at(x, z1), bay, 1.0, 0.0);
    }
}

/// The heights of the shoring collars: every `RING_STEP` down a `Shaft`, at the rim of the stepped pits, at the base and
/// crest of a `Hillside` cut.
fn collars(mode: QuarryMode, bottom: i32, top: i32) -> impl Iterator<Item = f64> {
    let (first, step) = match mode {
        QuarryMode::Shaft => (bottom, RING_STEP),
        QuarryMode::Terraced | QuarryMode::Ramp => (top, RING_STEP),
        QuarryMode::Hillside => (bottom, (top - bottom).max(1)),
    };
    let below = (first..top).step_by(step as usize);
    below.chain(std::iter::once(top)).map(|y| f64::from(y) + 0.14)
}

/// How far the tool's edge is above (or, below 0, in) the top of its block once `done` of the work on it is.
/// The chisel is winched up and dropped, and the block breaks as it lands; the others bore down through the block and
/// lift out on the way to the next.
fn plunge(tier: u8, done: f64) -> f64 {
    const DROP: f64 = 0.82;
    let ease = |t: f64| t * t * (3.0 - 2.0 * t);
    if done < TRAVEL {
        (BITE + CLEAR) * ease((done / TRAVEL * 1.6).min(1.0)) - BITE
    } else if tier > 0 {
        CLEAR - (BITE + CLEAR) * (done - TRAVEL) / (1.0 - TRAVEL)
    } else if done < DROP {
        CLEAR + (LIFT - CLEAR) * (done - TRAVEL) / (DROP - TRAVEL)
    } else {
        LIFT - (LIFT + BITE) * ((done - DROP) / (1.0 - DROP)).powi(2)
    }
}

/// The status lamp: green digging, yellow output full, red no power, blue flooded.
fn lamp(status: QuarryStatus) -> u16 {
    match status {
        QuarryStatus::Digging => tex::LAMP_GREEN,
        QuarryStatus::OutputFull => tex::LAMP_YELLOW,
        QuarryStatus::NoPower => tex::LAMP_RED,
        QuarryStatus::Flooded => tex::LAMP_BLUE,
        QuarryStatus::Paused | QuarryStatus::Done => tex::FRAME,
    }
}

#[cfg(test)]
mod tests;
