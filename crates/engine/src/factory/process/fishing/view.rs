//! How a Fishing Platform looks (presentation only): a timber lift-net hut on a deck, as the ones on stilts along the
//! French Atlantic coast. The hut is its Sculta body; its pilings (down to the seabed), the boom and the net are drawn
//! each frame, the net hanging from the boom out over the sea and going down and up with the haul's progress.
//!
//! The model's frame: front towards +z, the sea side towards -z, the deck's foot (the water's surface) at y = -1.

use crate::block::{tex, FISHING_PLATFORM};
use crate::factory::sculta;
use crate::fish::haul::HAUL_TICKS;
use crate::math::Vec3;
use crate::TICK;

use super::super::super::power::FULL_SPEED;
use super::super::super::render::push_strand;
use super::super::hybrid::tint;
use super::super::model::{local, part, Look, Part};
use super::super::pose::axes;
use super::super::{Extra, Processor, Status};

pub(super) const PARTS: [Part; 1] = [part([0.0; 3], [0.0; 3], Look::Net)];

/// The boom's tip, where the net's lines run from.
const TIP: [f64; 3] = [0.0, 1.27, -2.08];
/// The net: half its side, how far behind the hut's middle it hangs, its height when up, how deep its belly sags, and
/// the knots along a side.
const HALF: f64 = 0.82;
const OUT_AT: f64 = -2.08;
const UP_AT: f64 = -0.1;
const SAG: f64 = 0.36;
const KNOTS: usize = 5;
/// Its cords' texture: pale twine, which reads against the sea.
const CORD: u16 = tex::WOOL_FLEECE;
/// How far under the surface it fishes at most.
const DOWN: f64 = 4.0;
/// Shares of a haul at which the net is down, starts up, and is up.
const LOWERED: f64 = 0.15;
const RISING: f64 = 0.8;
/// The pilings: where, and how far into the seabed.
const PILE_AT: f64 = 0.8;
const BURIED: f64 = 0.4;

/// Draws a platform's pilings, boom and net; `centre` is the machine's camera-relative centre.
pub(in crate::factory::process) fn draw_net(p: &Processor, out: &mut Vec<f32>, centre: Vec3, yaw: f32, time: f64) {
    let Extra::Net(net) = &p.extra else { return };
    let depth = f64::from(net.depth);
    let mesh = |name| sculta::variant(FISHING_PLATFORM, name, p.tier);
    let (frame, lit) = (axes(p.dir), tint(p, true));
    if let Some(boom) = mesh("boom") {
        boom.push(out, centre, frame, lit);
    }
    if let Some(pile) = mesh("pile").filter(|_| net.depth > 0) {
        let pile = pile.scaled([1.0, (depth + BURIED) as f32, 1.0]);
        for (x, z) in [(-PILE_AT, -PILE_AT), (PILE_AT, -PILE_AT), (-PILE_AT, PILE_AT), (PILE_AT, PILE_AT)] {
            pile.push(out, local(centre, yaw, [x, -1.0, z]), frame, lit);
        }
    }
    let share = if net.hauling { share(p, time) } else { 1.0 };
    let deepest = UP_AT + 1.0 + (depth - SAG - 0.1).clamp(0.0, DOWN);
    let y = UP_AT - deepest * lowered(share);
    let knot = |i: usize, k: usize| {
        let [u, v] = [i, k].map(|n| 2.0 * n as f64 / (KNOTS - 1) as f64 - 1.0);
        let belly = SAG * (1.0 - u * u) * (1.0 - v * v);
        local(centre, yaw, [u * HALF, y - belly, OUT_AT + v * HALF])
    };
    let last = KNOTS - 1;
    for i in 0..KNOTS {
        let edge = if i == 0 || i == last { 0.07 } else { 0.035 };
        let layer = if i == 0 || i == last { tex::PLANKS } else { CORD };
        for k in 0..last {
            push_strand(out, knot(i, k), knot(i, k + 1), edge, layer);
            push_strand(out, knot(k, i), knot(k + 1, i), edge, layer);
        }
    }
    let tip = local(centre, yaw, TIP);
    for (i, k) in [(0, 0), (0, last), (last, 0), (last, last)] {
        push_strand(out, tip, knot(i, k), 0.035, CORD);
    }
    // The catch, on the way up.
    if let Some(catch) = mesh("catch").filter(|_| net.hauling && share > RISING) {
        catch.push(out, local(centre, yaw, [0.0, y - SAG, OUT_AT]), frame, lit);
    }
}

/// How far down the net is at `share` of a haul: 0 up, 1 down, eased at both ends.
fn lowered(share: f64) -> f64 {
    let s = if share < RISING { share / LOWERED } else { (1.0 - share) / (1.0 - RISING) }.clamp(0.0, 1.0);
    s * s * (3.0 - 2.0 * s)
}

/// How far through its haul `p` is at render time, blended into the tick.
fn share(p: &Processor, time: f64) -> f64 {
    let ahead = if p.status == Status::Working { (time / TICK).fract() * f64::from(p.speed) } else { 0.0 };
    ((f64::from(p.progress) + ahead) / (HAUL_TICKS as f64 * f64::from(FULL_SPEED))).min(1.0)
}
