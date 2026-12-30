//! Builds the tutorial's yard (part of `tutorial.rs`): the levelled ground with its walls and gates, what stands in each
//! lesson from the start, and the pole a lesson brings along when it is reached.
//!
//! Invariants: built once into a fresh world with plain world edits and `Sim::put_block`, a pure function of the generator
//! and the course. To add something that stands from the start: its mark in `build_lesson` and in `GIVEN`.

use super::rooms::{rooms, slice};
use super::{
    mine, recipe_for, Goal, Lesson, Tutorial, ADVANCED, CLEAR, COURSES, DUSK_RESERVE, FILL, GATE, LIT, UP, WALL,
};
use crate::action::Action;
use crate::block::{self, BlockId, AIR, BELT, DIRT, FRAMED_GLASS, GRASS, IRON_ORE, SOLID, STONE_BRICKS, STORAGE};
use crate::daytime::{time_of_day, DAY_TICKS};
use crate::factory::{self, DIRS};
use crate::inventory::add_to_slots;
use crate::item::ItemId;
use crate::math::IVec3;
use crate::mode::Mode;
use crate::research::{ids, TECHS};
use crate::sim::{FirstDay, PlayerId, Sim};

impl Sim {
    /// Builds the yard of `course` in a fresh world and makes it the tutorial. Returns where the player starts and which
    /// way they look (yaw).
    pub(crate) fn build_tutorial(&mut self, course: u8) -> (IVec3, f64) {
        self.set_mode(Mode::Tutorial);
        let gen = self.world.generator();
        // Its quests are the main world's: none of them here.
        (0..crate::quests::QUESTS.len()).for_each(|id| self.quests.mark(id));
        let iron = gen.starter_patch(IRON_ORE).unwrap_or(IVec3::new(0, gen.height_at(0, 0), 0));
        let lessons = COURSES[usize::from(course)];
        // The mark that lies on real ore, and the ground there: a block below the outcrop's top, where it is widest, or as
        // high over the vein as the quarry is to dig.
        let (mark, ground) = match course {
            ADVANCED => ('y', mine::VEIN + UP * i32::from(mine::DIG)),
            _ => ('m', iron - UP),
        };
        let on_ore = |(l, room): (&Lesson, super::rooms::Room)| l.find(mark).map(|(r, d)| (r, d + room.start));
        let (r, d) = lessons.iter().zip(rooms(lessons)).find_map(on_ore).unwrap_or((0, 0));
        // It runs the flattest way.
        let yard = |dir: u8| {
            let (fwd, right) = (DIRS[usize::from(dir)], DIRS[(usize::from(dir) + 1) % 4]);
            Tutorial { origin: ground - fwd * d - right * r, dir, done: 0, course, seen: 0 }
        };
        let rough = |t: &Tutorial| -> i32 {
            let cells = (0..t.long()).step_by(4).flat_map(|d| [-7, 0, 7].map(|r| t.at(r, d, 0)));
            cells.map(|c| (gen.height_at(c.x, c.z) - c.y).abs()).sum()
        };
        let t = (0..4).map(yard).min_by_key(rough).unwrap_or_else(|| yard(0));
        self.lay_ground(&t);
        for (i, lesson) in lessons.iter().enumerate() {
            self.build_lesson(&t, i, lesson);
        }
        self.tutorial = Some(t);
        self.power_lesson(&t);
        if course == ADVANCED {
            // Ghost mode is open, with what it takes, and one pack is missing for the Scanner.
            let research = &mut self.factory.research;
            [ids::MECHANICS, ids::MASONRY, ids::ASSEMBLY].iter().for_each(|&t| research.set_progress(t, u32::MAX));
            research.set_progress(ids::ORE_SCANNING, TECHS[usize::from(ids::ORE_SCANNING)].units - 1);
        }
        // Early afternoon: the sun waits for the torches of the last lesson (`sim/first_day.rs`).
        self.tick = (0..24).map(|h| DAY_TICKS * h / 24).find(|&t| time_of_day(t) >= 0.56).unwrap_or(0) + DUSK_RESERVE;
        self.held = DUSK_RESERVE;
        self.first_day = FirstDay::Waiting;
        self.events.clear();
        (t.at(0, 0, 1), f64::from(t.dir) * std::f64::consts::FRAC_PI_2)
    }

    /// Levels the yard and puts up its walls and gates, with a paved step on both sides of each gate.
    fn lay_ground(&mut self, t: &Tutorial) {
        let last = t.lessons().len() - 1;
        for d in -1..t.long() {
            let Some(s) = slice(t.lessons(), d) else { continue };
            let room = t.room(s.lesson).map_or((0, 0), |m| (m.side + 1, m.deep));
            for r in -s.reach..=s.reach {
                for y in 1..=CLEAR {
                    self.world.set_block_anywhere(t.at(r, d, y), AIR);
                }
                for y in -FILL..0 {
                    if !SOLID[self.world.block_anywhere_or_generate(t.at(r, d, y)) as usize] {
                        self.world.set_block_anywhere(t.at(r, d, y), DIRT);
                    }
                }
                let wall = s.across || r.abs() == room.0;
                // The last lesson's back wall has no gate.
                let way = r.abs() <= GATE;
                let gate = s.across && way && d >= 0 && s.lesson < last;
                let step = way && (s.ahead == 0 || s.ahead + 1 == room.1 && s.lesson < last);
                self.world.set_block_anywhere(t.at(r, d, 0), if wall || step { STONE_BRICKS } else { GRASS });
                for y in (1..=WALL).filter(|_| wall) {
                    self.world.set_block_anywhere(t.at(r, d, y), if gate { FRAMED_GLASS } else { STONE_BRICKS });
                }
            }
        }
    }

    /// Sets up what stands in lesson `i` from the start.
    fn build_lesson(&mut self, t: &Tutorial, i: usize, lesson: &Lesson) {
        let cells: Vec<(char, IVec3)> = lesson.marks().map(|(mark, r, d)| (mark, t.in_room(i, r, d, 1))).collect();
        for &(mark, pos) in &cells {
            if matches!(mark, 'o' | 'm') {
                self.world.set_block_anywhere(pos - UP, IRON_ORE);
            }
            let (b, facing): (BlockId, u8) = match mark {
                'S' | 'X' | 'O' | 'U' | 'K' => (STORAGE, t.dir),
                '^' | '>' | 'v' | '<' => (BELT, t.facing(mark)),
                'F' | 'E' => (block::SMELTER, t.dir),
                'C' => (block::CONSTRUCTOR, t.dir),
                'G' => (block::GENERATOR, t.dir),
                'B' => (block::BED, t.dir),
                // What a task has the player take away stands there first.
                _ => match lesson.tasks.iter().find_map(|k| match k.goal {
                    Goal::Take(m, b, way) if m == mark => Some((b, t.facing(way))),
                    _ => None,
                }) {
                    Some(taken) => taken,
                    None => continue,
                },
            };
            self.put_block(PlayerId(0), pos, b.into(), facing, pos - UP);
            if mark == 'E' {
                // Mk3 is the first that runs on power.
                for _ in 0..2 {
                    self.factory.upgrade(pos);
                }
            }
        }
        let at = |mark: char| cells.iter().filter(move |c| c.0 == mark).map(|c| c.1);
        for (pos, item, n) in lesson.stock.iter().flat_map(|&(mark, item, n)| at(mark).map(move |pos| (pos, item, n))) {
            match self.factory.box_slots_mut(pos) {
                Some(slots) => {
                    add_to_slots(slots, item, n);
                }
                None => {
                    self.factory.insert(pos, item, n);
                }
            }
        }
        if let Some(makes) = lesson.makes {
            for pos in at('C') {
                self.apply(PlayerId(0), Action::SetRecipe { pos, recipe: recipe_for(makes) });
            }
        }
    }

    /// Puts up the lesson at hand's own pole, wired up, with its generator burning (unless belts are to bring the coal). Only now: a pole ahead would
    /// draw the one the player sets in the lesson before towards it (`power_tools.rs`) and power that lesson.
    pub(super) fn power_lesson(&mut self, t: &Tutorial) {
        let cell = |mark| t.cell(mark);
        if let Some(pole) = cell('P') {
            self.put_block(PlayerId(0), pole, block::POLE.into(), factory::POLE_UNLINKED, pole - UP);
        }
        if let (Some(pole), Some(generator)) = (cell('P'), cell('G')) {
            if cell('K').is_none() {
                self.factory.insert(generator, ItemId::block(block::COAL_ORE), LIT);
            }
            for to in ['G', 'C', 'E'].into_iter().flat_map(|mark| t.cells(mark)) {
                self.factory.connect(pole, to);
            }
        }
    }
}
