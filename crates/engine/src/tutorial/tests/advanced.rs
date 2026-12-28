//! The advanced course: played through by its tasks, and the parts of it that hang on real hands and screens.

use super::*;
use crate::action::Action;
use crate::block::SMELTER;
use crate::item::{RED_PACK, SCANNER};
use crate::research::ids::ORE_SCANNING;

/// The advanced yard as a game, with lesson `lesson` at hand.
fn at_lesson(lesson: u8) -> Game {
    let mut g = Game::new_advanced_tutorial(3);
    g.sim.factory.by_hand = true;
    g.sim.tutorial.as_mut().unwrap().done = lesson;
    let t = g.sim.tutorial.unwrap();
    g.sim.power_lesson(&t);
    let at = t.at(0, i32::from(lesson) * PITCH + 1, 1);
    g.teleport(f64::from(at.x) + 0.5, f64::from(at.y), f64::from(at.z) + 0.5);
    crate::tests::run_until_ready(&mut g);
    g
}

/// Opens a screen of the host for a moment.
fn look_at(g: &mut Game, panel: &str) {
    g.set_open_panel(panel, 0, 0, 0);
    g.run_ticks(2);
}

fn goal(g: &Game) -> Goal {
    g.tutorial_task().expect("a task").1.goal
}

#[test]
fn following_the_tasks_finishes_every_advanced_lesson() {
    let sim = play(ADVANCED);
    assert!(sim.factory.research.has(crate::research::Unlock::Recipe(SCANNER)));
}

#[test]
fn it_is_saved_with_its_course() {
    let mut g = at_lesson(2);
    g.sim.note_fact(Fact::Map);
    let back = Game::from_save(&g.save(), 3).expect("loads");
    assert_eq!(back.sim.tutorial, g.sim.tutorial);
    assert_eq!(back.state_hash(), g.state_hash());
    assert!(back.is_tutorial() && back.is_advanced_tutorial());
    assert!(!Game::new_tutorial(3).is_advanced_tutorial());
}

#[test]
fn the_research_screen_and_the_lab_are_pointed_at() {
    let mut g = at_lesson(0);
    let t = g.sim.tutorial.unwrap();
    for _ in 0..3 {
        let goal = goal(&g);
        follow(&mut g.sim, &t, goal);
        g.run_ticks(2);
    }
    assert_eq!(goal(&g), Goal::Study(ORE_SCANNING));
    assert!(g.opening_text(0).contains("[T]"));
    look_at(&mut g, "research");
    assert_eq!(g.guide_target(), format!("tech:{ORE_SCANNING}"));
    g.set_research(i32::from(ORE_SCANNING));
    g.run_ticks(2);
    assert_eq!(g.guide_craft(), vec![RED_PACK.0]);
    g.set_open_panel("", 0, 0, 0);
    g.act(Action::Give { item: RED_PACK, count: 1 });
    g.run_ticks(2);
    let lab = t.cell('l').unwrap();
    assert_eq!(g.opening_prompt(), Some((lab, PROMPT_OPEN)));
    g.set_open_panel("machine", lab.x, lab.y, lab.z);
    assert_eq!(g.guide_target(), format!("put-in:{}", RED_PACK.0));
}

#[test]
fn the_scanner_the_map_and_a_pin_each_count_in_their_turn() {
    let mut g = at_lesson(1);
    let inv = &mut g.sim.players[0].as_mut().unwrap().inventory;
    inv.offhand = crate::inventory::Stack { item: SCANNER, count: 1 };
    look_at(&mut g, "map");
    assert_eq!(goal(&g), Goal::Do(Fact::Scanned), "a map opened early counts for nothing");
    look_at(&mut g, "");
    g.set_left_using(true);
    g.run_ticks(3);
    g.set_left_using(false);
    assert_eq!(goal(&g), Goal::Do(Fact::Map));
    assert!(g.prospect.records.first() == Some(&i32::from(IRON_ORE)), "the iron lies under the lesson");
    look_at(&mut g, "map");
    assert_eq!(goal(&g), Goal::Do(Fact::Pinned));
    assert!(g.opening_text(0).contains("Add pin"), "{}", g.opening_text(0));
    g.map_pinned();
    g.run_ticks(2);
    assert_eq!(g.sim.tutorial.unwrap().seen & Fact::Pinned.bit(), Fact::Pinned.bit());
}

/// One generator is not enough for the two smelters, two are; and that is what the tabs of the analytics are for.
#[test]
fn the_power_lesson_starts_short_of_power() {
    let mut g = at_lesson(2);
    g.run_ticks(300);
    let grid = |g: &Game| {
        let pole = g.sim.tutorial.unwrap().cell('P').unwrap();
        let grids = g.sim.factory.power_grids();
        grids.iter().find(|r| r.key == pole).map(|r| (r.demand, r.capacity)).expect("its grid")
    };
    // The words of the lesson name these numbers.
    assert_eq!(grid(&g), (80, 60));
    assert!(g.opening_boxes().is_empty(), "where the generator goes is not given away yet");
    look_at(&mut g, "stats");
    assert_eq!(g.guide_target(), "stats-power:0");
    assert_eq!(goal(&g), Goal::Do(Fact::PowerTab));
    look_at(&mut g, "stats-power");
    assert!(matches!(goal(&g), Goal::Hold(..)));
    assert!(g.opening_text(0).contains("80 kW") && g.opening_text(0).contains("gives 60"));
    look_at(&mut g, "");
    assert!(!g.opening_boxes().is_empty());
}

/// Lines at work stay at work while the player looks around.
#[test]
fn the_idle_machine_is_the_only_one() {
    let mut g = at_lesson(3);
    g.run_ticks(60 * 150);
    let mut waiting = Vec::new();
    g.sim.factory.samples(|_, pos, s| waiting.extend(s.filter(|s| s.work == 0).map(|_| pos)));
    let t = g.sim.tutorial.unwrap();
    let near = |p: &IVec3| t.cells('C').contains(p);
    let gap = t.cells('a')[0];
    let waiting: Vec<IVec3> = waiting.into_iter().filter(near).collect();
    assert_eq!(waiting.len(), 1);
    assert_eq!(waiting[0], gap + DIRS[usize::from(t.facing('>'))] * 2);
}

/// Copying, planning and building with the keys the lesson names.
#[test]
fn the_blueprint_lesson_works_with_real_hands() {
    let mut g = at_lesson(4);
    let t = g.sim.tutorial.unwrap();
    let hold = goal(&g);
    follow(&mut g.sim, &t, hold);
    g.run_ticks(2);
    assert!(g.opening_text(0).contains("[B]"));
    assert_eq!(g.toggle_ghost_mode(), "", "ghost mode is open here");
    g.run_ticks(2);
    assert_eq!(goal(&g), Goal::Do(Fact::Copied));
    let furnace = t.cell('F').unwrap();
    let aim = |g: &mut Game, at: IVec3, up: f64| {
        let d = at.as_vec3() + Vec3::new(0.5, up, 0.5) - g.body().eye();
        g.set_look(d.x.atan2(-d.z), (d.y / d.length()).asin());
        g.update(1.0 / 60.0);
        g.target.map(|h| h.block)
    };
    if aim(&mut g, furnace, 0.5) != Some(furnace) {
        // The view's yaw runs the other way round.
        let d = furnace.as_vec3() + Vec3::new(0.5, 0.5, 0.5) - g.body().eye();
        panic!("{d:?} {:?}", g.target.map(|h| h.block));
    }
    g.mark_blueprint_corner(false);
    for _ in 0..90 {
        g.set_marking(true);
        g.update(1.0 / 60.0);
    }
    g.set_marking(false);
    g.update(1.0 / 60.0);
    assert_eq!(g.ghost_stage(), 3, "in hand");
    let copy = &g.library.list[g.library.held.unwrap()];
    assert_eq!(copy.entries.len(), 5, "the whole line and nothing else");
    g.run_ticks(2);
    assert_eq!(goal(&g), Goal::Do(Fact::Planned));
    // Ghost mode left and entered again: the words lead back.
    g.toggle_ghost_mode();
    assert!(g.opening_text(0).contains("You left ghost mode"), "{}", g.opening_text(0));
    g.toggle_ghost_mode();
    let ground = t.at(0, 4 * PITCH + 3, 0);
    assert_eq!(aim(&mut g, ground, 1.0), Some(ground));
    if g.library.held.is_none() {
        g.blueprint_hold(0);
    }
    g.set_using(true);
    g.update(1.0 / 60.0);
    g.set_using(false);
    g.run_ticks(3);
    assert_eq!(goal(&g), Goal::Another(SMELTER), "{} ghosts", g.sim.ghosts.len());
    let plans: Vec<IVec3> = g.sim.ghosts.iter().map(|p| p.pos).collect();
    assert_eq!(plans.len(), 5);
    plans.iter().for_each(|&pos| g.act(Action::BuildGhost { pos }));
    g.run_ticks(3);
    assert_eq!(goal(&g), Goal::Do(Fact::Library), "the box's parts are enough for it: {}", g.opening_text(0));
    look_at(&mut g, "blueprints");
    g.run_ticks(2 * LOOK as u32);
    assert!(g.tutorial_finished());
    assert_eq!(g.opening_head(), "All lessons done");
}
