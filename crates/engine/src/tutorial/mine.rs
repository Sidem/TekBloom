//! The advanced tutorial's ore mine: a vein found with the Scanner, a Quarry that digs down to it, a Miner on the ore, a
//! wire down the pit and lifts that bring the ore up.
//!
//! The yard lies so that `y` stands on [`VEIN`], a real vein `DIG` blocks under its ground (only veins and lodes get the
//! scanner's beam and tag). The quarry `q` looks right and digs a haul ramp of `WIDTH` × `WIDTH`: its road takes the
//! pit's left, near and right edge, so the far wall is free for the lifts, over `y`, `z` and `j` on the floor.
//!
//! Marks of its own, below the ground (`levels`): `y` the miner, `z` the pole and `j` the first belt on the pit's floor,
//! `u` the column of lifts from there to the ground.
//!
//! Invariants: no quarry digs in a tutorial but this one, set as the lesson asks (`Sim::mind_quarries`): any other box
//! would eat the yard. What the quarry had to do is over for good once the pit is open (`Goal::Dug`).

use std::ops::RangeInclusive;

use super::facts::Fact;
use super::task::{b, boxed, screen, task, Goal, Lesson, TAKE_ALL};
use super::Tutorial;
use crate::block::{replaceable, BELT, COAL_ORE, LIFT, MINER, POLE, QUARRY};
use crate::factory::{Quarry, QuarryMode, QUARRIABLE};
use crate::item::ItemId;
use crate::math::IVec3;
use crate::opening::{Panel, PROMPT_DRAG, PROMPT_HOLD_LEFT, PROMPT_KEY_R, PROMPT_RIGHT_CLICK};
use crate::sim::Sim;
use crate::Game;

/// The top of a coal vein in the tutorials' world, under flat ground.
pub(super) const VEIN: IVec3 = IVec3::new(62, 64, -42);
/// How deep under the yard's ground it lies, which is also the depth to set: the quarry stands a block above the ground
/// and its last layer is the one above the ore.
pub(super) const DIG: u8 = 5;
pub(super) const WIDTH: u8 = 5;
pub(super) const MODE: QuarryMode = QuarryMode::Ramp;
/// The marks on or over the pit's floor.
const IN_PIT: [char; 4] = ['y', 'z', 'j', 'u'];

/// The heights over the yard's ground at which a mark's cells lie.
pub(super) fn levels(mark: char) -> RangeInclusive<i32> {
    let floor = 1 - i32::from(DIG);
    match mark {
        'u' => floor..=0,
        _ if IN_PIT.contains(&mark) => floor..=floor,
        _ => 1..=1,
    }
}

pub(super) const MINE: Lesson = Lesson {
    name: "Ore mine",
    map: &[
        ".....................",
        ".....................",
        ".....................",
        "............tttO.....",
        "............u........",
        "............j........",
        "........q.z.y........",
        "........U............",
        ".....GP..............",
        ".....................",
        ".....................",
        ".......S.............",
        ".....................",
        ".....................",
        ".....................",
    ],
    stock: &[('S', b(QUARRY), 1), ('S', b(MINER), 1), ('S', b(POLE), 1), ('S', b(BELT), 8), ('S', b(LIFT), 8)],
    makes: None,
    tasks: &[
        task(Goal::Do(Fact::Marked), "*There is ore right under you:* press [G], look down at the glowing *Coal vein* and press \
            [U] to mark it, before it fades. The number at the blue arrow is how deep its middle lies."),
        boxed(Goal::Hold(b(QUARRY), 1), "*Too deep for a miner,* which has to stand on its ore. Take the Quarry and the parts from the box.",
            TAKE_ALL),
        task(Goal::Run('q', QUARRY, '>'), "*A Quarry digs the pit in front of it:* set it on the outline, looking right. [R] turns it."),
        screen(Goal::Pit('q'), "*Tell it how to dig:* [Right-click] the Quarry.", Panel::Quarry,
            "*Haul ramp* leaves a way to walk down. Then *Width 5* and *Depth 5*: just down to the top of the coal."),
        task(Goal::Wire('P', 'q'), "*It runs on power:* [Right-click] the pole, then the Quarry."),
        task(Goal::Dug, "*It digs down to the coal,* layer by layer, in less than a minute. It leaves the ore for a miner, and what it \
            digs out goes into the box beside it."),
        task(Goal::Set('y', MINER), "*Down the ramp:* set the Miner on the coal, in the outline."),
        task(Goal::Set('z', POLE), "*Bring the power down:* set the Power Pole on the pit's floor. Poles close to each other join by themselves."),
        task(Goal::Wire('P', 'z'), "*Join the poles:* [Right-click] one, then the other."),
        task(Goal::Wire('z', 'y'), "*Wire the Miner:* [Right-click] the pole down here, then the Miner."),
        task(Goal::Climb('j', 'u', '^'), "*Belts can't climb a wall, Belt Lifts can:* with belts in hand hold [Right mouse] on the outline \
            beside the miner, look straight up the wall to its top edge and let go. The lifts build themselves."),
        task(Goal::Lay('t', '>'), "*Back up the ramp:* hold [Right mouse] where the lifts end, look to the box and let go."),
        task(Goal::Get('O', b(COAL_ORE), 1), "*Your first mine!* Scan, dig, mine, lift: any ore under the ground comes up like this."),
    ],
};

impl Sim {
    /// Whether the quarry `q` stands and is set as the lesson asks.
    pub(super) fn digs_the_pit(&self, t: &Tutorial, q: &Quarry) -> bool {
        // The lesson may be over: its quarry stays as it is.
        let at = t.lessons().iter().position(|l| l.tasks.iter().any(|k| k.goal == Goal::Dug));
        at.and_then(|lesson| t.cell_in(lesson, 'q')) == Some(q.pos)
            && q.facing == t.facing('>')
            && (q.width, q.depth, q.mode) == (WIDTH, DIG, MODE)
    }

    /// Whether the ground is gone where the lesson goes on.
    pub(super) fn pit_open(&self, t: &Tutorial) -> bool {
        let ground = |c: IVec3| self.world.block_anywhere(c).is_none_or(|b| QUARRIABLE[usize::from(b)]);
        !IN_PIT.iter().flat_map(|&mark| t.cells(mark)).any(ground)
    }

    /// Holds every quarry until it is set as the lesson asks, and then lets it go.
    pub(super) fn mind_quarries(&mut self, t: &Tutorial) {
        let wrong = |q: &&Quarry| q.paused == self.digs_the_pit(t, q);
        let turn: Vec<_> =
            self.factory.quarries().iter().filter(wrong).map(|q| (q.pos, q.width, q.depth, q.paused, q.mode)).collect();
        for (pos, width, depth, paused, mode) in turn {
            self.factory.set_quarry(pos, width, depth, !paused, mode as u8);
        }
    }
}

/// What the climb at hand lacks next (`Goal::Climb`): where, what to hold for it, the prompt there, and the words when the
/// task's own no longer fit.
pub(super) struct ClimbStep {
    pub cell: IVec3,
    /// None: what stands there has to be turned or picked up first.
    pub item: Option<ItemId>,
    pub prompt: u8,
    pub words: Option<&'static str>,
}

impl Game {
    pub(super) fn climb_step(&self) -> Option<ClimbStep> {
        let (t, task) = self.tutorial_task()?;
        let Goal::Climb(belt, lifts, way) = task.goal else { return None };
        let (foot, column) = (t.cell(belt)?, t.cells(lifts));
        let built = |c: IVec3, b| self.sim.runs(&t, c, b, way);
        let foot_done = built(foot, BELT);
        let cell = if foot_done { *column.iter().find(|&&c| !built(c, LIFT))? } else { foot };
        let there = self.sim.world.block_anywhere(cell)?;
        // A lift in the column already: the drag ended too low, and only a lift in hand goes on above it.
        let begun = foot_done && column.iter().any(|&c| built(c, LIFT));
        let (item, prompt, words) = if cell == foot && there == BELT {
            (
                None,
                PROMPT_KEY_R,
                Some("*Wrong way round:* look at this belt and press [R] until its arrows point at the wall."),
            )
        } else if !replaceable(there) {
            (
                None,
                PROMPT_HOLD_LEFT,
                Some("*That piece is in the way of the lifts:* hold [Left mouse] on it to pick it up."),
            )
        } else if begun {
            (
                Some(LIFT.into()),
                PROMPT_RIGHT_CLICK,
                Some(
                    "*The lifts end too low:* walk into them and hold [Space] to climb. Up there face the wall and [Right-click] the \
                 outline with a Belt Lift in hand.",
                ),
            )
        } else {
            (Some(BELT.into()), PROMPT_DRAG, None)
        };
        Some(ClimbStep { cell, item, prompt, words })
    }
}
