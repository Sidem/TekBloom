//! A forester's crane and harvester head, posed from a [`Pose`] (presentation only) with the Sculta meshes of
//! `tools/sculta/forester-components.mjs`: Mk1 a timber derrick worked by ropes, Mk2 a steel knuckle boom on rams, Mk3 an
//! ivory arm. The boom rises from the turret at an angle that flattens as the head reaches further; the stick hangs from
//! its knuckle down to the rotator over the head, sliding through its saddle when the head is near and telescoping in
//! two stages when it is far. The head's claws, rollers and saw close on what it grips; the wood itself is drawn here
//! from its species' textures.
//!
//! Invariant: every piece keeps its authored size; only the ropes of Mk1's tackles are drawn to length. A tier's crane
//! is longer in proportion to its patch, so a changed `SIZES` needs new lengths in the recipe and `RIGS` (tested).

use crate::block::{tex, FORESTER};
use crate::math::Vec3;

use super::super::super::render::{push_framed, push_strand, Framed};
use super::super::super::sculta;
use super::view::{leaf_texture, log_textures, up, Load, Pose};
use super::SIZES;

/// How far the stick runs on past its saddle at least.
const TAIL: f64 = 0.4;
/// The saddle's lever pin from the knuckle: outward, and back along the stick.
const LEVER: [f64; 2] = [0.20, 0.40];
/// The second ram's foot on the boom's upper side, back from the knuckle and up from the boom's middle.
const RAM_FOOT: [f64; 2] = [1.4, 0.20];
/// The two claws' hinges and the saw's pivot in the head's frame (`Frame`).
const HINGE: [f64; 2] = [0.34, -0.50];
const SAW: [f64; 3] = [0.40, -0.50, -0.42];
/// How far a claw opens, in radians.
const OPEN: f64 = 0.65;
/// A felled stem's thickness, and a bucked log's.
const STEM: f32 = 0.62;
const LOG: f32 = 0.5;

/// A tier's crane, matching its recipe.
pub(super) struct Rig {
    /// The boom's length, the stick's (tail and all) and a telescoping stage's.
    pub boom: f64,
    pub stick: f64,
    pub stage: f64,
    /// The first ram or rope: its foot from the pivot (outward, up), and its pin on the boom (along it, up from its
    /// middle).
    pub foot: [f64; 2],
    pub pin: [f64; 2],
    /// Between its tackles run ropes instead of a ram's rod.
    pub ropes: bool,
    /// The saw's angle parked and through the cut, from straight across towards the trunk, and the length of its strokes.
    pub saw: [f64; 2],
    pub stroke: f64,
}

pub(super) const RIGS: [Rig; 3] = [
    Rig {
        boom: 4.025,
        stick: 3.78,
        stage: 2.80,
        foot: [-0.115, 0.95],
        pin: [3.74, 0.09],
        ropes: true,
        saw: [-0.15, 1.65],
        stroke: 0.10,
    },
    Rig {
        boom: 5.237,
        stick: 4.91,
        stage: 3.70,
        foot: [0.12, -0.05],
        pin: [1.31, -0.18],
        ropes: false,
        saw: [0.0, 1.65],
        stroke: 0.0,
    },
    Rig {
        boom: 6.475,
        stick: 6.07,
        stage: 4.60,
        foot: [0.12, -0.05],
        pin: [1.62, -0.20],
        ropes: false,
        saw: [-0.60, 1.05],
        stroke: 0.0,
    },
];

/// The farthest a tier's patch asks the head to reach.
fn reach(tier: u8) -> f64 {
    let (rows, half) = SIZES[usize::from(tier).min(SIZES.len() - 1)];
    f64::from(rows).hypot(f64::from(half))
}

/// Pushes the crane's meshes at a tier.
struct Pieces<'a> {
    out: &'a mut Vec<f32>,
    tier: u8,
    tint: u16,
}

impl Pieces<'_> {
    /// The attachment `name` with its origin at `at` and its own x, y and z along `axes`.
    fn put(&mut self, name: &str, at: Vec3, axes: [Vec3; 3]) {
        if let Some(m) = sculta::variant(FORESTER, name, self.tier) {
            m.push(self.out, at, axes, self.tint);
        }
    }

    /// A member lying along `along`, in the plane the crane leans in (`side` across it).
    fn member(&mut self, name: &str, at: Vec3, along: Vec3, side: Vec3) {
        self.put(name, at, [side, along, cross(side, along)]);
    }

    /// A ram, or a pair of tackles with ropes between them, from the pin `a` to the pin `b`.
    fn ram(&mut self, a: Vec3, b: Vec3, side: Vec3, ropes: bool) {
        let u = unit(b - a);
        self.member("barrel", a, u, side);
        self.member("rod", b, u * -1.0, side);
        for s in [-0.05, 0.05].into_iter().filter(|_| ropes) {
            let across = cross(side, u) * s;
            push_strand(self.out, a + u * 0.17 + across, b - u * 0.17 + across, 0.028, tex::WOOL_FLEECE);
        }
    }
}

/// Draws a `tier`'s crane from `pivot` to the head of `pose`; `tint` colours its Mk accents.
pub(super) fn draw(out: &mut Vec<f32>, pivot: Vec3, pose: &Pose, tier: u8, tint: u16) {
    let rig = &RIGS[usize::from(tier).min(RIGS.len() - 1)];
    let frame = Frame::of(pose);
    let a = arm(pivot, frame.at(0.0, 0.55, -0.68) + up(0.5), pose.toward, rig, reach(tier));
    let mut p = Pieces { out, tier, tint };
    p.member("turret", pivot, up(1.0), a.side);
    p.member("boom", pivot, a.along, a.side);
    for [from, to] in a.rams(pivot, rig) {
        p.ram(from, to, a.side, rig.ropes);
    }
    p.member("saddle", a.knuckle, a.down, a.side);
    p.member("stick", a.tail(rig), a.down, a.side);
    let fixed = rig.stick - TAIL;
    if a.span > fixed {
        let mid = fixed + (a.span - fixed) * 0.5;
        p.member("inner", a.knuckle + a.down * (mid - rig.stage), a.down, a.side);
        p.member("outer", a.knuckle + a.down * (a.span - rig.stage), a.down, a.side);
    }
    p.member("rotator", a.wrist, unit(frame.at(0.0, 0.45, -0.7) - a.wrist), frame.x);
    head(&mut p, &frame, pose, rig);
}

/// The crane's line from the pivot over the knuckle to the wrist.
pub(super) struct Arm {
    pub wrist: Vec3,
    pub knuckle: Vec3,
    /// Unit vectors: up the boom, down the stick, and level across the plane both lie in.
    pub along: Vec3,
    pub down: Vec3,
    pub side: Vec3,
    /// From the knuckle to the wrist.
    pub span: f64,
}

pub(super) fn arm(pivot: Vec3, wrist: Vec3, toward: Vec3, rig: &Rig, reach: f64) -> Arm {
    let flat = Vec3::new(wrist.x - pivot.x, 0.0, wrist.z - pivot.z);
    let out = if flat.length() > 0.05 { unit(flat) } else { toward };
    let lift = 1.2 - 0.85 * (flat.length() / reach).clamp(0.0, 1.0);
    let along = out * lift.cos() + up(lift.sin());
    let knuckle = pivot + along * rig.boom;
    let span = (wrist - knuckle).length().max(0.1);
    Arm { wrist, knuckle, along, down: (wrist - knuckle) * (1.0 / span), side: cross(up(1.0), out), span }
}

impl Arm {
    /// The stick's upper end: it slides back through the saddle when the wrist is nearer than it is long.
    pub fn tail(&self, rig: &Rig) -> Vec3 {
        self.knuckle - self.down * (rig.stick - self.span.min(rig.stick - TAIL))
    }

    /// The pins of the two rams (or ropes): turret to boom, boom to the saddle's lever.
    pub fn rams(&self, pivot: Vec3, rig: &Rig) -> [[Vec3; 2]; 2] {
        let out = cross(self.side, up(1.0));
        // The boom's upper side, and the stick's outer side.
        let (top, outer) = (cross(self.along, self.side), cross(self.down, self.side));
        [
            [pivot + out * rig.foot[0] + up(rig.foot[1]), pivot + self.along * rig.pin[0] + top * rig.pin[1]],
            [
                self.knuckle - self.along * RAM_FOOT[0] + top * RAM_FOOT[1],
                self.knuckle - self.down * LEVER[1] + outer * LEVER[0],
            ],
        ]
    }
}

/// The head's own frame: `x` across, `y` along what it grips, `z` from its body towards it.
struct Frame {
    origin: Vec3,
    x: Vec3,
    y: Vec3,
    z: Vec3,
}

impl Frame {
    fn of(pose: &Pose) -> Frame {
        let a = pose.tilt * std::f64::consts::FRAC_PI_2;
        let y = up(a.cos()) + pose.toward * a.sin();
        let z = pose.toward * a.cos() - up(a.sin());
        Frame { origin: pose.head, x: cross(y, z), y, z }
    }

    fn at(&self, x: f64, y: f64, z: f64) -> Vec3 {
        self.origin + self.x * x + self.y * y + self.z * z
    }
}

/// The felling head, its claws and saw, and what it holds.
fn head(p: &mut Pieces, f: &Frame, pose: &Pose, rig: &Rig) {
    p.put("head", f.origin, [f.x, f.y, f.z]);
    // The claws: one mesh, turned half round the way it grips for the left side; both swing out to open.
    let (s, c) = (OPEN * (1.0 - pose.arms)).sin_cos();
    for side in [1.0, -1.0] {
        let x = f.x * side;
        p.put("claw", f.at(HINGE[0] * side, 0.0, HINGE[1]), [x * c - f.z * s, f.y * side, f.z * c + x * s]);
    }
    // The saw swings from behind the cut forward through it, a frame saw stroking as it goes.
    let (s, c) = (rig.saw[0] + (rig.saw[1] - rig.saw[0]) * pose.saw).sin_cos();
    let bar = f.z * s - f.x * c;
    let stroke = rig.stroke * (pose.saw * 40.0).sin();
    p.put("saw", f.at(SAW[0], SAW[1], SAW[2]) + bar * stroke, [bar, f.y, cross(bar, f.y)]);
    holds(p.out, f, pose);
}

/// What the head holds: a stem, a bundle of logs or a sapling.
fn holds(out: &mut Vec<f32>, f: &Frame, pose: &Pose) {
    let logs = log_textures(pose.log);
    let round = Framed { taper: Some(1.0), slide: None };
    match pose.load {
        Load::Empty => {}
        Load::Stem { logs: stem_len, fed } if stem_len > 0.0 => {
            // The stem slides through whole, its bark moving with it: texels at world scale, slid so they stay put
            // on the wood when a cut takes a log off its butt.
            let top = stem_len - 0.35 - fed;
            let look = Framed { taper: Some(1.0), slide: Some(-(stem_len * 0.5).fract() as f32) };
            let c = f.at(0.0, top - stem_len * 0.5, 0.0);
            push_framed(out, c, [f.x, f.y, f.z], [STEM, stem_len as f32, STEM], logs, look);
            if stem_len - fed >= 0.5 {
                if let Some(leaf) = leaf_texture(pose.log) {
                    crown(out, f, top + 0.3, 1.0, leaf);
                }
            }
        }
        Load::Stem { .. } => {}
        Load::Bundle(n) => {
            for k in 0..n.min(6) {
                let (row, layer) = (f64::from(k % 3) - 1.0, f64::from(k / 3));
                let c = f.at(row * f64::from(LOG) * 1.05, 0.15, 0.1 + layer * f64::from(LOG));
                push_framed(out, c, [f.x, f.y, f.z], [LOG, 1.0, LOG], logs, round);
            }
        }
        Load::Sapling => {
            push_framed(out, f.at(0.0, -0.1, 0.0), [f.x, f.y, f.z], [0.08, 0.5, 0.08], [logs[1]; 3], round);
            crown(out, f, 0.17, 0.2, leaf_texture(pose.log).unwrap_or(tex::LEAVES));
        }
    }
}

/// A leafy crown round the head's y axis, `scale` times a felled tree's, centred `y` along it: an ellipsoid of three
/// round bodies (a bowl widening up, a band, a dome), as round as the canopies in the world (`mesher/foliage.rs`).
fn crown(out: &mut Vec<f32>, f: &Frame, y: f64, scale: f32, leaf: u16) {
    // Rings of an ellipsoid 1.9 across and 1.6 high at 0.3 and 0.8 of its half-height: 1.81 and 1.14 across.
    let (w, wide, half) = (1.14 * scale, 1.81 * scale, f64::from(0.8 * scale));
    let leaves = [leaf; 3];
    let round = |taper| Framed { taper: Some(taper), slide: None };
    // The bowl, drawn upside down so it narrows towards its far end (a round body's taper is never over 1).
    let (flip, h) = ([f.x * -1.0, f.y * -1.0, f.z], (half * 0.5) as f32);
    push_framed(out, f.at(0.0, y - half * 0.55, 0.0), flip, [wide, h, wide], leaves, round(w / wide));
    push_framed(out, f.at(0.0, y, 0.0), [f.x, f.y, f.z], [wide, (half * 0.6) as f32, wide], leaves, round(1.0));
    push_framed(out, f.at(0.0, y + half * 0.55, 0.0), [f.x, f.y, f.z], [wide, h, wide], leaves, round(w / wide));
}

/// `a` × `b`.
fn cross(a: Vec3, b: Vec3) -> Vec3 {
    Vec3::new(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x)
}

fn unit(v: Vec3) -> Vec3 {
    v * (1.0 / v.length().max(1e-9))
}

#[cfg(test)]
mod tests;
