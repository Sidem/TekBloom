//! What a launch or a landing looks and sounds like (presentation only, never saved): rockets and drop pods report
//! `SimEvent::Launched`, `PodSent` and `PodLanded` (`factory/process/pods.rs`, `Factory::update`), and this plays the
//! sound, starts a burst of dust and exhaust at the machine and, for a satellite, queues a toast ("in orbit") the HUD
//! pops with `next_launch` (`api/orbit.rs`). A burst is a ring of smoke puffs pushed out from a point that swell, rise
//! and thin over `LIFE` seconds; drawn with the other box instances (`drone_view.rs`).
//!
//! A satellite brought down (`SimEvent::Deorbited`) burns up as a streak falling along its track for `FALL_LIFE` seconds,
//! drawn by the sky pass among the satellites (`streaks`), and queues a toast popped with `next_deorbit`.
//!
//! To add an effect: an arm in `Game::orbit_event` and, for a new sound, a `sound` id (synthesised in `web/src/audio`).

use std::collections::VecDeque;

use crate::factory::smoke;
use crate::item::ItemId;
use crate::math::Vec3;
use crate::satellites::{Satellite, KINDS, SKY_HEIGHT};
use crate::sim::SimEvent;
use crate::{sound, Game, TICK};

/// Seconds a burst lasts, and bursts kept at once (the oldest go first).
const LIFE: f64 = 2.4;
const MAX_BURSTS: usize = 32;
/// Bursts further than this from the eye are not drawn.
const DRAW_RANGE: f64 = 400.0;
/// Burst sizes: a rocket leaving its pad, a pod leaving its tube, a pod landing.
const ROCKET: f32 = 3.0;
const POD_UP: f32 = 0.8;
const POD_DOWN: f32 = 1.4;
/// Heights above a machine's anchor where the burst starts: a launch site's deck, a launcher's tube mouth, a pad's top.
const DECK: f64 = 1.0;
const MOUTH: f64 = 3.0;
const PAD: f64 = 0.4;

/// Seconds a satellite takes to burn up, the ground speed of its fall (blocks a second) and the height it is gone at.
const FALL_LIFE: f64 = 7.0;
const FALL_SPEED: f64 = 70.0;
const FALL_END: f64 = 60.0;
/// Points a streak is drawn as, the seconds between them, and the most streaks drawn at once (the newest): the sky pass
/// draws few points in all (`MAX_SATELLITES` in `web/src/render/sky.ts`).
const TAIL: usize = 5;
const TAIL_STEP: f64 = 0.16;
const MAX_FALLS: usize = 4;
/// A streak's points say how hot they are (0 to 1) above this in the place of a satellite's kind.
const HEAT: f32 = 8.0;

#[cfg(test)]
mod tests;

/// A satellite burning up: the ground point under it and its direction of flight when it began, and when that was.
struct Fall {
    x: f64,
    z: f64,
    along: (f64, f64),
    start: f64,
}

struct Burst {
    at: Vec3,
    start: f64,
    scale: f32,
}

/// The bursts in the air and the launches the HUD has not shown yet.
#[derive(Default)]
pub(crate) struct OrbitFx {
    bursts: Vec<Burst>,
    pub news: VecDeque<ItemId>,
    falls: Vec<Fall>,
    pub down: VecDeque<ItemId>,
}

impl OrbitFx {
    fn burst(&mut self, at: Vec3, time: f64, scale: f32) {
        if self.bursts.len() >= MAX_BURSTS {
            self.bursts.remove(0);
        }
        self.bursts.push(Burst { at, start: time, scale });
    }

    /// The satellites burning up as seen from `eye` at `time` (seconds), in `Satellites::sky_directions`' format with
    /// `HEAT` and more for the kind: the head first, then its tail.
    pub(crate) fn streaks(&self, eye: Vec3, time: f64) -> Vec<f32> {
        let mut out = Vec::new();
        for f in &self.falls {
            for k in 0..TAIL {
                let age = time - f.start - k as f64 * TAIL_STEP;
                if !(0.0..FALL_LIFE).contains(&age) {
                    continue;
                }
                let t = age / FALL_LIFE;
                let far = FALL_SPEED * age;
                let high = SKY_HEIGHT + (FALL_END - SKY_HEIGHT) * t * t;
                let to = Vec3::new(f.x + f.along.0 * far - eye.x, high, f.z + f.along.1 * far - eye.z);
                // It flares up, then breaks apart and dies; the tail is cooler the further back.
                let heat = (t * 5.0).min((1.0 - t) * 2.5).min(1.0) * (1.0 - k as f64 / TAIL as f64);
                let len = to.length();
                out.extend([(to.x / len) as f32, (to.y / len) as f32, (to.z / len) as f32, HEAT + heat as f32]);
            }
        }
        out
    }

    /// Appends one radial-burst smoke emitter (`KIND_BURST`) per live burst and forgets finished ones; `time` in seconds.
    pub(crate) fn write(&mut self, out: &mut smoke::SmokeTrack, eye: Vec3, time: f64) {
        self.bursts.retain(|b| time - b.start < LIFE);
        for b in &self.bursts {
            let age = ((time - b.start) / LIFE).clamp(0.0, 1.0);
            let rel = b.at - eye;
            if rel.length() > DRAW_RANGE {
                continue;
            }
            out.push_burst(rel, b.scale, b.start.fract(), age.max(0.001) as f32);
        }
    }
}

impl Game {
    /// The streak and toast of a satellite brought down.
    pub(crate) fn satellite_down(&mut self, sat: Satellite) {
        let (time, eye) = (self.sim.tick as f64 * TICK, self.body().eye());
        self.orbit_fx.down.push_back(KINDS[sat.kind as usize].item);
        let (x, z) = (eye.x.floor() as i32, eye.z.floor() as i32);
        let ([dx, dz], (vx, vz)) = (sat.offset(x, z, self.sim.tick), sat.velocity());
        let speed = (vx as f64).hypot(vz as f64);
        let falls = &mut self.orbit_fx.falls;
        falls.retain(|f| time - f.start < FALL_LIFE);
        if falls.len() >= MAX_FALLS {
            falls.remove(0);
        }
        falls.push(Fall {
            x: f64::from(x) + dx as f64 / 1000.0,
            z: f64::from(z) + dz as f64 / 1000.0,
            along: (vx as f64 / speed, vz as f64 / speed),
            start: time,
        });
    }

    /// The look, sound and toast of a launch or a landing (from `handle_sim_events`); other events are ignored.
    pub(crate) fn orbit_event(&mut self, event: SimEvent) {
        let time = self.sim.tick as f64 * TICK;
        let (pos, rise, scale, kind) = match event {
            SimEvent::Launched { pos, item } => {
                self.orbit_fx.news.push_back(item);
                (pos, DECK, ROCKET, sound::LAUNCH)
            }
            SimEvent::PodSent { pos } => (pos, MOUTH, POD_UP, sound::POD_UP),
            SimEvent::PodLanded { pos } => (pos, PAD, POD_DOWN, sound::POD_DOWN),
            _ => return,
        };
        let at = self.sim.factory.base_middle(pos) + Vec3::new(0.0, rise, 0.0);
        self.orbit_fx.burst(at, time, scale);
        self.play(kind, 0, at, 1.0);
    }
}
