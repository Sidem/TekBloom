//! How the Site Grader looks (presentation only), from the meshes of `tools/sculta/families/site_grader.mjs`: a crawler
//! (its placed body) under a slewing house with cab, engine room, gantry and counterweight, a boom that telescopes in
//! three stages out to the wheel wherever it digs, and the bucket wheel in its yoke. Survey posts with a line between
//! them stand round the site.
//!
//! Meshes keep their authored size except the boom's: whole truss bays are stretched a little to fit, and the two inner
//! stages are drawn to length. Drawn here because it changes with the work: the earth in the open hopper, the spoil or
//! paving on the boom's belt and at the wheel, rams, cables and the line. [`draw_folded`] is the pose of the item's icon.
//!
//! The constants match the recipe's measures.

use std::f64::consts::PI;

use crate::block::{tex, AIR, SITE_GRADER};
use crate::math::{IVec3, Vec3};
use crate::TICK;

use super::super::super::power::FULL_SPEED;
use super::super::super::render::{push_box, push_framed, push_strand, Framed};
use super::super::super::sculta::{variant, Mesh};
use super::super::super::{ticks, DIRS};
use super::super::hybrid::tint;
use super::super::model::{part, Look, Part};
use super::super::pose::{about_x, axes, point, smooth};
use super::super::{Extra, Processor, Status};
use super::{Grader, ACT_FELL, ACT_FILL, ACT_IDLE, ACT_PAVE, FELL_SECONDS, FILL_CAP, WORK_SECONDS};

/// Where the house turns, in the machine's frame. In the house's own frame (x right, y up, the boom towards -z) stand
/// the boom's trunnion and the gantry's top.
const PIVOT: [f32; 3] = [0.0, -0.04, -0.02];
const TRUNNION: [f64; 3] = [0.0, 0.88, -0.68];
const APEX: [f64; 3] = [0.0, 3.60, 0.35];
/// The hopper's inside: its middle, its floor, its width and depth, and how high it fills.
const HOPPER: [f64; 3] = [0.46, 0.49, 0.78];
const HOPPER_WIDE: [f32; 2] = [0.67, 0.75];
const HOPPER_HIGH: f32 = 0.42;
/// A truss bay's length, and the yoke's from its root to the wheel's hub.
const BAY: f64 = 1.5;
const YOKE: f64 = 1.70;
/// Shares of the boom's length where its first stage ends, the second starts and ends, and the third starts.
const STAGES: [f64; 4] = [0.44, 0.38, 0.76, 0.70];
/// The belt's height over the boom's middle line.
const BELT: f64 = 0.265;
/// The wheel's radius to its rim, and radians a second while it digs.
const WHEEL: f64 = 1.16;
const SPIN: f64 = 4.2;
/// Where the wheel hangs while there is no work, ahead of the pivot and up.
const IDLE: [f64; 2] = [7.5, 1.4];

/// The body is the crawler; everything over it turns or moves.
pub(super) const PARTS: [Part; 1] = [part(PIVOT, [0.1; 3], Look::Grader)];

/// The superstructure in one pose, at camera-relative places.
struct Rig {
    pivot: Vec3,
    /// The house's axes.
    house: [Vec3; 3],
    hub: Vec3,
    spin: f64,
    lit: u16,
}

pub(in crate::factory::process) fn draw_grader(p: &Processor, out: &mut Vec<f32>, rel: Vec3, pivot: Vec3, time: f64) {
    let Extra::Grader(g) = &p.extra else { return };
    let working = p.status == Status::Working && g.active != ACT_IDLE;
    let lit = tint(p, true);
    draw_site(out, p, g, rel, lit);

    let ahead = DIRS[p.dir as usize % 4].as_vec3();
    let target = if g.active != ACT_IDLE && g.cur != IVec3::ZERO {
        // From the last cell to this one in the first part of a block's work, over what lies between when it is far.
        let moved = (step_share(p, g, time) * 2.2).clamp(0.0, 1.0);
        let (a, b) = (rel + (g.prev - p.pos).as_vec3(), rel + (g.cur - p.pos).as_vec3());
        let over = if (b - a).length() > 1.5 { (moved * PI).sin() * 0.65 } else { 0.0 };
        a + (b - a) * smooth(moved) + up(over)
    } else {
        pivot + ahead * IDLE[0] + up(IDLE[1])
    };
    let flat = Vec3::new(target.x - pivot.x, 0.0, target.z - pivot.z);
    let fwd = if flat.length() > 0.25 { unit(flat) } else { ahead };
    let rig = Rig {
        pivot,
        house: [cross(fwd, up(1.0)), up(1.0), fwd * -1.0],
        hub: target - fwd * (WHEEL * 0.72) + up(WHEEL * 0.62),
        spin: if working { time * SPIN } else { 0.35 },
        lit,
    };
    // What the machine carries now: the floor it lays, or earth.
    let load = if g.active == ACT_PAVE { paving(p, g) } else { tex::DIRT };
    draw_rig(out, &rig);
    draw_hopper(out, &rig, g);
    if working {
        draw_load(out, &rig, load, matches!(g.active, ACT_PAVE | ACT_FILL), time);
        draw_chips(out, &rig, load, time);
    }
}

/// The house, boom and wheel over a crawler at `centre` (its footprint's centre) facing `dir`, the boom drawn in: how
/// the item looks.
pub(crate) fn draw_folded(out: &mut Vec<f32>, centre: Vec3, dir: u8) {
    let house = axes(dir);
    let pivot = centre + point(house, PIVOT.map(f64::from));
    draw_rig(out, &Rig { pivot, house, hub: pivot + point(house, [0.0, 1.1, -4.0]), spin: 0.35, lit: 0 });
}

/// Smooth progress `0..=1` through the current block cycle.
fn step_share(p: &Processor, g: &Grader, time: f64) -> f64 {
    let sec = if g.active == ACT_FELL { FELL_SECONDS } else { WORK_SECONDS };
    let goal = f64::from(ticks(sec) * FULL_SPEED);
    let rate = f64::from(p.stats().speed) * f64::from(p.speed) / 1e3 * f64::from(p.boost) / 1e3;
    let ahead = if p.status == Status::Working { (time / TICK).fract() * rate } else { 0.0 };
    ((f64::from(p.progress) + ahead) / goal.max(1.0)).clamp(0.0, 1.0)
}

/// The top texture of the floor block being laid.
fn paving(p: &Processor, g: &Grader) -> u16 {
    let depth = (p.pos.y - 1 - g.cur.y).clamp(0, i32::from(u8::MAX)) as u8;
    let laid = g.floors.block_at_depth(depth);
    let laid = if laid == AIR { g.floors.top_block() } else { laid };
    if laid == AIR {
        tex::CONCRETE
    } else {
        crate::block::def(laid).faces[0]
    }
}

/// The boom's line: its foot, its direction, its frame (x across, y along, z up from it) and its length to the yoke.
struct Boom {
    root: Vec3,
    along: Vec3,
    frame: [Vec3; 3],
    long: f64,
}

impl Rig {
    fn at(&self, at: [f64; 3]) -> Vec3 {
        self.pivot + point(self.house, at)
    }

    fn boom(&self) -> Boom {
        let root = self.at(TRUNNION);
        let along = unit(self.hub - root);
        let side = unit(cross(along, up(1.0)));
        let long = ((self.hub - root).length() - YOKE).max(0.4);
        Boom { root, along, frame: [side, along, cross(side, along)], long }
    }
}

fn mesh(name: &str) -> Option<Mesh> {
    variant(SITE_GRADER, name, 0)
}

fn draw_rig(out: &mut Vec<f32>, rig: &Rig) {
    let boom = rig.boom();
    let mut put = |name: &str, at: Vec3, frame: [Vec3; 3], long: f64| {
        if let Some(m) = mesh(name) {
            m.scaled([1.0, long as f32, 1.0]).push(out, at, frame, rig.lit);
        }
    };
    put("house", rig.pivot, rig.house, 1.0);
    put("yoke", rig.hub, boom.frame, 1.0);
    put("wheel", rig.hub, about_x(rig.house, rig.spin), 1.0);
    let [end, mid, mid_end, last] = STAGES.map(|s| s * boom.long);
    let bays = (end / BAY).round().max(1.0);
    for k in 0..bays as u32 {
        put("truss", boom.root + boom.along * (f64::from(k) * end / bays), boom.frame, end / bays / BAY);
    }
    put("mast", boom.root + boom.along * mid, boom.frame, mid_end - mid);
    put("stick", boom.root + boom.along * last, boom.frame, boom.long - last);

    let (side, high) = (boom.frame[0], boom.frame[2]);
    let belt = (boom.root + high * BELT, boom.root + boom.along * boom.long + high * BELT);
    beam(out, belt.0, belt.1, [0.30, 0.04], [tex::BELT_TOP, tex::MAT_RUBBER, tex::MAT_RUBBER], false);
    // The two rams that lift the first stage, and the hoist cables to the second.
    let lifted = boom.root + boom.along * (end * 0.58) - high * 0.22;
    let held = boom.root + boom.along * (mid_end * 0.96) + high * 0.20;
    for s in [-1.0, 1.0] {
        let (foot, head) = (rig.at([s * 0.50, 0.30, -0.92]), lifted + side * (s * 0.27));
        let sleeve = foot + (head - foot) * 0.58;
        beam(out, foot, sleeve, [0.14, 0.14], [tex::MAT_GUNMETAL; 3], true);
        beam(out, sleeve, head, [0.08, 0.08], [tex::STEEL; 3], true);
        push_strand(out, rig.at([s * 0.30, APEX[1], APEX[2]]), held + side * (s * 0.19), 0.04, tex::SOOT);
    }
}

/// The earth in the hopper behind the cab, as high as it is full, with the block on top.
fn draw_hopper(out: &mut Vec<f32>, rig: &Rig, g: &Grader) {
    let fill = g.hopper_total();
    if fill == 0 {
        return;
    }
    let share = (f64::from(fill) / f64::from(FILL_CAP)).clamp(0.08, 1.0) as f32;
    let (high, layer) = (HOPPER_HIGH * share, crate::block::def(g.hopper_top_block()).faces[0]);
    let at = rig.at([HOPPER[0], HOPPER[1] + f64::from(high) / 2.0, HOPPER[2]]);
    push_framed(out, at, rig.house, [HOPPER_WIDE[0], high, HOPPER_WIDE[1]], [layer; 3], PLAIN);
}

/// Lumps riding the boom's belt: home from the wheel, or `outward` while it fills and paves.
fn draw_load(out: &mut Vec<f32>, rig: &Rig, layer: u16, outward: bool, time: f64) {
    const LUMPS: usize = 5;
    let boom = rig.boom();
    for k in 0..LUMPS {
        let share = (time * 0.45 + k as f64 / LUMPS as f64).fract();
        let along = if outward { share } else { 1.0 - share };
        let at = boom.root + boom.along * (along * boom.long) + boom.frame[2] * (BELT + 0.09);
        let size = [0.20, 0.14, 0.17].map(|s: f32| s * (1.0 - 0.2 * (k % 2) as f32));
        push_framed(out, at, about_x(boom.frame, PI / 2.0), size, [layer; 3], PLAIN);
    }
}

/// Crumbs thrown up where the wheel bites.
fn draw_chips(out: &mut Vec<f32>, rig: &Rig, layer: u16, time: f64) {
    let [right, _, back] = rig.house;
    let bite = rig.hub - back * (WHEEL * 0.45) - up(WHEEL * 0.95);
    for k in 0..4 {
        let t = (time * 3.4 + f64::from(k) * 0.25).fract();
        let at = bite + right * ((f64::from(k) - 1.5) * 0.30 * t) + back * (t * 0.7) + up(t * 0.9 - t * t * 1.4);
        let size = 0.15 * (1.0 - 0.5 * t as f32);
        push_box(out, at, (time * 6.0) as f32 + k as f32, [size; 3], 0.0, [layer; 3], false);
    }
}

/// Survey posts on the site's four corners and the line between them.
fn draw_site(out: &mut Vec<f32>, p: &Processor, g: &Grader, rel: Vec3, lit: u16) {
    const LINE: f64 = 0.74;
    let ahead = DIRS[p.dir as usize % 4].as_vec3();
    let right = DIRS[(p.dir as usize + 1) % 4].as_vec3();
    let ground = rel + right - up(0.5);
    let (near, far) = (2.5, 2.5 + f64::from(g.depth));
    let (first, last) = g.across_bounds();
    let (left, end) = (f64::from(first) - 0.5, f64::from(last) + 0.5);
    let corners = [(near, left), (far, left), (far, end), (near, end)].map(|(a, s)| ground + ahead * a + right * s);
    for (i, &c) in corners.iter().enumerate() {
        if let Some(m) = mesh("pylon") {
            m.push(out, c, axes(p.dir), lit);
        }
        push_strand(out, c + up(LINE), corners[(i + 1) % 4] + up(LINE), 0.03, tex::MAT_EMBER);
    }
}

const PLAIN: Framed = Framed { taper: None, slide: None };

/// A bar from `a` to `b`, `thick` across and high.
fn beam(out: &mut Vec<f32>, a: Vec3, b: Vec3, thick: [f32; 2], layers: [u16; 3], round: bool) {
    let y = unit(b - a);
    let side = if y.y.abs() > 0.99 { Vec3::new(1.0, 0.0, 0.0) } else { unit(cross(y, up(1.0))) };
    let look = Framed { taper: round.then_some(1.0), slide: None };
    push_framed(
        out,
        (a + b) * 0.5,
        [side, y, cross(side, y)],
        [thick[0], (b - a).length() as f32, thick[1]],
        layers,
        look,
    );
}

fn cross(a: Vec3, b: Vec3) -> Vec3 {
    Vec3::new(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x)
}

fn unit(v: Vec3) -> Vec3 {
    v * (1.0 / v.length().max(1e-9))
}

fn up(h: f64) -> Vec3 {
    Vec3::new(0.0, h, 0.0)
}
