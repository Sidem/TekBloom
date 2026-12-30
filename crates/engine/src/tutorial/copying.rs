//! The Blueprints lesson step by step (part of `tutorial.rs`; its row is in `advanced.rs`): which corner to start at, which
//! to end at, where to put the copy down, what to hold to build it and how to leave. Presentation: reads the library's hands
//! (`blueprint/hands.rs`), so what is asked always follows what the player did last.
//!
//! Marks on the lesson's map: `b` the cell to start at and `e` the one to end at, on opposite corners round the line;
//! `n` the ground the copy goes on. Invariant: a copy counts once it holds the whole line (`COPY_PIECES`), wherever its
//! corners were; anything less leads back to the first corner.

use super::{Fact, Goal, Tutorial};
use crate::block::SMELTER;
use crate::blueprint::hands::{FAINT, FILLED, SELECT_GOLD};
use crate::blueprint::stamp::PREVIEW_GREEN;
use crate::ghost_mode::push_box;
use crate::guide_target::TARGET_GHOST_KEYS;
use crate::math::IVec3;
use crate::opening::{PROMPT_BUILD, PROMPT_END, PROMPT_PLACE_COPY, PROMPT_START};
use crate::Game;

/// Pieces of the line to copy: a box, a belt, the Smelter, a belt, a box.
const COPY_PIECES: usize = 5;

/// What the hands are to do next.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
enum Stage {
    /// Ghost mode was left.
    Ghosts,
    Start,
    End,
    /// The copy in hand lacks a part of the line.
    Partial,
    Place,
    Build,
}

impl Game {
    fn copy_stage(&self, goal: Goal) -> Option<Stage> {
        let lib = &self.library;
        let build = matches!(goal, Goal::Another(_));
        if !build && !matches!(goal, Goal::Do(Fact::Corner | Fact::Copied | Fact::Planned)) {
            return None;
        }
        Some(match () {
            _ if build && self.copy_planned() => Stage::Build,
            _ if !self.ghost_mode => Stage::Ghosts,
            _ if self.copy_in_hand() => Stage::Place,
            _ if lib.held.is_some() => Stage::Partial,
            _ if lib.corner.is_some() || lib.selection.is_some() => Stage::End,
            _ => Stage::Start,
        })
    }

    /// The words for the step at hand; None where the task's own fit.
    pub(super) fn copy_words(&self, goal: Goal) -> Option<&'static str> {
        Some(match (self.copy_stage(goal)?, goal) {
            (Stage::Ghosts, _) => "*You left ghost mode:* press [B] to go back.",
            (Stage::Partial, _) => {
                "*This copy misses a part of the line:* press [Z] to put it away, then start again at the glowing corner."
            }
            (Stage::Start, Goal::Do(Fact::Corner)) | (Stage::End, Goal::Do(Fact::Copied)) => return None,
            (Stage::Start, _) => "*Once more from the start:* look at the glowing corner on the ground and press [Z].",
            (Stage::Place, Goal::Another(_)) => "*Place it again:* look at the green outline and [Right-click].",
            _ => return None,
        })
    }

    pub(super) fn copy_prompt(&self, t: &Tutorial, goal: Goal) -> Option<(IVec3, u8)> {
        match self.copy_stage(goal)? {
            Stage::Start => t.cell('b').map(|c| (c, PROMPT_START)),
            Stage::End => self.end_corner(t).map(|c| (c, PROMPT_END)),
            Stage::Place => {
                let ground = t.line('n', '>');
                ground.get(ground.len() / 2).map(|&c| (c, PROMPT_PLACE_COPY))
            }
            Stage::Build => self.sim.ghosts.iter().find(|g| g.block == SMELTER).map(|g| (g.pos, PROMPT_BUILD)),
            Stage::Ghosts | Stage::Partial => None,
        }
    }

    /// The marked corner that lies opposite to the one the player began at.
    fn end_corner(&self, t: &Tutorial) -> Option<IVec3> {
        let (b, e) = (t.cell('b')?, t.cell('e')?);
        let far =
            |c: IVec3| self.library.corner.map_or(0, |from| (from.cell.x - c.x).abs() + (from.cell.z - c.z).abs());
        Some(if far(b) > far(e) { b } else { e })
    }

    /// The corner to press at, lit, with the box the two make; then the ground the copy goes on.
    pub(super) fn copy_boxes(&self, t: &Tutorial, goal: Goal, out: &mut Vec<i32>) {
        let (Some(stage), Some(b), Some(e)) = (self.copy_stage(goal), t.cell('b'), t.cell('e')) else { return };
        match stage {
            Stage::Start => {
                push_box(out, &[b, e], SELECT_GOLD);
                push_box(out, &[b], SELECT_GOLD | FILLED);
            }
            Stage::End => push_box(out, &[self.end_corner(t).unwrap_or(e)], SELECT_GOLD | FILLED),
            Stage::Place => push_box(out, &t.cells('n'), PREVIEW_GREEN | FAINT),
            Stage::Ghosts | Stage::Partial | Stage::Build => {}
        }
    }

    /// The card of ghost mode's keys, ringed while the player is told how to leave.
    pub(crate) fn ghost_keys_ring(&self) -> Option<(&'static str, i32)> {
        let leaving = self.ghost_mode && self.tutorial_task()?.1.goal == Goal::Do(Fact::GhostsOff);
        leaving.then_some((TARGET_GHOST_KEYS, 0))
    }

    /// A blueprint of the lesson's whole line is in hand.
    pub(super) fn copy_in_hand(&self) -> bool {
        let held = self.library.held.and_then(|i| self.library.list.get(i));
        let whole = |b: &crate::blueprint::Blueprint| {
            b.entries.len() >= COPY_PIECES && b.entries.iter().any(|e| e.block == SMELTER)
        };
        self.ghost_mode && held.is_some_and(whole)
    }

    /// A smelter stands as a ghost.
    pub(super) fn copy_planned(&self) -> bool {
        self.sim.ghosts.iter().any(|g| g.block == SMELTER)
    }
}
