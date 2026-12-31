use super::lessons::LESSONS;
use super::*;
use crate::action::Action;
use crate::block::{IRON_ORE, STONE_BRICKS, STORAGE, TORCH};
use crate::deposits::owner_of;
use crate::factory::DIRS;
use crate::item::STICK;
use crate::math::Vec3;
use crate::opening::{
    Panel, PROMPT_DRAG, PROMPT_ENTER, PROMPT_HOLD_LEFT, PROMPT_KEY_R, PROMPT_OPEN, PROMPT_RIGHT_CLICK,
};
use crate::rest::Lying;
use crate::sim::{PlayerId, SimEvent};
use crate::Game;

const ME: PlayerId = PlayerId(0);

fn run(sim: &mut Sim, ticks: u64) {
    for _ in 0..ticks {
        sim.step();
        assert!(!sim.events.iter().any(|e| matches!(e, SimEvent::Dropped { .. })), "nothing falls on the floor");
        sim.events.clear();
    }
}

fn slot_of(sim: &Sim, item: ItemId) -> u8 {
    let inv = &sim.player(ME).unwrap().inventory;
    inv.slots
        .iter()
        .position(|s| s.count > 0 && s.item == item)
        .unwrap_or_else(|| panic!("no {}", crate::item::name(item))) as u8
}

/// A tutorial world with wires as in the game: only what is clicked together (tests usually wire by reach).
fn yard() -> Sim {
    yard_of(0)
}

fn yard_of(course: u8) -> Sim {
    let mut sim = Sim::with_generator(generator(), 2);
    sim.factory.by_hand = true;
    sim.build_tutorial(course);
    sim
}

/// Does what the task at hand says, with the actions the host sends for it, and nothing else.
fn follow(sim: &mut Sim, t: &Tutorial, goal: Goal) {
    let cell = |mark| t.cell(mark).unwrap();
    let place = |sim: &mut Sim, mark, b: BlockId, facing| {
        let (pos, slot) = (cell(mark), slot_of(sim, b.into()));
        sim.apply(ME, Action::PlaceBlock { pos, slot, facing, against: pos - UP });
    };
    match goal {
        Goal::Hold(..) => {
            let pos = cell('S');
            for slot in 0..8 {
                sim.apply(ME, Action::TakeAll { pos, slot });
            }
        }
        Goal::Craft(item) => {
            let recipe = crate::recipes::RECIPES.iter().position(|r| r.output == item).unwrap() as u16;
            if sim.player(ME).unwrap().crafts.orders.is_empty() {
                sim.apply(ME, Action::Craft { recipe, times: 1 });
                assert!(
                    !sim.player(ME).unwrap().crafts.orders.is_empty(),
                    "{} can be crafted",
                    crate::item::name(item)
                );
            }
        }
        Goal::Set(mark, b) => place(sim, mark, b, t.dir),
        // The way the player faces first; the task stays until it is turned the right way.
        Goal::Run(mark, b, _) if sim.world.block_anywhere(cell(mark)) == Some(b) => {
            sim.apply(ME, Action::Rotate { pos: cell(mark) });
        }
        Goal::Run(mark, b, _) => place(sim, mark, b, t.dir),
        Goal::Fuel(mark) => {
            let coal = ItemId::block(block::COAL_ORE);
            sim.apply(ME, Action::Insert { pos: cell(mark), item: coal });
        }
        Goal::Wire(pole, to) => sim.apply(ME, Action::Connect { pole: cell(pole), to: cell(to) }),
        Goal::Recipe(mark, item) => {
            sim.apply(ME, Action::SetRecipe { pos: cell(mark), recipe: recipe_for(item) });
        }
        Goal::Take(mark, b, _) => {
            // Broken off, and picked up by walking over it.
            sim.apply(ME, Action::BreakBlock { pos: cell(mark) });
            sim.events.clear();
            sim.apply(ME, Action::Give { item: b.into(), count: 1 });
        }
        Goal::Lay(mark, way) => {
            for pos in t.line(mark, way) {
                let slot = slot_of(sim, BELT.into());
                sim.apply(ME, Action::PlaceBlock { pos, slot, facing: t.facing(way), against: pos - UP });
            }
        }
        Goal::Pit(mark) => sim.apply(
            ME,
            Action::SetQuarry {
                pos: cell(mark),
                width: mine::WIDTH,
                depth: mine::DIG,
                paused: sim.factory.quarry(cell(mark)).unwrap().paused,
                mode: mine::MODE as u8,
            },
        ),
        // What one drag builds (`the_lifts_go_up_the_wall_in_one_drag`).
        Goal::Climb(belt, lifts, way) => {
            let up = t.cells(lifts).into_iter().map(|c| (c, block::LIFT));
            for (pos, b) in std::iter::once((cell(belt), BELT)).chain(up) {
                let slot = slot_of(sim, b.into());
                sim.apply(ME, Action::PlaceBlock { pos, slot, facing: t.facing(way), against: pos - UP });
            }
        }
        Goal::Get(..) | Goal::Learn(_) | Goal::Full(_) | Goal::Dug => {}
        Goal::Do(fact) => sim.apply(ME, Action::TutorialFact(fact)),
        Goal::Left(item) => {
            sim.apply(ME, Action::SelectSlot { slot: slot_of(sim, item) });
            sim.apply(ME, Action::Offhand { swap: true });
        }
        Goal::Study(tech) => sim.apply(ME, Action::SetResearch { tech }),
        Goal::Load(mark, item) => sim.apply(ME, Action::Insert { pos: cell(mark), item }),
        // The copy, set down by hand here; ghosts are the hands' business (`the_blueprint_lesson_works_with_real_hands`).
        Goal::Another(b) => {
            let (pos, slot) = (cell('F') - DIRS[usize::from(t.dir)] * 2, slot_of(sim, b.into()));
            sim.apply(ME, Action::PlaceBlock { pos, slot, facing: t.dir, against: pos - UP });
        }
        Goal::Sleep => sim.apply(ME, Action::Rest(Lying { at: cell('B'), pace: 1 })),
    }
}

/// Plays a whole course by its tasks alone, every gate opening in its turn.
fn play(course: u8) -> Sim {
    let mut sim = yard_of(course);
    let lessons = COURSES[usize::from(course)];
    for (i, lesson) in lessons.iter().enumerate() {
        let start = sim.tick;
        let gate = sim.tutorial.unwrap().gate(i);
        let lamp = sim.tutorial.unwrap().lamps(i)[0];
        let last = i + 1 == lessons.len();
        assert_eq!(sim.world.block_anywhere(gate), Some(if last { STONE_BRICKS } else { FRAMED_GLASS }));
        let mut seen = Vec::new();
        while sim.tutorial.unwrap().done as usize == i {
            let t = sim.tutorial.unwrap();
            if let Some(task) = sim.task_at_hand(&t, lesson) {
                if seen.last() != Some(&task) {
                    seen.push(task);
                }
                follow(&mut sim, &t, lesson.tasks[task].goal);
            }
            run(&mut sim, 5);
            let took = (sim.tick - start) / crate::TICK_RATE as u64;
            // The night is as long as a night is; the player's machine runs it in seconds.
            assert!(
                took < if last { 1200 } else { 90 },
                "{} hangs at task {:?} after {took} s",
                lesson.name,
                seen.last()
            );
        }
        assert_eq!(sim.world.block_anywhere(lamp), Some(LAMP), "{}: its lamps are lit", lesson.name);
        assert!(sim.yard_keeps(lamp) != last, "and stay");
        assert!(seen.is_sorted(), "{}: tasks come in order, {seen:?}", lesson.name);
        assert_eq!(sim.world.block_anywhere(gate), Some(if last { STONE_BRICKS } else { AIR }), "the gate opens");
    }
    assert!(sim.tutorial.unwrap().lesson().is_none());
    sim
}

#[test]
fn following_the_tasks_finishes_every_lesson() {
    let mut sim = play(0);
    while crate::daytime::is_dark(sim.cal()) {
        run(&mut sim, 1);
    }
    run(&mut sim, 2);
    assert!(!sim.atmosphere.started(), "a fair morning: snow would bury the ores of the last flight");
}

#[test]
fn the_sun_waits_for_the_last_lessons_torch() {
    let mut sim = yard();
    assert!(crate::daytime::sunlight(sim.cal()) > 700, "bright at the start");
    for _ in 0..DAY_TICKS / 4 {
        if sim.sun_waits() {
            break;
        }
        run(&mut sim, 1);
    }
    assert!(sim.sun_waits());
}

#[test]
fn dusk_hurries_for_a_quick_player_too() {
    let mut sim = yard();
    let start = sim.cal();
    // Straight to the bed, long before the sun would have had to wait.
    let t = sim.tutorial.as_mut().unwrap();
    t.done = LESSONS.len() as u8 - 1;
    let t = *t;
    sim.codex.note(&[SimEvent::Crafted { player: ME, item: TORCH.into(), count: 4 }]);
    let torch = t.cell('t').unwrap();
    assert!(sim.world.set_block_anywhere(torch, TORCH));
    sim.players[0].as_mut().unwrap().inventory.offhand = crate::inventory::Stack { item: TORCH.into(), count: 1 };
    let mut waited = 0;
    while !crate::daytime::is_dark(sim.cal()) {
        run(&mut sim, 1);
        waited += 1;
        assert!(waited < DAY_TICKS, "it never got dark");
    }
    assert!(sim.cal() - start > DAY_TICKS / 6, "it began in the bright afternoon");
    let seconds = waited / u64::from(crate::TICK_RATE);
    assert!(seconds <= 40, "dark {seconds} s after the last torch");
}

#[test]
fn the_maps_are_sound_and_the_ore_is_real() {
    for course in 0..COURSES.len() as u8 {
        check_maps(course);
    }
    let mut sim = yard();
    let ore = sim.tutorial.unwrap().cell_in(2, 'm').unwrap() - UP;
    assert_eq!(owner_of(&mut sim.world, ore).map(|d| d.ore()), Some(IRON_ORE));
}

fn check_maps(course: u8) {
    let sim = yard_of(course);
    let t = sim.tutorial.unwrap();
    for (i, l) in t.lessons().iter().enumerate() {
        let (room, wide) = (t.room(i).unwrap(), l.map[0].len());
        assert!(wide % 2 == 1 && l.map.iter().all(|r| r.len() == wide), "{}: odd and even rows", l.name);
        assert_eq!((room.side * 2 + 1, room.deep), (wide as i32, l.map.len() as i32), "{}", l.name);
        // Nobody walks into something on the way in or out.
        assert!(l.marks().all(|(m, r, d)| m == '.' || r.abs() > GATE || d > 0 && d < room.deep - 1), "{}", l.name);
        for &(mark, ..) in l.stock {
            assert!(l.find(mark).is_some(), "{}: no {mark} on the map", l.name);
        }
        for task in l.tasks {
            for text in [Some(task.text), task.open.map(|o| o.1)].into_iter().flatten() {
                assert!(text.matches('*').count() % 2 == 0, "{text}");
                assert_eq!(text.matches('[').count(), text.matches(']').count(), "{text}");
                assert!(!text.contains("  "), "{text}");
            }
        }
        assert!(l.find('B').is_some() || !l.tasks.iter().any(|t| t.goal == Goal::Sleep));
        // Something stands on every mark but the open places, and the poles that come with their lesson.
        for (mark, r, d) in l.marks().filter(|m| GIVEN.contains(m.0) && m.0 != 'P') {
            let pos = t.in_room(i, r, d, 1);
            assert_ne!(sim.world.block_anywhere(pos), Some(AIR), "{}: {mark}", l.name);
        }
    }
}

#[test]
fn it_is_saved_and_only_there() {
    let mut g = Game::new_tutorial(3);
    g.sim.factory.by_hand = true;
    skip_to(&mut g, 4);
    let back = Game::from_save(&g.save(), 3).expect("loads");
    assert_eq!(back.sim.tutorial, g.sim.tutorial);
    assert_eq!(back.state_hash(), g.state_hash());
    assert!(back.is_tutorial() && !back.is_creative());
    let normal = Game::from_save(&Game::new_normal(5, 2).save(), 2).expect("loads");
    assert!(normal.sim.tutorial.is_none() && !normal.is_tutorial());
}

#[test]
fn the_guide_points_at_the_task_at_hand() {
    let mut g = Game::new_tutorial(3);
    g.sim.factory.by_hand = true;
    let t = g.sim.tutorial.unwrap();
    assert_eq!(g.opening_head(), "Lesson 1 of 11 · First steps");
    warm_up(&mut g);
    assert!(g.opening_step() > 0 && g.opening_text(0).contains("Belts carry"));
    assert_eq!(g.quest_recommended(), -1, "no quests here");
    let supply = t.cell('S').unwrap();
    assert_eq!(g.opening_prompt(), Some((supply, PROMPT_OPEN)));
    g.set_open_panel("box", supply.x, supply.y, supply.z);
    assert_eq!(g.guide_target(), "take-all:0");
    assert!(g.opening_text(0).contains("Take all"));
    g.act(Action::TakeAll { pos: supply, slot: 0 });
    g.run_ticks(1);
    g.set_open_panel("", 0, 0, 0);
    // The belts are in the pack, the hand holds something else: take them in hand first.
    g.sim.players[0].as_mut().unwrap().inventory.selected = 5;
    assert!(g.opening_text(0).contains("Take it in hand"), "{}", g.opening_text(0));
    assert!(g.guide_target().starts_with("hotbar:"));
    g.sim.players[0].as_mut().unwrap().inventory.selected = 0;
    assert_eq!(g.opening_prompt().map(|p| p.0), t.cell('b'));
    assert!(!g.opening_boxes().is_empty());
    // Crafting: the build menu glows.
    skip_to(&mut g, 10);
    g.sim.apply(ME, Action::Give { item: STICK, count: 1 });
    assert_eq!(g.guide_craft(), vec![ItemId::block(TORCH).0]);
    g.set_open_panel("build", 0, 0, 0);
    assert_eq!(g.guide_target(), format!("recipe:{}", ItemId::block(TORCH).0));
    assert_eq!(g.panel_kind(), Some(Panel::Build));
    g.sim.tutorial.as_mut().unwrap().done = 11;
    assert!(g.tutorial_finished() && g.opening_step() > 0 && g.opening_text(0).contains("own world"));
}

#[test]
fn no_pole_stands_ahead_of_its_lesson() {
    let mut sim = yard();
    // One would pull the pole of the Power lesson towards itself and power it.
    assert_eq!(sim.factory.poles().count(), 0);
    let ready = Tutorial { done: 6, ..sim.tutorial.unwrap() };
    sim.tutorial = Some(ready);
    sim.power_lesson(&ready);
    assert_eq!(sim.factory.poles().map(|p| p.0).collect::<Vec<_>>(), vec![ready.cell('P').unwrap()]);
    assert!(sim.goal_met(&ready, Goal::Wire('P', 'G')) && sim.goal_met(&ready, Goal::Wire('P', 'C')));
}

#[test]
fn wiring_asks_for_empty_hands_first() {
    let mut g = Game::new_tutorial(3);
    g.sim.factory.by_hand = true;
    skip_to(&mut g, 5);
    let t = g.sim.tutorial.unwrap();
    let wires = |g: &Game| matches!(g.tutorial_task().unwrap().1.goal, Goal::Wire(..));
    for _ in 0..50 {
        if !wires(&g) {
            let goal = g.tutorial_task().unwrap().1.goal;
            follow(&mut g.sim, &t, goal);
            g.run_ticks(5);
        }
    }
    assert!(wires(&g), "{}", g.opening_text(0));
    let hold = |g: &mut Game, slot: usize, item: ItemId| {
        let inv = &mut g.sim.players[0].as_mut().unwrap().inventory;
        inv.slots[slot] = crate::inventory::Stack { item, count: 5 };
        inv.selected = slot;
    };
    // With belts in hand a right-click on the pole would lay a belt beside it.
    hold(&mut g, 3, BELT.into());
    assert!(g.opening_text(0).contains("Free your hands"), "{}", g.opening_text(0));
    assert_eq!(g.guide_target(), format!("hotbar:{}", crate::inventory::NO_SLOT));
    g.sim.players[0].as_mut().unwrap().inventory.selected = crate::inventory::NO_SLOT;
    assert!(g.opening_text(0).contains("Right-click"), "{}", g.opening_text(0));
    assert_eq!(g.guide_target(), "");
}

#[test]
fn a_line_that_delivered_is_done_though_its_fire_went_out() {
    let mut sim = yard();
    sim.tutorial.as_mut().unwrap().done = 9;
    let t = sim.tutorial.unwrap();
    let lesson = t.lesson().unwrap();
    assert!(sim.task_at_hand(&t, lesson).is_some());
    let slots = sim.factory.box_slots_mut(t.cell('O').unwrap()).unwrap();
    crate::inventory::add_to_slots(slots, crate::item::IRON_PLATE, 2);
    assert_eq!(sim.task_at_hand(&t, lesson), None);
}

#[test]
fn nobody_gets_stuck() {
    let mut sim = yard();
    let t = sim.tutorial.unwrap();
    // What the yard came with can't be broken or turned; what the player puts there can.
    for (mark, r, d) in LESSONS[0].marks().filter(|m| GIVEN.contains(m.0)) {
        let pos = t.at(r, d, 1);
        let before = (sim.world.block_anywhere(pos), sim.factory.placed_as(pos).map(|p| p.0));
        sim.apply(ME, Action::BreakBlock { pos });
        sim.apply(ME, Action::Rotate { pos });
        assert_eq!((sim.world.block_anywhere(pos), sim.factory.placed_as(pos).map(|p| p.0)), before, "{mark}");
    }
    for pos in [t.at(0, 3, 0), t.gate(0), t.at(-(t.room(0).unwrap().side + 1), 2, 2), t.at(2, -1, 1), t.at(0, -1, 1)] {
        sim.apply(ME, Action::BreakBlock { pos });
        assert_ne!(sim.world.block_anywhere(pos), Some(AIR));
    }
    follow(&mut sim, &t, Goal::Hold(BELT.into(), 2));
    follow(&mut sim, &t, Goal::Run('a', BELT, '>'));
    sim.apply(ME, Action::BreakBlock { pos: t.cell('a').unwrap() });
    assert_eq!(sim.world.block_anywhere(t.cell('a').unwrap()), Some(AIR));
    sim.events.clear();
    // Ore taken from the line's source box, and ingots made into something else, are there again.
    let source = t.cell('X').unwrap();
    for slot in 0..8 {
        sim.apply(ME, Action::TakeAll { pos: source, slot });
    }
    run(&mut sim, 2 * LOOK);
    assert!(sim.factory.box_count(source, IRON_ORE.into()) > 0);
    let mut g = Game::new_tutorial(3);
    g.sim.factory.by_hand = true;
    skip_to(&mut g, 4);
    let supply = g.sim.tutorial.unwrap().cell('S').unwrap();
    for slot in 0..8 {
        g.sim.apply(ME, Action::TakeAll { pos: supply, slot });
    }
    assert!(g.opening_text(0).contains("Coal Generator"));
    let inv = &mut g.sim.players[0].as_mut().unwrap().inventory;
    inv.slots.iter_mut().filter(|s| s.item == crate::item::IRON_INGOT).for_each(|s| *s = Default::default());
    g.run_ticks(2 * LOOK as u32);
    assert!(g.opening_text(0).contains("take the ingots"), "{}", g.opening_text(0));
    assert_eq!(g.opening_prompt(), Some((supply, PROMPT_OPEN)));
    for slot in 0..8 {
        g.sim.apply(ME, Action::TakeAll { pos: supply, slot });
    }
    let inv = &mut g.sim.players[0].as_mut().unwrap().inventory;
    inv.slots.iter_mut().filter(|s| s.item == crate::item::COPPER_INGOT).for_each(|s| *s = Default::default());
    g.run_ticks(2 * LOOK as u32);
    assert!(g.opening_text(0).contains("The box has more"), "{}", g.opening_text(0));
    assert_eq!(g.opening_prompt(), Some((supply, PROMPT_OPEN)));
}

#[test]
fn a_missed_outline_is_said_and_a_craft_under_way_too() {
    let mut g = Game::new_tutorial(3);
    g.sim.factory.by_hand = true;
    // The pole of the Power lesson, set down somewhere else.
    skip_to(&mut g, 5);
    let t = g.sim.tutorial.unwrap();
    follow(&mut g.sim, &t, LESSONS[5].tasks[0].goal);
    follow(&mut g.sim, &t, LESSONS[5].tasks[1].goal);
    assert!(g.opening_text(0).contains("Take it in hand") || g.opening_text(0).contains("A pole brings"));
    let inv = &mut g.sim.players[0].as_mut().unwrap().inventory;
    inv.slots.iter_mut().for_each(|s| *s = Default::default());
    assert!(g.opening_text(0).contains("Missed the outline"), "{}", g.opening_text(0));
    skip_to(&mut g, 4);
    let t = g.sim.tutorial.unwrap();
    follow(&mut g.sim, &t, LESSONS[4].tasks[0].goal);
    follow(&mut g.sim, &t, LESSONS[4].tasks[1].goal);
    g.set_open_panel("build", 0, 0, 0);
    assert!(g.opening_text(0).contains("being made"), "{}", g.opening_text(0));
    assert_eq!(g.guide_target(), "");
}

/// Puts lesson `lesson` at hand, with the player in its room.
fn skip_to(g: &mut Game, lesson: u8) {
    g.sim.tutorial.as_mut().unwrap().done = lesson;
    stand(g, usize::from(lesson), 1);
}

/// The player stands `d` ahead in the middle of a room.
fn stand(g: &mut Game, room: usize, d: i32) {
    let at = g.sim.tutorial.unwrap().in_room(room, 0, d, 1);
    g.teleport(f64::from(at.x) + 0.5, f64::from(at.y), f64::from(at.z) + 0.5);
}

#[test]
fn the_next_lesson_waits_until_the_player_walked_in() {
    let mut g = Game::new_tutorial(3);
    crate::tests::run_until_ready(&mut g);
    let t = g.sim.tutorial.unwrap();
    let deep = t.room(0).unwrap().deep;
    stand(&mut g, 0, deep - 2);
    g.sim.tutorial.as_mut().unwrap().done = 1;
    let first = LESSONS[1].tasks[0].text;
    let waits = g.opening_step();
    assert!(g.opening_text(0).contains("walk through it into the next room"), "{}", g.opening_text(0));
    assert!(g.opening_head().starts_with("Next: lesson 2 of 11"));
    assert_eq!(g.opening_prompt(), Some((t.gate(0) + UP, PROMPT_ENTER)));
    assert_eq!(g.opening_boxes().len(), 7, "the gateway alone is outlined");
    assert!(g.tutorial_task().is_none() && g.guide_craft().is_empty() && g.tutorial_in_hand().is_none());
    g.set_open_panel("map", 0, 0, 0);
    assert!(g.opening_text(0).contains("[M] first"), "{}", g.opening_text(0));
    g.set_open_panel("", 0, 0, 0);
    // In the gateway the player is not inside yet.
    stand(&mut g, 0, deep);
    g.run_ticks(1);
    assert!(g.tutorial_task().is_none());
    stand(&mut g, 1, 0);
    g.run_ticks(1);
    assert_eq!(g.opening_text(0), first);
    assert_eq!(g.opening_head(), format!("Lesson 2 of 11 · {}", LESSONS[1].name));
    assert_ne!(g.opening_step(), waits, "the card is a new one");
    // Back for something forgotten: the task stays.
    stand(&mut g, 0, 2);
    g.run_ticks(1);
    assert_eq!(g.opening_text(0), first);
}

/// Past running and crouching, which open the first lesson.
fn warm_up(g: &mut Game) {
    for fact in [Fact::Ran, Fact::Crouched] {
        g.sim.apply(ME, Action::TutorialFact(fact));
    }
}

/// The local player's pack holds nothing but `item` × `n`, in hand.
fn hand(g: &mut Game, item: ItemId, n: u32) {
    let inv = &mut g.sim.players[0].as_mut().unwrap().inventory;
    inv.slots.iter_mut().for_each(|s| *s = Default::default());
    inv.selected = 0;
    if n > 0 {
        add_to_slots(&mut inv.slots, item, n);
    }
}

#[test]
fn picking_up_moving_and_dragging_are_shown_step_by_step() {
    let mut g = Game::new_tutorial(3);
    g.sim.factory.by_hand = true;
    skip_to(&mut g, 1);
    let t = g.sim.tutorial.unwrap();
    let (old, new) = (t.cell('w').unwrap(), t.cell('n').unwrap());
    assert_eq!(g.opening_prompt(), Some((old, PROMPT_HOLD_LEFT)));
    g.sim.apply(ME, Action::BreakBlock { pos: old });
    assert_eq!(g.sim.world.block_anywhere(old), Some(AIR), "what is to be moved can be broken");
    g.sim.events.clear();
    hand(&mut g, STORAGE.into(), 1);
    assert_eq!(g.opening_prompt(), Some((new, PROMPT_RIGHT_CLICK)));
    g.sim.apply(ME, Action::PlaceBlock { pos: new, slot: 0, facing: t.dir, against: new - UP });
    assert_eq!(g.opening_prompt(), Some((t.cell('S').unwrap(), PROMPT_OPEN)));
    // The drag starts beside the box of ore, not at the far end.
    hand(&mut g, BELT.into(), 12);
    let line = t.line('a', '>');
    assert_eq!(line[0], t.cell('X').unwrap() + DIRS[usize::from(t.facing('>'))]);
    assert_eq!(g.opening_prompt(), Some((line[0], PROMPT_DRAG)));
    // Belts that run against the line ask to be turned.
    let back = t.facing('<');
    g.sim.apply(ME, Action::PlaceBlock { pos: line[0], slot: 0, facing: back, against: line[0] - UP });
    assert_eq!(g.opening_prompt(), Some((line[0], PROMPT_KEY_R)));
    assert!(g.opening_text(0).contains("Wrong way round"), "{}", g.opening_text(0));
    (0..2).for_each(|_| g.sim.apply(ME, Action::Rotate { pos: line[0] }));
    assert_eq!(g.opening_prompt(), Some((line[1], PROMPT_DRAG)));
}

/// The line tool lays both legs of the lesson in one drag, the corner turned the right way.
#[test]
fn one_drag_lays_the_whole_long_line() {
    let sim = yard();
    let t = Tutorial { done: 1, ..sim.tutorial.unwrap() };
    let (a, b) = (t.line('a', '>'), t.line('b', '^'));
    let block = |p: IVec3| sim.world.block_anywhere(p);
    let (cells, blocked) = crate::belt_line::plan(block, a[0], *b.last().unwrap(), t.dir, 0);
    assert_eq!(blocked, None);
    let laid: Vec<_> = cells.iter().map(|c| (c.pos, c.dir)).collect();
    let right = a.iter().map(|&c| (c, t.facing('>'))).chain(b.iter().map(|&c| (c, t.facing('^'))));
    assert_eq!(laid, right.collect::<Vec<_>>());
}

#[test]
fn belts_keep_both_fires_burning() {
    let mut sim = yard();
    sim.tutorial.as_mut().unwrap().done = 8;
    let t = sim.tutorial.unwrap();
    sim.power_lesson(&t);
    let fires = |sim: &Sim| [Goal::Fuel('G'), Goal::Fuel('F')].map(|g| sim.goal_met(&t, g));
    run(&mut sim, 2 * LOOK);
    assert_eq!(fires(&sim), [false, false], "nothing lights them but the belts");
    sim.apply(ME, Action::Give { item: BELT.into(), count: 8 });
    follow(&mut sim, &t, Goal::Lay('h', '>'));
    run(&mut sim, 600);
    assert_eq!(fires(&sim), [true, false]);
    follow(&mut sim, &t, Goal::Lay('e', '^'));
    run(&mut sim, 600);
    assert_eq!(fires(&sim), [true, true]);
}

/// Ticks with the walking keys held so.
fn walk(g: &mut Game, ticks: u32, sprint: bool, crouch: bool) {
    g.set_move(1.0, 0.0, false, sprint, crouch);
    g.run_ticks(ticks);
    g.set_move(0.0, 0.0, false, false, false);
    g.run_ticks(2);
}

#[test]
fn running_and_crouching_come_first_and_count_only_when_asked() {
    let mut g = Game::new_tutorial(3);
    assert!(g.opening_text(0).contains("[Shift]"), "{}", g.opening_text(0));
    assert!(g.opening_boxes().is_empty(), "one thing at a time");
    walk(&mut g, 60, false, false);
    walk(&mut g, 60, false, true);
    assert!(g.opening_text(0).contains("[Shift]"), "walking and crouching are no running");
    walk(&mut g, 60, true, false);
    assert!(g.opening_text(0).contains("[C]"), "{}", g.opening_text(0));
    walk(&mut g, 40, false, true);
    assert!(g.opening_text(0).contains("Belts carry"), "{}", g.opening_text(0));
    assert!(!g.opening_boxes().is_empty());
}

#[test]
fn a_torch_goes_to_the_left_hand() {
    let mut g = Game::new_tutorial(3);
    skip_to(&mut g, 10);
    let t = g.sim.tutorial.unwrap();
    assert!(g.sim.world.set_block_anywhere(t.cell('t').unwrap(), TORCH));
    let inv = &mut g.sim.players[0].as_mut().unwrap().inventory;
    add_to_slots(&mut inv.slots, TORCH.into(), 3);
    inv.selected = 4;
    assert!(g.opening_text(0).contains("Take it in hand"), "{}", g.opening_text(0));
    g.act(Action::SelectSlot { slot: 0 });
    g.run_ticks(1);
    assert!(g.opening_text(0).contains("[J]"), "{}", g.opening_text(0));
    assert_eq!(g.guide_target(), "offhand:0");
    g.act(Action::Offhand { swap: true });
    g.run_ticks(1);
    assert!(g.opening_text(0).contains("Off to bed"), "{}", g.opening_text(0));
    // The torch on the wall is gone and the others are in the left hand: how to get them back.
    assert!(g.sim.world.set_block_anywhere(t.cell('t').unwrap(), AIR));
    assert!(g.opening_text(0).contains("in your left hand"), "{}", g.opening_text(0));
    // All used up elsewhere: make more.
    assert!(g.sim.world.set_block_anywhere(t.cell('t').unwrap(), TORCH));
    g.sim.players[0].as_mut().unwrap().inventory.offhand = Default::default();
    assert!(!g.tutorial_to_left_hand() && g.guide_craft() == vec![ItemId::block(TORCH).0]);
}

#[test]
fn an_older_tutorial_is_over_and_the_player_keeps_the_world() {
    let sim = {
        let mut sim = yard();
        sim.tutorial.as_mut().unwrap().done = 4;
        sim
    };
    let t = sim.tutorial.unwrap();
    let mut w = ByteWriter::default();
    t.write_state(&mut w);
    // Course and facts came later, and the rooms had other sizes before 134.
    for (version, gone) in [(131, 5), (132, 2), (133, 2)] {
        let mut r = ByteReader::new(&w.bytes[..w.bytes.len() - gone]);
        r.version = version;
        assert_eq!(Tutorial::read_state(&mut r).map(|t| t.lesson().is_none()), Some(true), "{version}");
    }
    let mut r = ByteReader::new(&w.bytes);
    assert_eq!(Tutorial::read_state(&mut r), Some(t));
    let wrong = Tutorial { done: 7, course: ADVANCED, ..t };
    let mut w = ByteWriter::default();
    wrong.write_state(&mut w);
    assert_eq!(Tutorial::read_state(&mut ByteReader::new(&w.bytes)), None, "a lesson that course doesn't have");
}

/// Playtest, 2026-12-28: a lesson's only machine set down in an open gateway counted as wall and never came up again.
#[test]
fn what_is_set_down_in_an_open_gateway_comes_up_again() {
    let mut sim = yard();
    let t = sim.tutorial.unwrap();
    let gate = t.gate(0);
    assert!(sim.yard_keeps(gate), "a closed gate stays");
    sim.tutorial.as_mut().unwrap().done = 1;
    sim.world.set_block_anywhere(gate, block::SMELTER);
    assert!(!sim.yard_keeps(gate));
    let beside = t.lamps(0)[1] - UP * WALL;
    assert!(sim.yard_keeps(beside) && sim.yard_keeps(gate - UP), "the wall and the ground stay");
    assert!(sim.yard_keeps(t.gate(1)), "and so does the next gate");
}

mod advanced;

/// Lesson 10's first task is a fire; the words for inside a machine only count in the machine they are about.
#[test]
fn another_machine_than_the_tasks_own_is_closed_first() {
    let mut g = Game::new_tutorial(3);
    let lesson = LESSONS.iter().position(|l| l.tasks.iter().any(|t| matches!(t.goal, Goal::Recipe(..)))).unwrap();
    skip_to(&mut g, lesson as u8);
    let t = g.sim.tutorial.unwrap();
    for _ in 0..60 {
        let goal = g.tutorial_task().unwrap().1.goal;
        if let Goal::Recipe(mark, _) = goal {
            let (own, task) = (t.cell(mark).unwrap(), g.tutorial_task().unwrap().1);
            g.set_open_panel("machine", own.x, own.y, own.z);
            assert_eq!(g.opening_text(0), task.open.unwrap().1);
            g.set_open_panel("machine", own.x + 1, own.y, own.z);
            assert!(
                g.opening_text(0).contains("[E]") && g.opening_text(0) != task.open.unwrap().1,
                "{}",
                g.opening_text(0)
            );
            return;
        }
        follow(&mut g.sim, &t, goal);
        g.run_ticks(20);
    }
    panic!("no recipe was asked for");
}
