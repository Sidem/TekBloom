//! What a tutorial task asks the player to do with their hands or screens (run, open the map, copy a line), which leaves no
//! trace in the world: each such thing is a [`Fact`], kept in `Tutorial::seen` once it happened.
//!
//! The core knows nothing of keys and screens. So `Game` watches the local player while the task at hand is `Goal::Do`,
//! and tells the core with `Action::TutorialFact`; nothing is watched, and nothing counts, before its task comes up.
//! To add one: a variant (the numbers are saved: append), when it happened in `Game::fact_now`, its task in a lesson.

use super::Goal;
use crate::action::Action;
use crate::block::SMELTER;
use crate::math::IVec3;
use crate::opening::Panel;
use crate::prospect::READING_SCAN;
use crate::Game;

/// A marked deposit this near the mine's miner is its vein (a scan gives the middle of one).
const VEIN_NEAR: i32 = 8;

/// The bit in `Tutorial::seen`.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Fact {
    /// Ran, and crouched, for a moment.
    Ran = 0,
    Crouched = 1,
    /// Pinged the scanner.
    Scanned = 2,
    /// Opened the map, and set a pin on it.
    Map = 3,
    Pinned = 4,
    /// Looked at the Power and at the Machines tab.
    PowerTab = 5,
    MachinesTab = 6,
    /// Turned ghost mode on, took a copy with a smelter in hand, planned it.
    Ghosts = 7,
    Copied = 8,
    Planned = 9,
    /// Opened the blueprint library.
    Library = 10,
    /// Marked the vein under the ore mine's lesson in a scan.
    Marked = 11,
}

const ALL: [Fact; 12] = [
    Fact::Ran,
    Fact::Crouched,
    Fact::Scanned,
    Fact::Map,
    Fact::Pinned,
    Fact::PowerTab,
    Fact::MachinesTab,
    Fact::Ghosts,
    Fact::Copied,
    Fact::Planned,
    Fact::Library,
    Fact::Marked,
];

impl Fact {
    pub fn from_byte(b: u8) -> Option<Fact> {
        ALL.get(usize::from(b)).copied()
    }

    pub(super) fn bit(self) -> u16 {
        1 << self as u8
    }

    /// How many ticks of it count as done: a key only brushed teaches nothing.
    fn ticks(self) -> u32 {
        match self {
            Fact::Ran => 40,
            Fact::Crouched => 25,
            _ => 1,
        }
    }
}

/// What the watch keeps between ticks (`Game::lesson_watch`; never saved).
#[derive(Default)]
pub(crate) struct Watch {
    /// Ticks of the fact at hand so far.
    held: u32,
    /// The host set a pin on the map.
    pinned: bool,
    /// The deposit last marked in a scan. It stays marked, so marking it early counts too.
    marked: Option<IVec3>,
}

impl Game {
    /// Once a tick: tells the core when the player did what the task at hand asks for.
    pub(crate) fn watch_lesson(&mut self) {
        let fact = self.tutorial_task().and_then(|(_, task)| match task.goal {
            Goal::Do(fact) => Some(fact),
            _ => None,
        });
        let pinned = std::mem::take(&mut self.lesson_watch.pinned);
        let Some(fact) = fact else {
            self.lesson_watch.held = 0;
            return;
        };
        self.lesson_watch.held += u32::from(self.fact_now(fact) || pinned && fact == Fact::Pinned);
        if self.lesson_watch.held >= fact.ticks() {
            self.lesson_watch.held = 0;
            self.act(Action::TutorialFact(fact));
        }
    }

    fn fact_now(&self, fact: Fact) -> bool {
        let hands = &self.body().input;
        let shows = |panel| self.panel_kind() == Some(panel);
        match fact {
            Fact::Ran => hands.sprint && !hands.crouch && (hands.forward != 0.0 || hands.strafe != 0.0),
            Fact::Crouched => hands.crouch,
            Fact::Scanned => self.prospect.kind == READING_SCAN,
            Fact::Map => shows(Panel::Map),
            Fact::Pinned => false,
            Fact::PowerTab => shows(Panel::Power),
            Fact::MachinesTab => shows(Panel::Machines),
            Fact::Ghosts => self.ghost_mode,
            Fact::Copied => self.copy_in_hand(),
            Fact::Planned => self.copy_planned(),
            Fact::Library => shows(Panel::Library),
            Fact::Marked => {
                let miner = self.sim.tutorial.and_then(|t| t.cell('y'));
                let near = |(at, ore): (IVec3, IVec3)| (at.x - ore.x).abs().max((at.z - ore.z).abs()) <= VEIN_NEAR;
                miner.zip(self.lesson_watch.marked).is_some_and(near)
            }
        }
    }

    /// The host set a pin on the map.
    pub(crate) fn note_pin(&mut self) {
        self.lesson_watch.pinned = true;
    }

    /// The player marked the deposit at `at` in a scan.
    pub(crate) fn note_mark(&mut self, at: IVec3) {
        self.lesson_watch.marked = Some(at);
    }

    /// A blueprint with a smelter in it is in hand: the lesson's line, not a stray belt of it.
    pub(super) fn copy_in_hand(&self) -> bool {
        let held = self.library.held.and_then(|i| self.library.list.get(i));
        self.ghost_mode && held.is_some_and(|b| b.entries.iter().any(|e| e.block == SMELTER))
    }

    /// A smelter stands as a ghost.
    pub(super) fn copy_planned(&self) -> bool {
        self.sim.ghosts.iter().any(|g| g.block == SMELTER)
    }
}
