//! The first day of a new normal world waits for its player (`DAY-HOLD`, docs/specs/beginner.md): the sun stops in the
//! late afternoon until there is something to face the night with, a torch or a working electric grid.
//!
//! Owns `Sim::held` (how many ticks the calendar stood still, saved for good) and `Sim::first_day` (how far that first day
//! got), and with them the two clocks of the core:
//! - `Sim::tick` counts every tick run: actions, machines, timers, networking.
//! - `Sim::cal()` is the calendar's tick, `tick - held`: the sun, days and seasons, weather, crops, livestock, fish stocks.
//!   Everything that asks `daytime.rs` anything passes this one.
//!
//! The air stays calm and fair until the first morning after the first night, so nobody's first evening is a storm; in
//! the tutorial for good, where a snowy morning would bury the ores it ends with.
//! Invariant: `held` grows by a tick a tick at most, so `cal()` never goes back. (It shrinks again in the last lesson of
//! the tutorial, whose evening hurries: `tutorial.rs`.)

use super::Sim;
use crate::block::TORCH;
use crate::daytime::{is_dark, sunlight, time_of_day};
use crate::item::ItemId;
use crate::quests::FIRST_GRID_CRAFT_ID;
use crate::weather::AIR_STEP_TICKS;

/// The sun waits at this much of noon's light: low and golden, about a minute before sunset.
const WAIT_AT: u32 = 400;

/// How far a new world's first day got (`Sim::first_day`, saved as its byte).
#[derive(Clone, Copy, PartialEq, Eq, Debug, Default)]
pub enum FirstDay {
    /// Long past, or never there (older worlds, creative ones): days just follow each other.
    #[default]
    Over = 0,
    /// The sun won't set yet.
    Waiting = 1,
    /// It may set; the weather is still fair until the next sunrise.
    Fair = 2,
}

impl FirstDay {
    pub fn from_byte(b: u8) -> Option<FirstDay> {
        [FirstDay::Over, FirstDay::Waiting, FirstDay::Fair].into_iter().find(|&d| d as u8 == b)
    }
}

impl Sim {
    /// The calendar's tick: what `daytime.rs` and everything that follows the sun and the seasons is asked with.
    #[inline]
    pub fn cal(&self) -> u64 {
        self.tick - self.held
    }

    /// Whether the players have what the first night takes: any torch, or the first grid at work (the tutorial marks every
    /// quest done, and has its torch lesson last).
    fn ready_for_night(&self) -> bool {
        let grid = self.tutorial.is_none() && self.quests.is_done(FIRST_GRID_CRAFT_ID);
        self.codex.has(ItemId::block(TORCH)) || grid
    }

    /// Whether the sun stands still now, waiting for the players.
    pub fn sun_waits(&self) -> bool {
        let cal = self.cal();
        self.first_day == FirstDay::Waiting && time_of_day(cal) > 0.5 && sunlight(cal) <= WAIT_AT
    }

    /// Moves the air on when a step falls due, and hands the factory the sun its clouds let through (`weather/`).
    pub(super) fn step_air(&mut self) {
        let (before, cal) = (self.atmosphere.tick, self.cal());
        self.factory.held = self.held;
        if self.first_day != FirstDay::Over {
            // Air that has not started reads as calm and fair for its tick.
            self.atmosphere.tick = cal / AIR_STEP_TICKS * AIR_STEP_TICKS;
            return;
        }
        self.atmosphere.advance(self.world.generator(), cal);
        if self.atmosphere.tick != before || self.factory.sun.is_empty() {
            self.factory.sun = self.atmosphere.sun_grid();
        }
    }

    /// The end of every tick, before it is counted: holds the sun, lets it go, or ends the first day at sunrise.
    pub(super) fn step_first_day(&mut self) {
        match self.first_day {
            FirstDay::Over => {}
            FirstDay::Waiting => {
                if self.ready_for_night() {
                    self.first_day = FirstDay::Fair;
                } else if self.sun_waits() {
                    self.held += 1;
                }
            }
            FirstDay::Fair => {
                let cal = self.cal();
                if self.tutorial.is_none() && is_dark(cal) && !is_dark(cal + 1) {
                    self.first_day = FirstDay::Over;
                }
            }
        }
    }
}

#[cfg(test)]
mod tests;
