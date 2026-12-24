//! The recycler eating (`Look::Recycler`, `tools/sculta/families/recycler.mjs`): two toothed rolls in the hopper pull what
//! it is destroying under, the flywheel turns with them, coins slide out of its mouth, and the light beside its mouth is the status
//! lamp. The rolls keep their place when it stops (`Processor::eased`; it has no product display) and turn with the
//! power it gets. Items, coins and rolls are drawn near the camera only, the light and the wheel at any range.
//! Presentation only. The constants match the recipe's measures.

use std::f64::consts::TAU;

use crate::block::RECYCLER;
use crate::factory::sculta::variant;
use crate::item::COIN;
use crate::math::Vec3;

use super::super::display::{draw_item, NEAR};
use super::super::hybrid::tint;
use super::super::pose::{about_x, axes, point};
use super::super::{Processor, Status};

/// The rolls' axes: the front one's place, the back one's depth.
const ROLL: [f64; 3] = [0.0, 0.43, 0.11];
const BACK_ROLL: f64 = -0.27;
const WHEEL: [f64; 3] = [0.82, 0.06, -0.08];
/// Radians a second at full power, and the wheel's share of it. The rolls' teeth repeat only with a whole turn.
const SPEED: f64 = 2.6;
const GEAR: f64 = 2.0;
/// An item sinks from over the rim to between the rolls in this many seconds, `MEALS` at a time.
const SINK: f64 = 1.3;
const MEALS: usize = 2;
const RIM: f64 = 0.92;
const SWALLOWED: f64 = 0.44;
const MEAL: f32 = 0.34;
/// A coin's slide from the mouth to the tray, in seconds, and how many are on it.
const SLIDE: f64 = 0.8;
const COINS: usize = 3;
const MOUTH: [f64; 2] = [0.0, 0.60];
const TRAY: [f64; 2] = [-0.15, 0.80];
const COIN_SIZE: f32 = 0.17;

pub(in crate::factory::process) fn draw_recycler(p: &Processor, out: &mut Vec<f32>, centre: Vec3, yaw: f32, time: f64) {
    let frame = axes(p.dir);
    let lit = tint(p, true);
    let working = p.status == Status::Working;
    let rate = if working { SPEED * f64::from(p.speed) / 1000.0 } else { 0.0 };
    let turn = p.eased(time, |turn, dt| (turn + rate * dt) % TAU);
    if let Some(m) = variant(RECYCLER, "glow", 0) {
        m.push(out, centre, frame, lit);
    }
    if let Some(m) = variant(RECYCLER, "wheel", 0) {
        m.push(out, centre + point(frame, WHEEL), about_x(frame, turn * GEAR), lit);
    }
    if centre.length() > NEAR {
        return;
    }
    if let Some(m) = variant(RECYCLER, "roll", 0) {
        // Their tops move towards each other, half a tooth apart.
        m.push(out, centre + point(frame, ROLL), about_x(frame, -turn), lit);
        m.push(out, centre + point(frame, [ROLL[0], ROLL[1], BACK_ROLL]), about_x(frame, turn + TAU / 14.0), lit);
    }
    if !working {
        return;
    }
    if let Some(food) = p.input.slots.iter().find(|s| !s.is_empty()).map(|s| s.item) {
        for k in 0..MEALS {
            let sunk = (time / SINK + k as f64 / MEALS as f64).fract();
            let side = if k == 0 { -0.24 } else { 0.22 };
            let at = [side, RIM + (SWALLOWED - RIM) * sunk, (ROLL[2] + BACK_ROLL) / 2.0];
            let size = MEAL * (1.0 - 0.35 * sunk as f32);
            draw_item(out, food, centre + point(frame, at), yaw + (k as f32 + sunk as f32) * 1.7, [size, size], false);
        }
    }
    for k in 0..COINS {
        let slid = (time / SLIDE + k as f64 / COINS as f64).fract();
        let along = |ends: fn(usize) -> f64| ends(0) + (ends(1) - ends(0)) * slid;
        let at = [(k as f64 - 1.0) * 0.15, along(|e| [MOUTH, TRAY][e][0]), along(|e| [MOUTH, TRAY][e][1])];
        draw_item(out, COIN, centre + point(frame, at), yaw + k as f32, [COIN_SIZE, COIN_SIZE], false);
    }
}

#[cfg(test)]
mod tests;
