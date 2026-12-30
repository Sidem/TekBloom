//! The way from one room of the tutorial into the next: when a lesson is done the tip, the floating prompt and an outline
//! lead the player through the open gate, and only in the room beyond does the next lesson begin to speak. Until then
//! `Game::tutorial_task` has no task, so nothing else of the guide (`guide.rs`, `facts.rs`) points ahead either.
//!
//! Presentation of the local player: the core counts a lesson as at hand as soon as the one before it is done. Who went
//! in once stays in (`Watch::entered`), also when they walk back for something; a loaded world asks again from where the
//! player stands.

use super::{Tutorial, GATE, UP, WALL};
use crate::ghost_mode::push_box;
use crate::math::IVec3;
use crate::opening::{Panel, PROMPT_ENTER};
use crate::Game;

const GATE_ORANGE: i32 = 0xff8a2b;
pub(super) const GO_IN: &str = "*The gate is open:* walk through it into the next room.";

impl Game {
    /// The open gate the player still has to walk through before the lesson at hand begins.
    pub(super) fn gate_ahead(&self) -> Option<IVec3> {
        let t = self.sim.tutorial.filter(|t| t.lesson().is_some() && t.done > self.lesson_watch.entered)?;
        (!self.in_room_at_hand(&t)).then(|| t.gate(usize::from(t.done) - 1))
    }

    /// Whether the player stands past the gate of the lesson at hand.
    fn in_room_at_hand(&self, t: &Tutorial) -> bool {
        t.room(usize::from(t.done)).is_some_and(|room| t.ahead(self.body().pos.floor()) >= room.start)
    }

    /// Once a tick: remembers that the player went in.
    pub(super) fn watch_entry(&mut self) {
        if let Some(t) = self.sim.tutorial.filter(|t| self.in_room_at_hand(t)) {
            self.lesson_watch.entered = t.done;
        }
    }

    /// The line over the tip: the lesson at hand, or the one behind the gate.
    pub(super) fn room_head(&self, t: &Tutorial) -> String {
        let Some(l) = t.lesson() else { return "All lessons done".to_string() };
        let next = if self.gate_ahead().is_some() { "Next: lesson" } else { "Lesson" };
        format!("{next} {} of {} · {}", t.done + 1, t.lessons().len(), l.name)
    }

    /// The prompt in the open gateway.
    pub(super) fn gate_prompt(&self) -> Option<(IVec3, u8)> {
        self.gate_ahead().map(|gate| (gate + UP, PROMPT_ENTER))
    }

    /// The outline of the open gateway.
    pub(super) fn gate_box(&self, t: &Tutorial) -> Option<Vec<i32>> {
        self.gate_ahead()?;
        let (room, mut out) = (usize::from(t.done) - 1, Vec::new());
        let deep = t.room(room)?.deep;
        push_box(&mut out, &[t.in_room(room, -GATE, deep, 1), t.in_room(room, GATE, deep, WALL)], GATE_ORANGE);
        Some(out)
    }

    /// `text`, with the key that closes the open screen behind it.
    pub(super) fn or_close_first(&self, text: &str) -> String {
        let key = match self.panel_kind() {
            None => return text.to_string(),
            Some(Panel::Map) => "M",
            Some(Panel::Quarry) => "Esc",
            Some(_) => "E",
        };
        format!("{text} (Close this with [{key}] first.)")
    }
}
