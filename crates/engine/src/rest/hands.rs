//! The local player's side of rest (presentation and hands; acts only by queuing `Action::Rest`):
//! - The use button on a bed, or with an empty hand inside a town house, lies the player down; using it again, moving
//!   or jumping gets them up. While lying, the body is held still on the bed.
//! - This machine's pace: how many times as fast it can run the world and stay smooth, from what core ticks really cost
//!   here (`note_tick_cost`, timed round the ticks of each frame in `frame.rs`). `pace` = `REST_FRAME_MS` / ms per tick,
//!   clamped to `MIN_SPEED..=MAX_SPEED`.
//! - Looking up is what starts the fast night (Q-21): lying down asks for pace 1, looking up past `LOOK_UP` for this
//!   machine's, doubling every `RAMP_SECONDS`, and looking down again for 1. It is sent when it changes (else at most
//!   once a `PACE_SECONDS`), so the core's `rest_speed` is always the slowest machine's, and 1 until everyone looks up.
//! - `rest_state` for the HUD cue (`web/src/ui/rest-cue.ts`).
//!
//! The clock is the browser's `performance.now()` (Node's in scripts; `Instant` in native tests). It only ever feeds the
//! pace inside an action, so every peer still applies the same thing.

use wasm_bindgen::prelude::*;

use super::{in_town_house, Lying, MAX_SPEED, MIN_SPEED};
use crate::action::Action;
use crate::block::{self, BED};
use crate::math::{IVec3, Vec3};
use crate::Game;

/// Milliseconds of core ticks this machine may spend per 1/60 s of real time while resting (drawing and the HUD need the
/// rest of the 16; nothing asks for quick answers in bed, so it is more than a frame's usual share).
const REST_FRAME_MS: f64 = 9.0;
/// Looking up at least this far (radians) starts the fast night; it ends below `LOOK_DOWN`, so it doesn't flicker.
const LOOK_UP: f64 = 0.7;
const LOOK_DOWN: f64 = 0.45;
/// Where the eyes rest on lying down: clearly below `LOOK_UP`, so looking up is the player's own doing.
const LYING_PITCH: f64 = 0.1;
/// Seconds between the doublings of the pace after looking up.
const RAMP_SECONDS: f64 = 0.25;
/// Seconds the view takes to come back level after waking.
const LEVEL_SECONDS: f64 = 1.2;
/// How quickly the tick cost follows new frames (an exponential average).
const COST_EASE: f64 = 0.05;
/// Seconds between pace updates while lying.
const PACE_SECONDS: f64 = 1.0;
/// Ticks to wait for the core to take a lie-down before the body is let go (refused: no bed there).
const ANSWER_TICKS: u64 = 30;

/// What the local hands keep about resting (never saved).
#[derive(Default)]
pub(crate) struct RestHands {
    /// Where the body lies (the cell sent and where the body is held), and the tick it was sent.
    pub(super) lying: Option<(IVec3, Vec3, u64)>,
    /// Average milliseconds one core tick costs on this machine (0 until measured).
    pub(super) cost: f64,
    /// Seconds until the pace may be sent again.
    wait: f64,
    /// Whether the player looks up at the sky, and the most the pace may be yet.
    pub(super) gazing: bool,
    pub(super) ramp: u8,
    /// Seconds left of bringing the view back level after waking.
    level: f64,
}

impl RestHands {
    pub(crate) fn lying_cell(&self) -> Option<IVec3> {
        self.lying.map(|l| l.0)
    }
}

#[wasm_bindgen]
impl Game {
    /// The rest cue: [local player lying (0/1), players lying, players, world speed, could lie here (0/1), this machine's
    /// pace, the local player looking up (0/1), players looking up].
    pub fn rest_state(&self) -> Vec<u32> {
        let ids = (0..self.sim.players.len()).filter(|&i| self.sim.players[i].is_some());
        let (lying, players, up) = ids.fold((0, 0, 0), |(l, n, up), i| {
            let rest = self.sim.rest.of(crate::sim::PlayerId(i as u8));
            (l + u32::from(rest.is_some()), n + 1, up + u32::from(rest.is_some_and(|r| r.pace > 1)))
        });
        let here = self.sim.rest.of(self.local).is_some() || self.rest_hands.lying.is_some();
        let can = u32::from(self.rest_spot().is_some());
        let gazing = u32::from(here && self.rest_hands.gazing);
        vec![u32::from(here), lying, players, self.world_speed(), can, u32::from(self.pace()), gazing, up]
    }
}

impl Game {
    /// The use button: lies down on the aimed bed or in the town house, or gets up. Whether the click was used up.
    pub(crate) fn use_bed(&mut self) -> bool {
        if !self.using || self.body().input.crouch {
            return false;
        }
        if self.rest_hands.lying.is_some() {
            self.spend_use();
            self.get_up();
            return true;
        }
        let Some((at, spot)) = self.rest_spot() else {
            // A bed by day: say why nothing happens, unless the hand holds something of its own to do.
            let early = self.target.is_some_and(|h| h.id == BED) && self.inventory().selected_stack().is_empty();
            if early && !crate::daytime::is_dark(self.sim.cal()) {
                self.spend_use();
                self.line.notice = "Too early for bed: wait until it is dark".to_string();
            }
            return early;
        };
        self.spend_use();
        self.rest_hands.lying = Some((at, spot, self.sim.tick));
        if let Some((_, yaw)) = self.sim.bed_lie_pose(at) {
            let body = self.body_mut();
            body.yaw = yaw;
            body.pitch = LYING_PITCH;
        }
        (self.rest_hands.gazing, self.rest_hands.ramp) = (false, 1);
        self.act(Action::Rest(Lying { at, pace: 1 }));
        true
    }

    /// Target 1st-person eye position while the local player is lying down (pillow of a bed, or low on a town floor).
    pub(crate) fn local_lying_eye(&self, feet: Vec3) -> Option<Vec3> {
        let at = self.sim.rest.of(self.local).map(|l| l.at).or_else(|| self.rest_hands.lying.map(|l| l.0))?;
        Some(self.sim.bed_pillow_eye(at).unwrap_or(feet + Vec3::new(0.0, 0.36, 0.0)))
    }

    /// Where the use button would lie down (only while it is dark): the aimed bed, or an empty hand in a town house.
    fn rest_spot(&self) -> Option<(IVec3, Vec3)> {
        if !crate::daytime::is_dark(self.sim.cal()) {
            return None;
        }
        if let Some(hit) = self.target.filter(|h| h.id == BED) {
            let (mid, _) =
                self.sim.bed_lie_pose(hit.block).unwrap_or((hit.block.as_vec3() + Vec3::new(0.5, 0.5, 0.5), 0.0));
            return Some((hit.block, mid));
        }
        // Not on a sign, lamp or machine a town house might hold: those have their own use.
        let plain = |id| crate::factory::machine(id).is_none() && id != block::SIGN && !block::is_led(id);
        let feet = self.body().pos;
        let empty = self.inventory().selected_stack().is_empty() && self.target.is_none_or(|h| plain(h.id));
        (empty && in_town_house(&self.sim, feet.floor())).then_some((feet.floor(), feet))
    }

    /// Every tick before the bodies move: moving or jumping gets the player up; else the body stays on the bed. The
    /// hands let go when the core refused the lie-down or got the player up (the bed was broken).
    pub(crate) fn hold_rest(&mut self) {
        let Some((_, spot, sent)) = self.rest_hands.lying else { return };
        let answered = self.sim.tick > sent + ANSWER_TICKS + crate::net::INPUT_DELAY;
        let input = self.body().input;
        if input.forward != 0.0 || input.strafe != 0.0 || input.jump {
            self.get_up();
        } else if answered && self.sim.rest.of(self.local).is_none() {
            self.rest_hands.lying = None;
            self.rest_hands.level = LEVEL_SECONDS;
        } else {
            let body = self.body_mut();
            (body.pos, body.vel) = (spot, Vec3::ZERO);
        }
    }

    fn get_up(&mut self) {
        if let Some((at, ..)) = self.rest_hands.lying.take() {
            self.act(Action::Rest(Lying { at, pace: 0 }));
        }
    }

    /// Whether the player looks up at the sky, and how far the pace may have grown since.
    fn watch_sky(&mut self) {
        let pitch = self.body().pitch;
        let h = &mut self.rest_hands;
        let up = if h.gazing { pitch > LOOK_DOWN } else { pitch > LOOK_UP };
        if up != h.gazing {
            (h.gazing, h.ramp, h.wait) = (up, 1, 0.0);
        }
    }

    /// The pace to ask for now: 1 until the player looks up, then growing to what this machine holds.
    fn asked_pace(&self) -> u8 {
        if self.rest_hands.gazing {
            self.pace().min(self.rest_hands.ramp.max(MIN_SPEED))
        } else {
            1
        }
    }

    /// Once a frame: `ms` spent running `ticks` core ticks. While lying, sends the pace asked for when it changed.
    pub(crate) fn note_tick_cost(&mut self, ms: f64, ticks: u64, dt: f64) {
        let h = &mut self.rest_hands;
        if ticks > 0 {
            let per_tick = ms / ticks as f64;
            h.cost = if h.cost == 0.0 { per_tick } else { h.cost + (per_tick - h.cost) * COST_EASE };
        }
        h.wait = (h.wait - dt).max(0.0);
        if h.level > 0.0 {
            h.level -= dt;
            let pitch = self.body().pitch;
            self.body_mut().pitch = pitch - pitch.max(0.0) * (dt * 4.0).min(1.0);
        }
        let Some((at, ..)) = self.rest_hands.lying else { return };
        self.watch_sky();
        let (pace, sent) = (self.asked_pace(), self.sim.rest.of(self.local).map(|l| l.pace));
        if self.rest_hands.wait == 0.0 && sent.is_some_and(|s| s != pace) {
            let growing = self.rest_hands.gazing && self.pace() > pace;
            self.rest_hands.wait = if growing { RAMP_SECONDS } else { PACE_SECONDS };
            self.act(Action::Rest(Lying { at, pace }));
        } else if self.rest_hands.wait == 0.0 && self.rest_hands.gazing {
            self.rest_hands.ramp = pace.saturating_mul(2).min(MAX_SPEED);
        }
    }

    /// How many times as fast this machine can run the world and stay smooth.
    pub(crate) fn pace(&self) -> u8 {
        let fits = if self.rest_hands.cost > 0.0 { REST_FRAME_MS / self.rest_hands.cost } else { f64::MAX };
        fits.clamp(f64::from(MIN_SPEED), f64::from(MAX_SPEED)) as u8
    }
}

/// Milliseconds on a clock that only goes forward.
#[cfg(target_arch = "wasm32")]
pub(crate) fn now_ms() -> f64 {
    #[wasm_bindgen]
    extern "C" {
        #[wasm_bindgen(js_namespace = performance, js_name = now)]
        fn performance_now() -> f64;
    }
    performance_now()
}

#[cfg(not(target_arch = "wasm32"))]
pub(crate) fn now_ms() -> f64 {
    static START: std::sync::OnceLock<std::time::Instant> = std::sync::OnceLock::new();
    START.get_or_init(std::time::Instant::now).elapsed().as_secs_f64() * 1000.0
}
