//! Cheers: what the world does when the player solved something (a room of the tutorial; any puzzle to come). Bursts of
//! paper confetti go up at the places that matter, flutter down and lie there for a moment. The sound and the banner are
//! the host's (`web/src/ui/success.ts`), which asks [`Game::take_cheer`] once a frame.
//!
//! Invariants: presentation only, never core state, never saved. A piece's whole flight is a formula of its number and the
//! burst's age, so nothing is kept per piece. A cheer waits while a screen covers the world. To cheer for something new: `Game::cheer` with the places from the event's
//! arm in `events.rs`, and [`WON`] or [`WON_ALL`] for how big a thing it was.

use wasm_bindgen::prelude::*;

use crate::block::tex;
use crate::factory::{mark_beacon_tinted, push_box, INSTANCE_FLOATS};
use crate::math::{hash2, unit, IVec3, Vec3};
use crate::Game;

/// One thing solved, and the last of its set: what the host is told.
pub(crate) const WON: u8 = 1;
pub(crate) const WON_ALL: u8 = 2;
/// Pieces in a burst, and how long one lasts in seconds; the last part of that they shrink away.
const PIECES: i32 = 70;
const LIFE: f64 = 4.5;
const FADE: f64 = 0.8;
/// Up they go at this speed (blocks a second), more or less, and this far to the sides; the air slows them (a second), and
/// then they sink this fast.
const RISE: f64 = 13.0;
const SPREAD: f64 = 5.0;
const DRAG: f64 = 2.2;
const SINK: f64 = 1.5;
/// A piece of paper.
const PAPER: [f32; 3] = [0.13, 0.02, 0.2];
const COLOURS: [u32; 6] = [0xFF8A2B, 0xFFD166, 0x4CC9F0, 0x80ED99, 0xF25F5C, 0xF7F7F2];
/// Seconds between the waves of a big one.
const WAVE: f64 = 0.7;
/// How far before the player a burst goes up, in blocks.
const AHEAD: f64 = 6.0;
/// Bursts in the air at once.
const MOST: usize = 16;

struct Burst {
    foot: Vec3,
    /// Negative while it waits for its turn.
    age: f64,
    seed: u32,
}

#[derive(Default)]
pub(crate) struct Cheers {
    list: Vec<Burst>,
    /// What the host has yet to be told.
    news: u8,
    count: u32,
}

#[wasm_bindgen]
impl Game {
    /// What was solved since the last call: 0 nothing, 1 one thing, 2 the last of its set.
    pub fn take_cheer(&mut self) -> u8 {
        if self.open_panel.is_some() {
            return 0;
        }
        std::mem::take(&mut self.cheers.news)
    }
}

impl Game {
    /// Cheers at the cells `spots`: [`WON`] once, [`WON_ALL`] in three waves.
    pub(crate) fn cheer(&mut self, spots: &[IVec3], size: u8) {
        let c = &mut self.cheers;
        c.news = c.news.max(size);
        for wave in 0..if size == WON_ALL { 3 } else { 1 } {
            for &spot in spots {
                c.count += 1;
                let foot = spot.as_vec3() + Vec3::new(0.5, 1.0, 0.5);
                c.list.push(Burst { foot, age: -WAVE * f64::from(wave), seed: c.count });
            }
        }
        let over = c.list.len().saturating_sub(MOST);
        c.list.drain(..over);
    }

    /// A room of the tutorial is done (`SimEvent::RoomDone`): at its last task, at the gate's posts, and before the player,
    /// who may have the gate behind them.
    pub(crate) fn room_done(&mut self, at: IVec3, [left, right]: [IVec3; 2], last: bool) {
        let body = self.body();
        let ahead = (body.pos + Vec3::new(body.yaw.sin(), 0.0, -body.yaw.cos()) * AHEAD).floor();
        self.cheer(&[at, left, right, ahead], if last { WON_ALL } else { WON });
    }

    /// Moves the bursts on by `dt` seconds and writes their pieces (camera-relative instances).
    pub(crate) fn write_cheers(&mut self, dt: f64, eye: Vec3) {
        if self.open_panel.is_some() && self.cheers.news != 0 {
            return;
        }
        self.cheers.list.retain_mut(|b| {
            b.age += dt;
            b.age < LIFE
        });
        for b in self.cheers.list.iter().filter(|b| b.age > 0.0) {
            for i in 0..PIECES {
                let roll = |n: i32| unit(hash2(b.seed, i, n));
                let turn = roll(0) * std::f64::consts::TAU;
                let out = SPREAD * roll(1).sqrt();
                let slowed = (1.0 - (-DRAG * b.age).exp()) / DRAG;
                let up = RISE * (0.45 + 0.55 * roll(2)) * slowed - SINK * (0.7 + 0.6 * roll(3)) * b.age;
                // Paper that is down lies still.
                let lies = up <= -0.95;
                let sway = if lies { 0.0 } else { (b.age * (3.0 + 2.0 * roll(4)) + turn).sin() * 0.12 };
                let at = Vec3::new(turn.cos() * out * slowed + sway, up.max(-0.95), turn.sin() * out * slowed + sway);
                let left = ((LIFE - b.age) / FADE).min(1.0) as f32;
                push_box(
                    &mut self.instances,
                    b.foot + at - eye,
                    (turn + b.age * 2.0 * (roll(5) - 0.5)) as f32,
                    PAPER.map(|s| s * left),
                    0.0,
                    [tex::LAMP; 3],
                    false,
                );
                let rec = self.instances.len() - INSTANCE_FLOATS;
                if !lies {
                    let spin = b.age * (5.0 + 5.0 * roll(6)) + turn;
                    // Pitch and roll (`factory/render.rs`).
                    self.instances[rec + 12] = spin as f32;
                    self.instances[rec + 13] = (spin * 0.6) as f32;
                }
                mark_beacon_tinted(&mut self.instances, COLOURS[i as usize % COLOURS.len()]);
            }
        }
    }
}

#[cfg(test)]
mod tests;
