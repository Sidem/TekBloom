//! JS API for speedrunning milestones (`milestones/`): read-only queries, and when each was reached on the
//! play clock (`Game::play_ticks`: neither a sped-up night nor a skipped hour counts), which the splits show.

use wasm_bindgen::prelude::*;

use crate::milestones::MILESTONES;
use crate::{Game, TICK_RATE};

#[wasm_bindgen]
impl Game {
    /// Simulation tick rate (ticks per second), so the host converts milestone ticks to seconds without mirroring constants.
    pub fn tick_rate(&self) -> u32 {
        TICK_RATE
    }

    /// Total number of tracked progression milestones.
    pub fn milestone_count(&self) -> u32 {
        MILESTONES.len() as u32
    }

    /// Monotonic count of reached milestones in this world; changes only when a new milestone is recorded.
    pub fn milestone_version(&self) -> u32 {
        self.sim.milestones.reached_count()
    }

    /// Metadata for milestone `index` as `"id\nname\ngroup\nicon_id"`.
    pub fn milestone_meta(&self, index: u32) -> String {
        let Some(m) = MILESTONES.get(index as usize) else { return String::new() };
        format!("{}\n{}\n{}\n{}", m.id, m.name, m.group, m.icon.0)
    }

    /// When every milestone was reached, in ticks of play time (`-1.0` when not yet reached).
    pub fn milestone_ticks(&self) -> Vec<f64> {
        let played = |i: usize| self.milestone_play.iter().find(|m| m.0 as usize == i).map(|m| m.1);
        let at = |i| played(i).or(self.sim.milestones.tick_of(i));
        (0..MILESTONES.len()).map(|i| at(i).map_or(-1.0, |t| t as f64)).collect()
    }
}

impl Game {
    /// After each core tick: notes the play time of milestones reached in it.
    pub(crate) fn time_milestones(&mut self) {
        if self.milestone_play.len() == self.sim.milestones.reached_count() as usize {
            return;
        }
        for i in 0..MILESTONES.len() {
            let new =
                self.sim.milestones.tick_of(i).is_some() && !self.milestone_play.iter().any(|m| m.0 as usize == i);
            if new {
                self.milestone_play.push((i as u8, self.play_ticks));
            }
        }
    }
}
