//! What a lesson of the tutorial is made of: its goals, tasks and map, and the constructors the lessons are written with
//! (`lessons.rs`, `advanced.rs`, `mine.rs`). A new kind of task: a `Goal`, its test in `Sim::goal_met`, its pointers in
//! `guide.rs`.

use crate::block::BlockId;
use crate::item::ItemId;
use crate::opening::Panel;

use super::Fact;

/// What a task asks for. The letters are marks on the lesson's map.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub(crate) enum Goal {
    /// Take this many out of the box of parts.
    Hold(ItemId, u32),
    /// Make one by hand.
    Craft(ItemId),
    /// Put this block there.
    Set(char, BlockId),
    /// Put this there running this way (an arrow of the maps): a belt or a splitter.
    Run(char, BlockId, char),
    /// Break what stands there from the start (a block running this way) and pick it up.
    Take(char, BlockId, char),
    /// Fill every cell with this mark with a belt running this way, in one drag.
    Lay(char, char),
    /// Give it fuel.
    Fuel(char),
    /// Wire the pole to it.
    Wire(char, char),
    /// Choose what the constructor makes.
    Recipe(char, ItemId),
    /// Wait until the box holds this many.
    Get(char, ItemId, u32),
    /// Lie in bed until morning.
    Sleep,
    /// Do this once with hands or screens (`facts.rs`).
    Do(Fact),
    /// Hold it in the left hand.
    Left(ItemId),
    /// Choose this tech for the labs, and wait until it is learned.
    Study(u8),
    Learn(u8),
    /// Give the lab a pack.
    Load(char, ItemId),
    /// The pole's grid gives all its machines ask for.
    Full(char),
    /// Set the quarry there as the ore mine's lesson asks, and wait until its pit is open (`mine.rs`).
    Pit(char),
    Dug,
    /// A belt and a column of lifts from its end up the wall, both facing this way, in one drag.
    Climb(char, char, char),
    /// The player's own one of these works somewhere, besides those the yard came with.
    Another(BlockId),
}

impl Goal {
    /// The mark where this happens, if it happens at one place of the map.
    pub fn place(self) -> Option<char> {
        match self {
            Goal::Set(mark, _)
            | Goal::Run(mark, ..)
            | Goal::Fuel(mark)
            | Goal::Recipe(mark, _)
            | Goal::Get(mark, ..) => Some(mark),
            Goal::Wire(_, to) => Some(to),
            Goal::Load(mark, _) | Goal::Full(mark) => Some(mark),
            Goal::Sleep => Some('B'),
            _ => None,
        }
    }
}

pub(crate) struct Task {
    pub goal: Goal,
    pub text: &'static str,
    /// The words while the screen it needs is open.
    pub open: Option<(Panel, &'static str)>,
    /// What the ringed thing on that screen says, for a task that is to look at it (empty for all others).
    pub note: &'static str,
}

pub(crate) struct Lesson {
    pub name: &'static str,
    /// Of any size, an odd number of cells wide (`rooms.rs`).
    pub map: &'static [&'static str],
    pub stock: &'static [(char, ItemId, u32)],
    /// What the constructor that stands there makes from the start.
    pub makes: Option<ItemId>,
    pub tasks: &'static [Task],
}

impl Lesson {
    /// Every mark on the map with its place: to the right of the middle, and ahead of the near edge.
    pub fn marks(&self) -> impl Iterator<Item = (char, i32, i32)> + '_ {
        let deep = self.map.len() as i32;
        self.map.iter().enumerate().flat_map(move |(i, row)| {
            let half = row.len() as i32 / 2;
            row.chars().enumerate().map(move |(r, mark)| (mark, r as i32 - half, deep - 1 - i as i32))
        })
    }

    pub fn find(&self, mark: char) -> Option<(i32, i32)> {
        self.marks().find(|m| m.0 == mark).map(|m| (m.1, m.2))
    }
}

pub(super) const fn b(block: BlockId) -> ItemId {
    ItemId::block(block)
}

pub(super) const fn task(goal: Goal, text: &'static str) -> Task {
    Task { goal, text, open: None, note: "" }
}

pub(super) const fn boxed(goal: Goal, text: &'static str, open: &'static str) -> Task {
    screen(goal, text, Panel::Box, open)
}

pub(super) const fn at_machine(goal: Goal, text: &'static str, open: &'static str) -> Task {
    screen(goal, text, Panel::Machine, open)
}

/// A task that goes on in a screen of the host.
pub(super) const fn screen(goal: Goal, text: &'static str, panel: Panel, open: &'static str) -> Task {
    Task { goal, text, open: Some((panel, open)), note: "" }
}

/// A thing on a screen to look at: the host lights it up with `note` beside it until the player has read that.
pub(super) const fn look(goal: Goal, text: &'static str, panel: Panel, open: &'static str, note: &'static str) -> Task {
    Task { goal, text, open: Some((panel, open)), note }
}

pub(super) const fn crafted(item: ItemId, text: &'static str, open: &'static str) -> Task {
    screen(Goal::Craft(item), text, Panel::Build, open)
}

pub(super) const TAKE_ALL: &str = "*Press Take all:* everything goes into your pack. Then close the box with [E].";
