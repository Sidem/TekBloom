//! Drawing the construction and cargo drones (presentation only; the flight is core state: `drones/`); the personal
//! drones are `companion_view.rs`, where a port's drones wait is `factory/process/hangar_view.rs`. Each drone is the
//! Sculta model of its item (`tools/sculta/items/drones.mjs`), blended between its last two ticks, bobbing a little, its
//! rotors turning, looking where it flies (`Headings`, never saved), with the block or crate it carries slung below.

use std::f64::consts::{FRAC_PI_4, PI, TAU};

use crate::entities::push_item_model;
use crate::factory::pose::{about_y, point, yawed};
use crate::factory::{push_box, push_capsule, sculta};
use crate::item::{self, ItemId, CARGO_DRONE, DRONE};
use crate::math::{anim_sin, Vec3};
use crate::{Game, TICK};

#[cfg(test)]
mod tests;

/// Drones further than this from the eye are not drawn.
const DRAW_RANGE: f64 = 160.0;
/// Drones waiting on a port further than this are not drawn: there can be many ports, with up to eight each.
const PARKED_RANGE: f64 = 64.0;
/// Drop pods further than this from the eye are not drawn (they fall from high up and are seen from afar).
const POD_RANGE: f64 = 400.0;
/// How fast a rotor turns (radians a second; slow enough not to strobe) and a drone can turn.
const SPIN: f64 = 26.0;
const TURN: f64 = 4.0;
/// The block a construction drone holds between its legs: its size and how far below the drone's middle it hangs.
pub(crate) const HELD: f64 = 0.24;
pub(crate) const HELD_AT: Vec3 = Vec3::new(0.0, 0.25, 0.0);

/// The groups drones are numbered in.
#[derive(Clone, Copy, PartialEq, Eq)]
pub(crate) enum Fleet {
    Construction,
    Cargo,
    /// The builders of the town with this index.
    Town(usize),
}

/// Which way each drone in flight looks: eased towards where it goes, kept while it hovers.
#[derive(Default)]
pub(crate) struct Headings {
    /// By fleet (construction, cargo, then the towns) and number: when it was last seen, and its yaw.
    fleets: Vec<Vec<(f64, f64)>>,
}

impl Headings {
    /// The yaw of drone `n` of `fleet`, which moves by `step` a tick, at `time`.
    pub fn face(&mut self, fleet: Fleet, n: usize, step: Vec3, time: f64) -> f32 {
        let group = match fleet {
            Fleet::Construction => 0,
            Fleet::Cargo => 1,
            Fleet::Town(i) => 2 + i,
        };
        if self.fleets.len() <= group {
            self.fleets.resize_with(group + 1, Vec::new);
        }
        let list = &mut self.fleets[group];
        if list.len() <= n {
            // New ones each look their own way until they move.
            list.extend((list.len()..=n).map(|k| (time, k as f64 * 2.4)));
        }
        let (last, yaw) = list[n];
        let most = TURN * (time - last).clamp(0.0, 0.1);
        let turn = if step.x.hypot(step.z) > 0.01 {
            let want = (-step.x).atan2(step.z);
            ((want - yaw + PI).rem_euclid(TAU) - PI).clamp(-most, most)
        } else {
            0.0
        };
        list[n] = (time, (yaw + turn) % TAU);
        list[n].1 as f32
    }
}

impl Game {
    /// Appends every drone near the eye to the box instances; `alpha` is how far into the tick the frame is.
    pub(crate) fn write_drone_instances(&mut self, eye: Vec3, alpha: f64) {
        let time = (self.sim.tick as f64 + alpha) * TICK;
        let out = &mut self.instances;
        for (i, d) in self.sim.drones.list.iter().enumerate() {
            let pos = d.prev + (d.pos - d.prev) * alpha;
            if (pos - eye).length() > DRAW_RANGE {
                continue;
            }
            let at = pos - eye + Vec3::new(0.0, anim_sin(time * 6.0 + i as f64) * 0.04, 0.0);
            let yaw = self.headings.face(Fleet::Construction, i, d.pos - d.prev, time);
            push_drone(out, at, yaw, Some(time));
            if d.load.count > 0 {
                push_slung(out, d.load.item, at - HELD_AT, yaw, HELD);
            }
        }
        for (i, c) in self.sim.cargo.list.iter().enumerate() {
            let pos = c.prev + (c.pos - c.prev) * alpha;
            if (pos - eye).length() > DRAW_RANGE {
                continue;
            }
            let at = pos - eye + Vec3::new(0.0, anim_sin(time * 5.0 + i as f64) * 0.05, 0.0);
            let yaw = self.headings.face(Fleet::Cargo, i, c.pos - c.prev, time);
            push_cargo_drone(out, at, yaw, Some(time), c.load.count > 0);
        }
        let near = |middle: Vec3| (middle - eye).length() <= PARKED_RANGE;
        self.sim.factory.parked_drones(near, |at, yaw, cargo| {
            if cargo {
                push_cargo_drone(out, at - eye, yaw, None, false);
            } else {
                push_drone(out, at - eye, yaw, None);
            }
        });
        self.write_town_instances(eye, alpha);
        self.write_pod_instances(eye, alpha);
        self.write_companions(eye, alpha, time);
    }

    /// The drop pods in their first seconds, rising out of their launchers, and in their last, braking onto their pads: a
    /// capsule on its thrusters (`factory/capsule.rs`). Then the bursts of dust where they left or landed (`orbit_fx.rs`).
    fn write_pod_instances(&mut self, eye: Vec3, alpha: f64) {
        let time = self.sim.tick as f64 + alpha;
        let (factory, out) = (&self.sim.factory, &mut self.instances);
        for (i, at) in factory.falling_pods(time).into_iter().chain(factory.rising_pods(time)).enumerate() {
            let at = at - eye;
            if at.length() > POD_RANGE {
                continue;
            }
            push_capsule(out, at, 1.0, time * TICK, (i as f64 * 0.37).fract());
        }
        self.orbit_fx.write(&mut self.smoke, eye, time * TICK);
    }
}

/// A construction drone, its rotors turning at `flying` seconds, or still.
pub(crate) fn push_drone(out: &mut Vec<f32>, at: Vec3, yaw: f32, flying: Option<f64>) {
    push_flying(out, DRONE, at, yaw, flying, |_| true);
}

/// A cargo drone with the crate slung under it, whose lamp is lit while it carries a load.
fn push_cargo_drone(out: &mut Vec<f32>, at: Vec3, yaw: f32, flying: Option<f64>, loaded: bool) {
    push_flying(out, CARGO_DRONE, at, yaw, flying, |piece| piece != "loaded" || loaded);
}

/// The model of `item`: its body, its rotors on their seats, and what else of it `shown` picks by name.
fn push_flying(
    out: &mut Vec<f32>,
    item: ItemId,
    at: Vec3,
    yaw: f32,
    flying: Option<f64>,
    shown: impl Fn(&str) -> bool,
) {
    let Some(model) = sculta::item(item) else { return };
    let frame = yawed(f64::from(yaw));
    model.body.push(out, at, frame, model.tint);
    for piece in model.pieces.iter().filter(|p| shown(p.name)) {
        if piece.name != "rotor" {
            piece.mesh.push(out, at, frame, model.tint);
            continue;
        }
        for (k, &seat) in piece.seats.iter().enumerate() {
            // Rotors on one diagonal turn the same way, the others against them; no two stand alike.
            let way = if seat[0] * seat[2] > 0.0 { SPIN } else { -SPIN };
            let turn = flying.map_or(0.0, |time| (time * way) % TAU) + k as f64 * FRAC_PI_4;
            piece.mesh.push(out, at + point(frame, seat), about_y(frame, turn), model.tint);
        }
    }
}

/// `item` hanging at `at` under a drone, a full cube `unit` blocks across.
pub(crate) fn push_slung(out: &mut Vec<f32>, item: ItemId, at: Vec3, yaw: f32, unit: f64) {
    if !push_item_model(out, item, at, yaw, unit) {
        let (size, tex) = item::def(item).map_or(([0.6; 3], [crate::block::tex::FRAME; 3]), |d| (d.size, d.tex));
        push_box(out, at, yaw, size.map(|s| s * unit as f32), 0.0, tex, false);
    }
}
