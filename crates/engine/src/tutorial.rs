//! The tutorial world (`TUTORIAL-WORLD`, docs/specs/beginner.md): a walled yard of lessons in a row, each a small unfinished
//! piece of factory with a box of parts, behind a glass gate that opens when the lesson before it works. There are two
//! courses, each a world of its own: the first steps, and the advanced one (research and the screens).
//!
//! - `lessons.rs`, `advanced.rs`, `mine.rs`: the lessons as data (a drawn map, what the boxes hold, the tasks and their words).
//!   `guide.rs`: what the tip card, the floating prompt, the outlines and the ring show for the task at hand. `facts.rs`:
//!   what only the player's hands and screens tell. `yard.rs`: builds it. This file: progress and what is given again.
//! - The world is `Mode::Tutorial`, always the same `SEED` under a pinned generator `VERSION`, so the mining lessons can lie
//!   on that world's own starter iron and on a vein of its own (a miner needs a real deposit). Nothing leads from it into another world.
//!
//! Core state (`Sim::tutorial`, saved with the mode): which course, where the yard lies, how many lessons are done and
//! the facts seen; it never goes back. The task at hand is not state: it is read from what stands and what the players hold, so doing things in another
//! order, or taking them apart again, always shows the right next step.
//!
//! Nobody can get stuck: until the last lesson is done what the yard came with can't be broken or turned (`yard_keeps`),
//! and what a lesson hands out is handed out again when it was used up for something else (`restock`).

use crate::block::{self, BlockId, AIR, BELT, FRAMED_GLASS, LIFT};
use crate::bytes::{ByteReader, ByteWriter};
use crate::daytime::DAY_TICKS;
use crate::factory::{DIRS, ROLE_FUEL};
use crate::inventory::add_to_slots;
use crate::item::ItemId;
use crate::math::{IVec3, Vec3};
use crate::recipes::{burn_time, MACHINE_RECIPES, RECIPES};
use crate::sim::Sim;
use crate::worldgen::WorldGen;

mod advanced;
mod facts;
mod guide;
mod lessons;
mod mine;
mod yard;
pub use facts::Fact;
pub(crate) use facts::Watch;
pub(crate) use lessons::{Goal, Lesson, Task};

pub(crate) const SEED: u32 = 1337;
pub(crate) const VERSION: u32 = 17;
/// A lesson's floor: this many cells across and deep, and its wall behind it.
const WIDE: i32 = 11;
const DEEP: i32 = 7;
const PITCH: i32 = DEEP + 1;
/// How high the walls and gates stand (nobody jumps over two), and what is cleared above and filled below the yard.
const WALL: i32 = 2;
const CLEAR: i32 = 16;
const FILL: i32 = 6;
/// The gate reaches this far to both sides of the middle.
const GATE: i32 = 1;
/// The courses; `Tutorial::course` counts them.
const COURSES: [&[Lesson]; 2] = [&lessons::LESSONS, &advanced::ADVANCED];
/// The advanced one.
pub(crate) const ADVANCED: u8 = 1;
/// How often (ticks) the core looks whether the lesson is done.
const LOOK: u64 = 15;
/// How many ticks the evening of the last lesson moves on in one, until it is dark: the light goes in seconds.
const DUSK_PACE: u64 = 10;
/// Time the hurry can spend from the start, for a player done before the sun ever had to wait: a whole afternoon.
const DUSK_RESERVE: u64 = DAY_TICKS / 4;
/// Coal in a generator that stands from the start.
const LIT: u32 = 8;

/// The marks of what stands in a lesson from the start (`lessons.rs`).
const GIVEN: &str = "SXOUKFECGPB^>v<";
/// A line's source box is filled again while it runs or while fewer than this many of its item lie in the box at the end:
/// ore flows past from the start without ever filling that box up.
const CROWDED: u32 = 40;

const UP: IVec3 = IVec3::new(0, 1, 0);

/// Where the yard lies and how far the players got.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub struct Tutorial {
    /// The ground in the middle of the first lesson's near edge, and the way the yard runs (a `DIRS` index).
    origin: IVec3,
    dir: u8,
    /// Lessons done: the index of the one at hand.
    pub(crate) done: u8,
    /// Which of the `COURSES`.
    pub(crate) course: u8,
    /// The facts seen, a bit each (`facts.rs`).
    seen: u16,
}

impl Tutorial {
    pub(crate) fn write_state(&self, w: &mut ByteWriter) {
        w.ivec3(self.origin);
        w.u8(self.dir);
        w.u8(self.done);
        w.u8(self.course);
        w.u16(self.seen);
    }

    pub(crate) fn read_state(r: &mut ByteReader) -> Option<Tutorial> {
        let (origin, dir, done) = (r.ivec3()?, r.u8()?, r.u8()?);
        let (course, seen) = if r.version >= 132 { (r.u8()?, r.u16()?) } else { (0, 0) };
        let lessons = COURSES.get(usize::from(course))?;
        // The advanced yard lay elsewhere and had a lesson less: such a world counts as finished.
        let done = if r.version < 133 && course == ADVANCED { lessons.len() as u8 } else { done };
        (dir < 4 && usize::from(done) <= lessons.len()).then_some(Tutorial { origin, dir, done, course, seen })
    }

    /// The lessons of its course.
    pub(crate) fn lessons(&self) -> &'static [Lesson] {
        COURSES[usize::from(self.course)]
    }

    /// How far the yard runs.
    fn long(&self) -> i32 {
        self.lessons().len() as i32 * PITCH
    }

    /// The lesson at hand, None when all are done.
    pub(crate) fn lesson(&self) -> Option<&'static Lesson> {
        self.lessons().get(usize::from(self.done))
    }

    /// The cell `r` to the right, `d` ahead and `y` above the yard's near middle.
    fn at(&self, r: i32, d: i32, y: i32) -> IVec3 {
        let dir = usize::from(self.dir);
        self.origin + DIRS[(dir + 1) % 4] * r + DIRS[dir] * d + UP * y
    }

    /// The (lowest) cell that lesson `lesson`'s map marks `mark`, above the ground or in its pit (`mine.rs`).
    fn cell_in(&self, lesson: usize, mark: char) -> Option<IVec3> {
        let (r, d) = self.lessons()[lesson].find(mark)?;
        Some(self.at(r, d + lesson as i32 * PITCH, *mine::levels(mark).start()))
    }

    /// The same for the lesson at hand.
    pub(crate) fn cell(&self, mark: char) -> Option<IVec3> {
        self.lesson()?;
        self.cell_in(usize::from(self.done), mark)
    }

    /// Every cell of the lesson at hand with `mark`.
    pub(crate) fn cells(&self, mark: char) -> Vec<IVec3> {
        let near = i32::from(self.done) * PITCH;
        let marks = self.lesson().into_iter().flat_map(|l| l.marks());
        let here = marks.filter(|m| m.0 == mark);
        here.flat_map(|(_, r, d)| mine::levels(mark).map(move |y| self.at(r, d + near, y))).collect()
    }

    /// The cells of a line of belts running `way` in the order they carry.
    pub(crate) fn line(&self, mark: char, way: char) -> Vec<IVec3> {
        let (mut cells, dir) = (self.cells(mark), DIRS[usize::from(self.facing(way))]);
        crate::math::sort_small_by_key(&mut cells, |c| c.x * dir.x + c.z * dir.z);
        cells
    }

    /// Whether `pos` is ground, wall, gate or one of the things that stood in a lesson from the start.
    fn is_yard(&self, pos: IVec3) -> bool {
        let dir = usize::from(self.dir);
        let (fwd, right, rel) = (DIRS[dir], DIRS[(dir + 1) % 4], pos - self.origin);
        let (r, d) = (rel.x * right.x + rel.z * right.z, rel.x * fwd.x + rel.z * fwd.z);
        let side = WIDE / 2 + 1;
        if r.abs() > side || !(-1..self.long()).contains(&d) || rel.y > WALL {
            return false;
        }
        let (lesson, d) = (d.div_euclid(PITCH), d.rem_euclid(PITCH));
        // The bed's head is the cell ahead of its mark.
        let given = |(mark, mr, md)| mr == r && (GIVEN.contains(mark) && md == d || mark == 'B' && md + 1 == d);
        // An open gateway is no wall: what the player sets down there must come up again.
        let open = lesson < i32::from(self.done) && r.abs() <= GATE;
        rel.y <= 0
            || r.abs() == side
            || d == DEEP && !open
            || rel.y == 1 && self.lessons()[lesson as usize].marks().any(given)
    }

    /// How the yard lies: its middle, the way it runs and the way to its right.
    pub(crate) fn lie(&self) -> (Vec3, Vec3, Vec3) {
        let dir = usize::from(self.dir);
        let middle = self.at(0, self.long() / 2, 1).as_vec3();
        (middle, DIRS[dir].as_vec3(), DIRS[(dir + 1) % 4].as_vec3())
    }

    /// The facing (a `DIRS` index) of an arrow on the maps.
    pub(crate) fn facing(&self, arrow: char) -> u8 {
        let turn = "^>v<".find(arrow).unwrap_or(0) as u8;
        (self.dir + turn) % 4
    }
}

impl Sim {
    /// Whether `pos` is a piece of the tutorial's yard that stays as it is until the last lesson is done.
    pub(crate) fn yard_keeps(&self, pos: IVec3) -> bool {
        // It came with nothing at or under its ground: a machine there is the player's.
        let own = |t: &Tutorial| pos.y <= t.origin.y && self.factory.has_machine_at(pos);
        self.tutorial.is_some_and(|t| t.lesson().is_some() && t.is_yard(pos) && !own(&t))
    }

    /// Hurries the last evening, and every so often restocks the lesson at hand or, when it works, opens the gate.
    pub(crate) fn step_tutorial(&mut self) {
        let Some(t) = self.tutorial else { return };
        let Some(lesson) = t.lesson() else { return };
        let look = self.tick.is_multiple_of(LOOK);
        let last = usize::from(t.done) + 1 == t.lessons().len();
        if !look && !last {
            return;
        }
        if look {
            self.mind_quarries(&t);
        }
        if let Some(i) = self.task_at_hand(&t, lesson) {
            if lesson.tasks[i].goal == Goal::Sleep && !crate::daytime::is_dark(self.cal()) {
                // The time it stood still for the player runs off now (`sim/first_day.rs`).
                self.held = self.held.saturating_sub(DUSK_PACE - 1);
            }
            if look {
                self.restock(&t, lesson, lesson.tasks[i].goal);
            }
            return;
        }
        let d = (i32::from(t.done) + 1) * PITCH - 1;
        for r in -GATE..=GATE {
            for y in 1..=WALL {
                let pos = t.at(r, d, y);
                if self.world.block_anywhere_or_generate(pos) == FRAMED_GLASS && self.world.set_block_anywhere(pos, AIR)
                {
                    self.block_changed(pos, FRAMED_GLASS);
                }
            }
        }
        let next = Tutorial { done: t.done + 1, ..t };
        self.tutorial = Some(next);
        self.power_lesson(&next);
    }

    /// The player did `fact`, as a task asked.
    pub(crate) fn note_fact(&mut self, fact: Fact) {
        if let Some(t) = &mut self.tutorial {
            t.seen |= fact.bit();
        }
    }

    /// Whether what the task needs is neither held nor on its way, so the player can't do it.
    pub(crate) fn short_for(&self, goal: Goal) -> bool {
        let mut players = self.players.iter().flatten();
        match goal {
            Goal::Craft(item) | Goal::Left(item) => {
                let recipe = RECIPES.iter().position(|r| r.output == item).unwrap_or(0) as u16;
                let can = |inv| crate::crafting::plan(inv, &self.factory.research, false, recipe, 1).is_some();
                let has = |inv: &crate::inventory::Inventory| inv.count(item) > 0;
                !self.being_crafted(goal) && !players.any(|p| has(&p.inventory) || can(&p.inventory))
            }
            Goal::Fuel(_) => {
                let burns = |s: &crate::inventory::Stack| s.count > 0 && burn_time(s.item).is_some();
                !players.any(|p| p.inventory.slots.iter().any(burns))
            }
            _ => false,
        }
    }

    /// Puts back what the lesson can't do without: a line's empty source box, the coal of a generator that stood burning,
    /// and materials in the box of parts when they went into something else.
    fn restock(&mut self, t: &Tutorial, lesson: &Lesson, goal: Goal) {
        let fetch = matches!(goal, Goal::Hold(item, _) if item.places().is_none());
        let short = fetch || self.short_for(goal);
        let places =
            |&(mark, item, n): &(char, ItemId, u32)| t.cells(mark).into_iter().map(move |pos| (mark, pos, item, n));
        for (mark, pos, item, n) in lesson.stock.iter().flat_map(places) {
            let end = t.cell('O').map_or(0, |end| self.factory.box_count(end, item));
            // The advanced lessons look at lines at work, for as long as the player looks.
            let flows =
                matches!(mark, 'X' | 'K') && (t.course == ADVANCED || matches!(goal, Goal::Get(..)) || end < CROWDED);
            let wanted = flows || short && (item.places().is_none() || burn_time(item).is_some());
            if wanted && self.factory.box_count(pos, item) == 0 {
                if let Some(slots) = self.factory.box_slots_mut(pos) {
                    add_to_slots(slots, item, n);
                }
            }
        }
        if let (Some(_), Some(generator), None) = (t.cell('P'), t.cell('G'), t.cell('K')) {
            if !self.goal_met(t, Goal::Fuel('G')) {
                self.factory.insert(generator, ItemId::block(block::COAL_ORE), LIT);
            }
        }
    }

    /// The first task of `lesson` still to do. What was only to be fetched, made, fed or taken in the left hand counts as done once a later task is, or
    /// is being crafted: the belts are gone from the pack when they lie in the line, the ingots when the plates are made.
    /// Digging is over for good once the pit is open.
    /// `None` once the line's box holds what it was built for, even if a fire went out since.
    pub(crate) fn task_at_hand(&self, t: &Tutorial, lesson: &'static Lesson) -> Option<usize> {
        let met: Vec<bool> = lesson.tasks.iter().map(|task| self.goal_met(t, task.goal)).collect();
        if matches!(lesson.tasks.last(), Some(Task { goal: Goal::Get(..), .. })) && met.last() == Some(&true) {
            return None;
        }
        let dug = lesson.tasks.iter().zip(&met).rposition(|(task, &met)| task.goal == Goal::Dug && met);
        (dug.unwrap_or(0)..met.len()).find(|&i| {
            let fetch =
                matches!(lesson.tasks[i].goal, Goal::Hold(..) | Goal::Craft(_) | Goal::Left(_) | Goal::Load(..));
            let begun = |goal| match goal {
                Goal::Craft(_) => self.being_crafted(goal),
                // It lies there, only not yet the right way round.
                Goal::Run(mark, b, _) => t.cell(mark).is_some_and(|c| self.world.block_anywhere(c) == Some(b)),
                _ => false,
            };
            let later = || (i + 1..met.len()).any(|k| met[k] || begun(lesson.tasks[k].goal));
            !(met[i] || fetch && later())
        })
    }

    pub(crate) fn being_crafted(&self, goal: Goal) -> bool {
        let (Goal::Craft(item) | Goal::Left(item)) = goal else { return false };
        self.players.iter().flatten().any(|p| p.crafts.orders.iter().any(|o| o.output() == item))
    }

    /// Whether `b` stands at `cell` and runs the way of the maps' arrow `way`.
    pub(crate) fn runs(&self, t: &Tutorial, cell: IVec3, b: BlockId, way: char) -> bool {
        self.world.block_anywhere(cell) == Some(b)
            && self.factory.placed_as(cell).is_some_and(|(facing, _)| facing % 4 == t.facing(way))
    }

    pub(crate) fn goal_met(&self, t: &Tutorial, goal: Goal) -> bool {
        let f = &self.factory;
        let held = |item: ItemId| self.players.iter().flatten().map(|p| p.inventory.count(item)).max().unwrap_or(0);
        let cell = |mark: char| t.cell(mark).unwrap_or(t.origin);
        match goal {
            // All that was in the box is taken: materials may have become something else already, of parts some are left.
            Goal::Hold(item, n) => {
                let taken = f.box_count(cell('S'), item) == 0;
                held(item) >= n || taken && (item.places().is_none() || held(item) > 0)
            }
            Goal::Craft(item) => held(item) > 0,
            Goal::Set(mark, b) => self.world.block_anywhere(cell(mark)) == Some(b),
            Goal::Run(mark, b, way) => self.runs(t, cell(mark), b, way),
            Goal::Take(mark, b, _) => self.world.block_anywhere(cell(mark)) != Some(b),
            Goal::Lay(mark, way) => t.cells(mark).into_iter().all(|c| self.runs(t, c, BELT, way)),
            Goal::Fuel(mark) => f
                .panel(cell(mark))
                .is_some_and(|p| p.fire > 0 || p.slots.iter().any(|s| s.0 == ROLE_FUEL && s.1.count > 0)),
            Goal::Wire(pole, to) => f.wired(cell(pole), cell(to)),
            Goal::Recipe(mark, item) => f.panel(cell(mark)).is_some_and(|p| p.recipe == Some(recipe_for(item))),
            Goal::Get(mark, item, n) => f.box_count(cell(mark), item) >= n,
            Goal::Sleep => self.quests.has_flag(crate::quests::FLAG_SLEPT),
            Goal::Do(fact) => t.seen & fact.bit() != 0,
            Goal::Left(item) => {
                let left = |p: &crate::sim::PlayerCore| p.inventory.offhand;
                self.players.iter().flatten().map(left).any(|s| s.count > 0 && s.item == item)
            }
            // Chosen counts until it is learned, also while its last pack is worked on.
            Goal::Study(tech) => f.research.current == Some(tech) || self.learned(tech),
            Goal::Learn(tech) => self.learned(tech),
            Goal::Load(mark, item) => {
                let lab = f.panel(cell(mark));
                lab.is_some_and(|p| p.progress > 0 || p.slots.iter().any(|s| s.1.count > 0 && s.1.item == item))
            }
            Goal::Full(pole) => {
                let grids = f.power_grids();
                grids.iter().any(|g| g.key == cell(pole) && g.demand > 0 && g.demand <= g.capacity)
            }
            Goal::Pit(mark) => f.quarry(cell(mark)).is_some_and(|q| self.digs_the_pit(t, q)),
            Goal::Dug => self.pit_open(t),
            Goal::Climb(belt, lifts, way) => {
                self.runs(t, cell(belt), BELT, way) && t.cells(lifts).into_iter().all(|c| self.runs(t, c, LIFT, way))
            }
            Goal::Another(b) => f.processors().iter().any(|p| p.spec.block == b && !t.is_yard(p.pos)),
        }
    }
}

impl Sim {
    fn learned(&self, tech: u8) -> bool {
        self.factory.research.state(tech) == crate::research::TechState::Done
    }
}

/// The constructor's recipe for `item`.
pub(crate) fn recipe_for(item: ItemId) -> u16 {
    let makes =
        |r: &crate::recipes::MachineRecipe| r.category == crate::recipes::Category::Pressing && r.outputs[0].0 == item;
    MACHINE_RECIPES.iter().position(makes).unwrap_or(0) as u16
}

/// The generator every tutorial world grows from.
pub(crate) fn generator() -> WorldGen {
    WorldGen::with_version(SEED, VERSION)
}

#[cfg(test)]
mod tests;
