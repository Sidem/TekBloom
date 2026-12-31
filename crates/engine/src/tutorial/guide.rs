//! What the tutorial's task at hand shows the local player: the tip's words and head, the floating prompt, the outlines of
//! what is still to be placed, the item to craft or take in hand, and the button to ring. Presentation: reads the core. The
//! calls that the opening's guide answers in a normal world (`api/opening.rs`, `guide_target.rs`, `first_steps.rs`) ask here
//! first. The host asks `is_tutorial` and `opening_head`, and otherwise sees one more opening.

use wasm_bindgen::prelude::*;

use super::{entry::GO_IN, generator, mine, Fact, Goal, Task, Tutorial, ADVANCED, UP};
use crate::block::{BlockId, AIR, BELT, CONSTRUCTOR, LIFT};
use crate::ghost_mode::push_box;
use crate::guide_target::{
    TARGET_MACHINES_TAB, TARGET_MAP_PINS, TARGET_POWER_LEFT, TARGET_POWER_TAB, TARGET_PUT_IN, TARGET_QUARRY_DEPTH,
    TARGET_QUARRY_MODE, TARGET_QUARRY_WIDTH, TARGET_RECIPE, TARGET_SLOWEST, TARGET_TAKE_ALL, TARGET_TECH,
};
use crate::item::{self, ItemId};
use crate::math::IVec3;
use crate::mode::Mode;
use crate::opening::{
    Panel, PROMPT_BED, PROMPT_DRAG, PROMPT_HOLD_LEFT, PROMPT_KEY_R, PROMPT_OPEN, PROMPT_RIGHT_CLICK, PROMPT_WIRE,
};
use crate::Game;

/// The host's step numbers past the opening's own: a lesson's are this far apart.
const STEP_BASE: u32 = 100;
const STEP_PITCH: u32 = 20;
const GAP_CYAN: i32 = 0x4cc9f0;
/// What is to be picked up.
const TAKE_ORANGE: i32 = 0xff8a2b;

const FINISHED: &str = "*That was the whole tutorial.* Stay and build, or press [Esc] and choose *Start my own world*.";
const FINISHED_ADVANCED: &str =
    "*You know your way around.* Stay and build, or press [Esc] and choose *Start my own world*.";

#[wasm_bindgen]
impl Game {
    /// The tutorial world, always the same (`tutorial.rs`): the player stands at the start of its yard.
    pub fn new_tutorial(view_radius: u32) -> Game {
        Game::new_course(0, view_radius)
    }

    /// The same for the advanced tutorial.
    pub fn new_advanced_tutorial(view_radius: u32) -> Game {
        Game::new_course(ADVANCED, view_radius)
    }

    fn new_course(course: u8, view_radius: u32) -> Game {
        let mut game = Game::with_generator(generator(), view_radius);
        let (at, yaw) = game.sim.build_tutorial(course);
        game.teleport(f64::from(at.x) + 0.5, f64::from(at.y), f64::from(at.z) + 0.5);
        let body = game.body_mut();
        (body.yaw, body.pitch) = (yaw, -0.25);
        game
    }

    pub fn is_tutorial(&self) -> bool {
        self.sim.mode == Mode::Tutorial
    }

    /// Whether this is the advanced one.
    pub fn is_advanced_tutorial(&self) -> bool {
        self.sim.tutorial.is_some_and(|t| t.course == ADVANCED)
    }

    /// The host set a pin on the map (`tutorial/facts.rs`).
    pub fn map_pinned(&mut self) {
        self.note_pin();
    }

    /// The host marked the deposit at (x, y, z) in a scan.
    pub fn deposit_marked(&mut self, x: i32, y: i32, z: i32) {
        self.note_mark(IVec3::new(x, y, z));
    }

    /// What the thing `guide_target` names has to say, when the task is to look at it; empty for a button to press.
    pub fn guide_note(&self) -> String {
        let Some((_, task)) = self.tutorial_task() else { return String::new() };
        let on = task.open.is_some_and(|(panel, _)| self.panel_kind() == Some(panel));
        if on { task.note } else { "" }.to_string()
    }

    /// The player read that note.
    pub fn guide_read(&mut self) {
        self.note_read();
    }

    /// How far the room at hand is: its tasks done and all of them, the rooms done and all of them (empty elsewhere).
    pub fn room_progress(&self) -> Vec<u32> {
        let Some(t) = self.sim.tutorial else { return Vec::new() };
        let tasks = t.lesson().map_or(0, |l| l.tasks.len());
        let done = t.lesson().and_then(|l| self.sim.task_at_hand(&t, l)).unwrap_or(tasks);
        [done, tasks, usize::from(t.done), t.lessons().len()].map(|n| n as u32).to_vec()
    }

    /// Whether every lesson of the tutorial is done.
    pub fn tutorial_finished(&self) -> bool {
        self.sim.tutorial.is_some_and(|t| t.lesson().is_none())
    }

    /// What the lessons had the player set up, one item each in their order, for the end screen (`ui/tutorial-end.ts`).
    pub fn tutorial_tools(&self) -> Vec<u16> {
        let mut out: Vec<u16> = Vec::new();
        let lessons = self.sim.tutorial.map_or(&[][..], |t| t.lessons());
        for goal in lessons.iter().flat_map(|l| l.tasks).map(|t| t.goal) {
            let item = match goal {
                Goal::Set(_, b) | Goal::Run(_, b, _) => ItemId::from(b).0,
                Goal::Lay(..) => ItemId::from(BELT).0,
                Goal::Climb(..) => ItemId::from(LIFT).0,
                Goal::Left(item) => item.0,
                _ => continue,
            };
            if !out.contains(&item) {
                out.push(item);
            }
        }
        out
    }

    /// The small line over the opening's or the tutorial's tip: "Lesson 4 of 11 · Smelting".
    pub fn opening_head(&self) -> String {
        self.sim.tutorial.map_or("Getting started".to_string(), |t| self.room_head(&t))
    }
}

impl Game {
    /// The task at hand with the yard; None in other worlds, past the last lesson and on the way into the next room.
    pub(crate) fn tutorial_task(&self) -> Option<(Tutorial, &'static Task)> {
        let t = self.sim.tutorial.filter(|_| self.gate_ahead().is_none())?;
        let lesson = t.lesson()?;
        Some((t, &lesson.tasks[self.sim.task_at_hand(&t, lesson)?]))
    }

    /// The host's number for the task at hand.
    pub(crate) fn tutorial_step(&self) -> Option<u32> {
        let t = self.sim.tutorial?;
        let task = t.lesson().and_then(|l| self.sim.task_at_hand(&t, l)).unwrap_or(0);
        let task = if self.gate_ahead().is_some() { STEP_PITCH as usize - 1 } else { task };
        Some(STEP_BASE + u32::from(t.done) * STEP_PITCH + task as u32)
    }

    pub(crate) fn tutorial_text(&self) -> Option<String> {
        let t = self.sim.tutorial?;
        if t.lesson().is_none() {
            return Some(if t.course == ADVANCED { FINISHED_ADVANCED } else { FINISHED }.to_string());
        }
        if self.gate_ahead().is_some() {
            return Some(self.or_close_first(GO_IN));
        }
        let Some((_, task)) = self.tutorial_task() else { return Some("*Done!* The gate is open.".to_string()) };
        if let Goal::Craft(item) | Goal::Left(item) = task.goal {
            if self.sim.being_crafted(task.goal) {
                let name = item::name(item);
                let orders = self.sim.players.iter().flatten().flat_map(|p| &p.crafts.orders);
                let parts = orders.filter(|o| o.output() == item).any(|o| o.steps.len() > 1);
                return Some(if parts {
                    format!("*It is being made:* first its parts, then the *{name}*, all by itself. Just watch.")
                } else {
                    format!("*It is being made:* the *{name}* is yours in a moment.")
                });
            }
        }
        if task.goal == Goal::Sleep && self.rest_hands.lying_cell().is_some() {
            return Some("*Now look up* at the sky, and the night flies past.".to_string());
        }
        if self.back_to_supply(&t, task.goal).is_some() && self.panel_kind() != Some(Panel::Box) {
            return Some("*Out of parts?* The box has more: [Right-click] it.".to_string());
        }
        if let (Goal::Left(item), Some(_)) = (task.goal, self.tutorial_craft()) {
            return Some(format!("*None left:* press [E] and click the glowing *{}*.", item::name(item)));
        }
        if let Some((panel, text)) = task.open {
            if self.panel_kind() == Some(panel) && self.its_own_panel(&t, task.goal) {
                return Some(text.to_string());
            }
        }
        // Put down somewhere else, or still lying where it was broken off.
        if let Some((item, _)) = self.tutorial_places() {
            if self.inventory().count(item) == 0 && !self.supply_has(&t, item) {
                let name = item::name(item);
                let left = self.inventory().offhand;
                if left.count > 0 && left.item == item {
                    return Some(format!(
                        "*The {name} is in your left hand:* pick an empty hotbar slot and press [J] to get it back."
                    ));
                }
                if self.items.list.iter().any(|e| e.item == item) {
                    return Some(format!("*It came loose:* walk over the {name} to pick it up."));
                }
                return Some(format!(
                    "*Missed the outline:* hold [Left mouse] on the {name} to pick it up, then [Right-click] the outline."
                ));
            }
        }
        if let (Some(at), Goal::Do(fact)) = (self.panel_kind(), task.goal) {
            // The right screen, another tab of it.
            let tab = |t: &str| Some(format!("*Open the {t} tab:* click it at the top."));
            match (at, fact) {
                (Panel::Stats | Panel::Machines, Fact::PowerTab | Fact::ReadShort | Fact::ReadSpare) => {
                    return tab("Power")
                }
                (Panel::Stats | Panel::Power, Fact::MachinesTab | Fact::ReadHeld) => return tab("Machines"),
                _ => {}
            }
        }
        if self.panel_kind().is_some() {
            return Some(self.or_close_first(task.text));
        }
        if self.tutorial_hands_full() {
            return Some("*Free your hands first:* press [0]. Wires are pulled with empty hands.".to_string());
        }
        if self.tutorial_prompt().is_some_and(|p| p.1 == PROMPT_KEY_R) && matches!(task.goal, Goal::Lay(..)) {
            return Some(
                "*Wrong way round:* a line runs the way you drag it. Look at this belt and press [R] until its arrows \
                 follow the line."
                    .to_string(),
            );
        }
        // The part is neither in the box nor in the pack: it was put down somewhere.
        if let Goal::Hold(item, _) = task.goal {
            if !self.supply_has(&t, item) {
                let name = item::name(item);
                return Some(format!("*Where did the {name} go?* Hold [Left mouse] on it to pick it up again."));
            }
        }
        let climb = self.climb_step().and_then(|s| s.words);
        Some(self.copy_words(task.goal).or(climb).unwrap_or(task.text).to_string())
    }

    /// Whether the open machine is the one the task is about: "Choose Iron Plate" means nothing over the Smelter before it.
    fn its_own_panel(&self, t: &Tutorial, goal: Goal) -> bool {
        let Some(open) = self.open_panel.filter(|p| p.kind == Panel::Machine) else { return true };
        match goal {
            Goal::Fuel(mark) | Goal::Recipe(mark, _) | Goal::Load(mark, _) => t.cell(mark) == Some(open.at),
            _ => true,
        }
    }

    /// The box of parts, when the task's materials are used up and it holds new ones (`Sim::restock`).
    fn back_to_supply(&self, t: &Tutorial, goal: Goal) -> Option<IVec3> {
        let stock = t.lesson()?.stock.iter().filter(|s| s.0 == 'S' && s.1.places().is_none());
        let fuel = matches!(goal, Goal::Fuel(_)).then_some(crate::block::COAL_ORE.into());
        let more = stock.map(|s| s.1).chain(fuel).any(|item| self.supply_has(t, item));
        let left = |(item, _)| self.inventory().count(item) == 0 && self.supply_has(t, item);
        t.cell('S').filter(|_| more && self.sim.short_for(goal) || self.tutorial_places().is_some_and(left))
    }

    /// The first cell of the line `mark` that doesn't carry on yet, and how many don't.
    fn line_gap(&self, t: &Tutorial, mark: char, way: char) -> Option<(IVec3, usize)> {
        let open = t.line(mark, way).into_iter().filter(|&c| !self.sim.runs(t, c, BELT, way));
        open.fold(None, |gap, c| Some(gap.map_or((c, 1), |(first, n)| (first, n + 1))))
    }

    fn supply_has(&self, t: &Tutorial, item: ItemId) -> bool {
        t.cell('S').is_some_and(|at| self.sim.factory.box_count(at, item) > 0)
    }

    /// The item the task sets down, and where.
    pub(crate) fn tutorial_places(&self) -> Option<(ItemId, IVec3)> {
        let (t, task) = self.tutorial_task()?;
        match task.goal {
            Goal::Set(mark, b) => Some((b.into(), t.cell(mark)?)),
            // What stands there the wrong way round only needs turning.
            Goal::Run(mark, b, _) => t.cell(mark).filter(|&c| !self.stands(c, b)).map(|c| (b.into(), c)),
            Goal::Lay(mark, way) => {
                let (gap, _) = self.line_gap(&t, mark, way)?;
                (!self.stands(gap, BELT)).then_some((BELT.into(), gap))
            }
            Goal::Climb(..) => self.climb_step().and_then(|s| Some((s.item?, s.cell))),
            _ => None,
        }
    }

    /// The item the task needs in hand: to set down, or to move over to the left hand.
    pub(crate) fn tutorial_in_hand(&self) -> Option<ItemId> {
        match self.tutorial_task()?.1.goal {
            Goal::Left(item) => Some(item),
            _ => self.tutorial_places().map(|p| p.0),
        }
    }

    /// The task is [J], with the item in hand.
    pub(crate) fn tutorial_to_left_hand(&self) -> bool {
        self.tutorial_task().is_some_and(|(_, task)| matches!(task.goal, Goal::Left(_)))
            && self.tutorial_craft().is_none()
    }

    fn stands(&self, c: IVec3, b: BlockId) -> bool {
        self.sim.world.block_anywhere(c) == Some(b)
    }

    /// The task is wiring, which takes empty hands (or a pole), and the player holds something else.
    pub(crate) fn tutorial_hands_full(&self) -> bool {
        self.tutorial_task().is_some_and(|(_, task)| matches!(task.goal, Goal::Wire(..))) && !self.wiring_hand()
    }

    /// The item the task has the player craft.
    pub(crate) fn tutorial_craft(&self) -> Option<ItemId> {
        match self.tutorial_task()?.1.goal {
            Goal::Craft(item) => Some(item),
            Goal::Left(item) => (self.inventory().count(item) == 0).then_some(item),
            _ => None,
        }
    }

    /// Where the floating prompt hangs and what it shows (`opening::PROMPT_*`).
    pub(crate) fn tutorial_prompt(&self) -> Option<(IVec3, u8)> {
        if let Some(gate) = self.gate_prompt() {
            return Some(gate);
        }
        let (t, task) = self.tutorial_task()?;
        let at = |mark| t.cell(mark);
        if let Some(supply) = self.back_to_supply(&t, task.goal) {
            return Some((supply, PROMPT_OPEN));
        }
        match task.goal {
            Goal::Hold(item, _) => at('S').filter(|_| self.supply_has(&t, item)).map(|c| (c, PROMPT_OPEN)),
            Goal::Take(mark, ..) => at(mark).map(|c| (c, PROMPT_HOLD_LEFT)),
            Goal::Set(mark, _) => at(mark).map(|c| (c, PROMPT_RIGHT_CLICK)),
            Goal::Lay(mark, way) => self.line_gap(&t, mark, way).map(|(c, n)| {
                let kind = if n == 1 { PROMPT_RIGHT_CLICK } else { PROMPT_DRAG };
                (c, if self.stands(c, BELT) { PROMPT_KEY_R } else { kind })
            }),
            Goal::Run(mark, b, _) => {
                at(mark).map(|c| (c, if self.stands(c, b) { PROMPT_KEY_R } else { PROMPT_RIGHT_CLICK }))
            }
            Goal::Fuel(mark) | Goal::Recipe(mark, _) => at(mark).map(|c| (c, PROMPT_OPEN)),
            Goal::Wire(pole, to) => {
                let picked = self.selected_pole() == at(pole);
                at(if picked { to } else { pole }).map(|c| (c, PROMPT_WIRE))
            }
            Goal::Pit(mark) => at(mark).map(|c| (c, PROMPT_OPEN)),
            Goal::Climb(..) => self.climb_step().map(|s| (s.cell, s.prompt)),
            Goal::Sleep => at('B').filter(|_| self.rest_hands.lying_cell().is_none()).map(|c| (c, PROMPT_BED)),
            Goal::Load(mark, _) => at(mark).map(|c| (c, PROMPT_OPEN)),
            goal => self.copy_prompt(&t, goal),
        }
    }

    /// Outlines every place of the lesson that still waits for its block, and what the task at hand has taken away.
    pub(crate) fn tutorial_boxes(&self) -> Option<Vec<i32>> {
        let t = self.sim.tutorial?;
        if let Some(gate) = self.gate_box(&t) {
            return Some(gate);
        }
        let mut out = Vec::new();
        for task in t.lesson().map_or(&[][..], |l| l.tasks) {
            // What a screen is to tell first isn't given away, and nothing goes into a pit that is still dug.
            if matches!(task.goal, Goal::Do(_) | Goal::Dug) && !self.sim.goal_met(&t, task.goal) {
                break;
            }
            let (mark, more) = match task.goal {
                Goal::Set(mark, _) | Goal::Run(mark, ..) | Goal::Lay(mark, _) => (mark, None),
                Goal::Climb(belt, lifts, _) => (belt, Some(lifts)),
                _ => continue,
            };
            for cell in t.cells(mark).into_iter().chain(more.into_iter().flat_map(|m| t.cells(m))) {
                if self.sim.world.block_anywhere(cell).is_none_or(|b| b == AIR) {
                    // The miner is set on its ore: that block shows the outline.
                    push_box(&mut out, &[if mark == 'm' { cell - UP } else { cell }], GAP_CYAN);
                }
            }
        }
        if let Some((cell, PROMPT_HOLD_LEFT)) = self.tutorial_prompt() {
            push_box(&mut out, &[cell], TAKE_ORANGE);
        }
        if let Some((_, task)) = self.tutorial_task() {
            self.copy_boxes(&t, task.goal, &mut out);
        }
        Some(out)
    }

    /// The button to ring in the open screen, or the thing to look at there.
    pub(crate) fn tutorial_ring(&self, panel: Panel, at: IVec3) -> Option<(&'static str, i32)> {
        let (t, task) = self.tutorial_task()?;
        match (panel, task.goal) {
            (Panel::Box, goal) if self.back_to_supply(&t, goal) == Some(at) => Some((TARGET_TAKE_ALL, 0)),
            (Panel::Build, goal) if self.sim.being_crafted(goal) => None,
            (Panel::Box, Goal::Hold(item, _)) if self.sim.factory.box_count(at, item) > 0 => Some((TARGET_TAKE_ALL, 0)),
            (Panel::Machine, Goal::Fuel(mark)) if t.cell(mark) == Some(at) => {
                self.fuel_to_put_in(at).map(|item| (TARGET_PUT_IN, i32::from(item.0)))
            }
            (Panel::Machine, Goal::Load(mark, item)) if t.cell(mark) == Some(at) => {
                Some((TARGET_PUT_IN, i32::from(item.0)))
            }
            (Panel::Build, _) => self.tutorial_craft().map(|item| (TARGET_RECIPE, i32::from(item.0))),
            (Panel::Quarry, Goal::Pit(mark)) => {
                let q = self.sim.factory.quarry(t.cell(mark)?)?;
                Some(match () {
                    _ if q.mode != mine::MODE => (TARGET_QUARRY_MODE, mine::MODE as i32),
                    _ if q.width != mine::WIDTH => (TARGET_QUARRY_WIDTH, 0),
                    _ => (TARGET_QUARRY_DEPTH, 0),
                })
            }
            (Panel::Research, Goal::Study(tech)) => Some((TARGET_TECH, i32::from(tech))),
            (Panel::Map, Goal::Do(Fact::Pinned)) => Some((TARGET_MAP_PINS, 0)),
            (Panel::Power, Goal::Do(Fact::ReadShort | Fact::ReadSpare)) => Some((TARGET_POWER_LEFT, 0)),
            (Panel::Machines, Goal::Do(Fact::ReadHeld)) => {
                Some((TARGET_SLOWEST, i32::from(ItemId::block(CONSTRUCTOR).0)))
            }
            (
                Panel::Power | Panel::Machines | Panel::Stats,
                Goal::Do(Fact::PowerTab | Fact::ReadShort | Fact::ReadSpare),
            ) => Some((TARGET_POWER_TAB, 0)),
            (Panel::Power | Panel::Machines | Panel::Stats, Goal::Do(Fact::MachinesTab | Fact::ReadHeld)) => {
                Some((TARGET_MACHINES_TAB, 0))
            }
            _ => None,
        }
    }
}
