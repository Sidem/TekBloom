//! The advanced course: played through by its tasks, and the parts of it that hang on real hands and screens.

use super::*;
use crate::action::Action;
use crate::block::{COAL_ORE, LIFT, MINER, QUARRY, SMELTER};
use crate::factory::QuarryStatus;
use crate::item::{RED_PACK, SCANNER};
use crate::opening::{PROMPT_BUILD, PROMPT_END, PROMPT_PLACE_COPY, PROMPT_START};
use crate::research::ids::ORE_SCANNING;

/// The advanced yard as a game, with lesson `lesson` at hand.
fn at_lesson(lesson: u8) -> Game {
    let mut g = Game::new_advanced_tutorial(3);
    g.sim.factory.by_hand = true;
    g.sim.tutorial.as_mut().unwrap().done = lesson;
    let t = g.sim.tutorial.unwrap();
    g.sim.power_lesson(&t);
    let at = t.in_room(usize::from(lesson), 0, 1, 1);
    g.teleport(f64::from(at.x) + 0.5, f64::from(at.y), f64::from(at.z) + 0.5);
    crate::tests::run_until_ready(&mut g);
    g
}

/// Opens a screen of the host for a moment.
fn look_at(g: &mut Game, panel: &str) {
    g.set_open_panel(panel, 0, 0, 0);
    g.run_ticks(2);
}

/// Looks at the block `at`, `up` of its height, and returns what is aimed at.
fn aim(g: &mut Game, at: IVec3, up: f64) -> Option<IVec3> {
    let d = at.as_vec3() + Vec3::new(0.5, up, 0.5) - g.body().eye();
    g.set_look(d.x.atan2(-d.z), (d.y / d.length()).asin());
    g.update(1.0 / 60.0);
    g.target.map(|h| h.block)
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
    assert!(g.prospect.records.first() == Some(&i32::from(COAL_ORE)), "the vein of the next lesson is the nearest");
    look_at(&mut g, "map");
    assert_eq!(goal(&g), Goal::Do(Fact::Pinned));
    assert_eq!(g.guide_target(), "map-pins:0");
    assert!(g.opening_text(0).contains("under the map"), "{}", g.opening_text(0));
    g.map_pinned();
    g.run_ticks(2);
    assert_eq!(g.sim.tutorial.unwrap().seen & Fact::Pinned.bit(), Fact::Pinned.bit());
}

/// One generator is not enough for the two smelters, two are; and that is what the tabs of the analytics are for.
#[test]
fn the_power_lesson_starts_short_of_power() {
    let mut g = at_lesson(3);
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
    assert_eq!(goal(&g), Goal::Do(Fact::ReadShort));
    assert_eq!(g.guide_target(), "power-left:0");
    assert!(g.guide_note().contains("80 kW") && g.guide_note().contains("makes 60"));
    // Another tab leads back to this one, and only what was read counts.
    look_at(&mut g, "stats-machines");
    assert_eq!((g.guide_target().as_str(), g.guide_note().as_str()), ("stats-power:0", ""));
    assert!(g.opening_text(0).contains("Open the Power tab"), "{}", g.opening_text(0));
    look_at(&mut g, "stats-power");
    g.guide_read();
    g.run_ticks(2);
    assert!(matches!(goal(&g), Goal::Hold(..)));
    look_at(&mut g, "");
    assert!(!g.opening_boxes().is_empty());
}

/// The Power tab of a later lesson shows that lesson's trouble, not a room behind that ran out of coal.
#[test]
fn the_rooms_behind_keep_their_power() {
    let mut g = at_lesson(3);
    let t = g.sim.tutorial.unwrap();
    let generator = t.cell('G').unwrap();
    let pole = t.cell('P').unwrap();
    g.sim.tutorial.as_mut().unwrap().done = 4;
    g.run_ticks(60 * 5);
    if let Some(slots) = g.sim.factory.panel(generator) {
        assert!(slots.fire > 0);
    }
    g.run_ticks(60 * 240);
    let grids = g.sim.factory.power_grids();
    assert!(grids.iter().any(|r| r.key == pole && r.capacity > 0), "still burning after four minutes");
}

/// Lines at work stay at work while the player looks around.
#[test]
fn the_idle_machine_is_the_only_one() {
    let mut g = at_lesson(4);
    g.run_ticks(60 * 150);
    let mut waiting = Vec::new();
    g.sim.factory.samples(|_, pos, s| waiting.extend(s.filter(|s| s.work == 0).map(|_| pos)));
    let t = g.sim.tutorial.unwrap();
    let near = |p: &IVec3| t.cells('C').contains(p);
    let gap = t.cells('a')[0];
    let waiting: Vec<IVec3> = waiting.into_iter().filter(near).collect();
    assert_eq!(waiting.len(), 1);
    assert_eq!(waiting[0], gap + DIRS[usize::from(t.facing('>'))] * 2);
    // The list the player is shown has it, the slowest of its kind, under the name the ring looks for.
    look_at(&mut g, "stats-machines");
    assert_eq!(goal(&g), Goal::Do(Fact::ReadHeld));
    let kind = i32::from(ItemId::block(block::CONSTRUCTOR).0);
    let worst = g.analytics_worst_machines(10);
    let first = worst.chunks(6).find(|m| m[3] == kind).expect("in the list");
    assert_eq!((&first[..3], first[4]), (&[waiting[0].x, waiting[0].y, waiting[0].z][..], 0));
    assert_eq!(g.guide_target(), format!("slowest:{kind}"));
    assert!(g.guide_note().contains("waiting for input"));
}

/// Presses and lets go of Z on the ground of the cell `at`, standing two cells to its near side.
fn press_corner(g: &mut Game, t: &Tutorial, at: IVec3) {
    let stand = at - DIRS[usize::from(t.dir)] * 2;
    g.teleport(f64::from(stand.x) + 0.5, f64::from(stand.y), f64::from(stand.z) + 0.5);
    assert_eq!(aim(g, at - UP, 1.0), Some(at - UP));
    g.mark_blueprint_corner(false);
    g.set_marking(false);
    g.update(1.0 / 60.0);
    g.run_ticks(3);
}

/// Copying, planning and building with the keys the lesson names, at the places it shows.
#[test]
fn the_blueprint_lesson_works_with_real_hands() {
    let mut g = at_lesson(5);
    let t = g.sim.tutorial.unwrap();
    let hold = goal(&g);
    follow(&mut g.sim, &t, hold);
    g.run_ticks(2);
    assert!(g.opening_text(0).contains("[B]"));
    assert_eq!(g.toggle_ghost_mode(), "", "ghost mode is open here");
    g.run_ticks(2);
    assert_eq!(goal(&g), Goal::Do(Fact::Corner));
    let (start, end) = (t.cell('b').unwrap(), t.cell('e').unwrap());
    assert_eq!(g.opening_prompt(), Some((start, PROMPT_START)));
    press_corner(&mut g, &t, start);
    assert_eq!(goal(&g), Goal::Do(Fact::Copied));
    assert_eq!(g.opening_prompt(), Some((end, PROMPT_END)));
    // Ended too early: a copy of a part of the line doesn't count, and the words lead back to the start.
    press_corner(&mut g, &t, t.cell('F').unwrap() - DIRS[usize::from(t.dir)]);
    assert_eq!(goal(&g), Goal::Do(Fact::Copied), "only a part");
    press_corner(&mut g, &t, start);
    if g.library.corner.is_none() {
        assert_eq!(g.opening_prompt(), Some((start, PROMPT_START)));
        assert!(g.opening_text(0).contains("from the start"), "{}", g.opening_text(0));
        press_corner(&mut g, &t, start);
    }
    // From the other end it works as well.
    press_corner(&mut g, &t, end);
    assert_eq!(g.ghost_stage(), 3, "in hand");
    let copy = &g.library.list[g.library.held.unwrap()];
    assert_eq!(copy.entries.len(), 5, "the whole line and nothing else");
    g.run_ticks(2);
    assert_eq!(goal(&g), Goal::Do(Fact::Planned));
    // Ghost mode left and entered again: the words lead back.
    g.toggle_ghost_mode();
    assert!(g.opening_text(0).contains("You left ghost mode"), "{}", g.opening_text(0));
    g.toggle_ghost_mode();
    if g.library.held.is_none() {
        g.blueprint_hold(0);
    }
    let (spot, kind) = g.opening_prompt().expect("where it goes");
    assert_eq!(kind, PROMPT_PLACE_COPY);
    let ground = spot - UP;
    let stand = spot - DIRS[usize::from(t.dir)] * 2;
    g.teleport(f64::from(stand.x) + 0.5, f64::from(stand.y), f64::from(stand.z) + 0.5);
    assert_eq!(aim(&mut g, ground, 1.0), Some(ground));
    g.set_using(true);
    g.update(1.0 / 60.0);
    g.set_using(false);
    g.run_ticks(3);
    assert_eq!(goal(&g), Goal::Another(SMELTER), "{} ghosts", g.sim.ghosts.len());
    let plans: Vec<IVec3> = g.sim.ghosts.iter().map(|p| p.pos).collect();
    assert_eq!(plans.len(), 5);
    assert!(plans.iter().all(|p| t.cells('n').contains(p)), "right in the outline");
    assert_eq!(g.opening_prompt().map(|p| p.1), Some(PROMPT_BUILD));
    plans.iter().for_each(|&pos| g.act(Action::BuildGhost { pos }));
    g.run_ticks(3);
    assert_eq!(goal(&g), Goal::Do(Fact::Library), "the box's parts are enough for it: {}", g.opening_text(0));
    look_at(&mut g, "blueprints");
    assert_eq!(goal(&g), Goal::Do(Fact::GhostsOff));
    assert_eq!(g.guide_target(), "", "the library lies over the keys");
    assert!(g.opening_text(0).contains("Close this"));
    g.set_open_panel("", 0, 0, 0);
    assert_eq!(g.guide_target(), "ghost-keys:0");
    g.run_ticks(2 * LOOK as u32);
    assert!(!g.tutorial_finished(), "not before the player left");
    g.toggle_ghost_mode();
    assert_eq!(g.guide_target(), "");
    g.run_ticks(2 * LOOK as u32);
    assert!(g.tutorial_finished());
    assert_eq!(g.opening_head(), "All lessons done");
}

const MINE: u8 = 2;

/// The mine's lesson played by its tasks up to the one `until` says.
fn mined_until(until: fn(Goal) -> bool) -> (Game, Tutorial) {
    let mut g = at_lesson(MINE);
    let t = g.sim.tutorial.unwrap();
    for _ in 0..200 {
        let now = goal(&g);
        if until(now) {
            return (g, t);
        }
        follow(&mut g.sim, &t, now);
        g.run_ticks(30);
    }
    panic!("stuck at {:?}", goal(&g));
}

#[test]
fn the_mine_lies_on_a_real_vein_and_the_scanner_marks_it() {
    let mut g = at_lesson(MINE);
    let t = g.sim.tutorial.unwrap();
    let ore = t.cell('y').unwrap() - UP;
    assert_eq!(ore, mine::VEIN);
    let vein = owner_of(&mut g.sim.world, ore).expect("a deposit");
    assert_eq!((vein.ore(), vein.key.tier), (COAL_ORE, crate::deposits::Tier::Vein));
    assert_eq!(goal(&g), Goal::Do(Fact::Marked));
    // Another deposit marked is not this one; its own middle, as the scan gives it, is.
    g.deposit_marked(ore.x + 30, ore.y, ore.z);
    g.run_ticks(2);
    assert_eq!(goal(&g), Goal::Do(Fact::Marked));
    let inv = &mut g.sim.players[0].as_mut().unwrap().inventory;
    inv.offhand = crate::inventory::Stack { item: SCANNER, count: 1 };
    g.set_left_using(true);
    g.run_ticks(3);
    g.set_left_using(false);
    // What U goes to first, as `scan-echo.ts` picks it: the nearest that is no outcrop.
    let (o, all) = (g.prospect_origin(), g.prospect_records());
    let deep = all.chunks(g.prospect_fields() as usize).filter(|r| r[1] != crate::deposits::Tier::Outcrop as i32);
    let r = deep.min_by_key(|r| r[2] * r[2] + r[3] * r[3]).expect("a vein in range");
    let middle = IVec3::new(o[0] + r[2], o[1] - r[4], o[2] + r[3]);
    assert_eq!((r[0], r[1]), (i32::from(COAL_ORE), crate::deposits::Tier::Vein as i32));
    g.deposit_marked(middle.x, middle.y, middle.z);
    g.run_ticks(2);
    assert_eq!(goal(&g), Goal::Hold(QUARRY.into(), 1));
}

/// Wired up before it is set, or set down elsewhere, it would dig up the yard.
#[test]
fn a_quarry_only_digs_as_the_lesson_asks() {
    let (mut g, t) = mined_until(|goal| matches!(goal, Goal::Pit(_)));
    let q = t.cell('q').unwrap();
    g.sim.factory.connect(t.cell('P').unwrap(), q);
    g.run_ticks(300);
    let quarry = |g: &Game| {
        let q = g.sim.factory.quarry(q).unwrap();
        (q.status, q.dug)
    };
    assert_eq!(quarry(&g), (QuarryStatus::Paused, 0));
    // The console, ringed one choice after the other.
    g.set_open_panel("quarry", q.x, q.y, q.z);
    assert!(g.opening_text(0).contains("Haul ramp"), "{}", g.opening_text(0));
    assert_eq!(g.guide_target(), "quarry-mode:2");
    g.set_quarry(q.x, q.y, q.z, 7, 16, false, 2);
    g.run_ticks(1);
    assert_eq!(g.guide_target(), "quarry-width:0");
    g.set_quarry(q.x, q.y, q.z, 5, 16, false, 2);
    g.run_ticks(1);
    assert_eq!(g.guide_target(), "quarry-depth:0");
    g.set_quarry(q.x, q.y, q.z, 5, 5, true, 2);
    g.run_ticks(120);
    assert_eq!(goal(&g), Goal::Dug);
    assert!(g.opening_boxes().is_empty(), "nothing to place while it digs");
    let (status, dug) = quarry(&g);
    assert!(status == QuarryStatus::Digging && dug > 0, "{status:?} {dug}");
}

#[test]
fn the_pit_is_open_and_what_is_set_down_in_it_comes_up_again() {
    let (mut g, t) = mined_until(|goal| matches!(goal, Goal::Set('y', _)));
    let floor = t.cell('y').unwrap();
    assert_eq!(g.sim.world.block_anywhere(floor - UP), Some(COAL_ORE), "the ore is left");
    assert!(g.sim.yard_keeps(floor - UP), "and stays");
    let beside = floor + DIRS[usize::from(t.facing('<'))];
    g.sim.apply(
        ME,
        Action::PlaceBlock { pos: beside, slot: slot_of(&g.sim, MINER.into()), facing: 0, against: beside - UP },
    );
    assert!(!g.sim.yard_keeps(beside));
    g.sim.apply(ME, Action::BreakBlock { pos: beside });
    assert_eq!(g.sim.world.block_anywhere(beside), Some(AIR));
    // The quarry taken away: the pit is there, so nobody is asked to dig it again.
    g.sim.apply(ME, Action::BreakBlock { pos: t.cell('q').unwrap() });
    assert!(matches!(goal(&g), Goal::Set('y', _)), "{:?}", goal(&g));
}

/// Stands on the pit's floor beside the lifts' foot, belts in hand.
fn at_the_lifts() -> (Game, Tutorial, Vec<IVec3>) {
    let (mut g, t) = mined_until(|goal| matches!(goal, Goal::Climb(..)));
    let foot = t.cell('j').unwrap();
    let stand = foot + DIRS[usize::from(t.facing('<'))];
    g.teleport(f64::from(stand.x) + 0.5, f64::from(stand.y), f64::from(stand.z) + 0.5);
    take_in_hand(&mut g, BELT);
    assert_eq!(g.opening_prompt(), Some((foot, PROMPT_DRAG)));
    (g, t, t.cells('u'))
}

fn take_in_hand(g: &mut Game, b: BlockId) {
    let slot = slot_of(&g.sim, b.into());
    g.act(Action::SelectSlot { slot });
    g.run_ticks(2);
}

/// Looks at the middle of the wall's face behind the cell `c`, `up` of its height.
fn face_wall(g: &mut Game, c: IVec3, ahead: IVec3, up: f64) {
    let d = c.as_vec3() + Vec3::new(0.5, up, 0.5) + ahead.as_vec3() * 0.5 - g.body().eye();
    g.set_look(d.x.atan2(-d.z), (d.y / d.length()).asin());
    g.update(1.0 / 60.0);
}

/// Holds the right button on the ground under `from` and lets go with the view `to` somewhere.
fn drag(g: &mut Game, from: IVec3, to: impl Fn(&mut Game)) {
    assert_eq!(aim(g, from - UP, 1.0), Some(from - UP));
    g.set_using(true);
    g.run_ticks(2);
    to(g);
    g.run_ticks(20);
    g.set_using(false);
    g.run_ticks(20);
}

fn lifts(g: &Game, column: &[IVec3]) -> usize {
    column.iter().filter(|&&c| g.sim.world.block_anywhere(c) == Some(LIFT)).count()
}

/// The drag the lesson describes, with real hands: from the floor beside the miner up to the edge of the wall, then
/// along the ground to the box.
#[test]
fn the_lifts_go_up_the_wall_in_one_drag() {
    let (mut g, t, column) = at_the_lifts();
    let ahead = DIRS[usize::from(t.facing('^'))];
    drag(&mut g, t.cell('j').unwrap(), |g| face_wall(g, column[4], ahead, 0.8));
    assert_eq!(lifts(&g, &column), 5);
    let line = t.line('t', '>');
    if goal(&g) == Goal::Lay('t', '>') {
        let stand = line[0] - DIRS[usize::from(t.facing('>'))] * 2;
        g.teleport(f64::from(stand.x) + 0.5, f64::from(stand.y), f64::from(stand.z) + 0.5);
        let gap = g.opening_prompt().expect("the first gap").0;
        drag(&mut g, gap, |g| assert!(aim(g, line[2] - UP, 1.0).is_some()));
    }
    assert_eq!(goal(&g), Goal::Get('O', COAL_ORE.into(), 1), "{}", g.opening_text(0));
    g.run_ticks(60 * 30);
    assert_eq!(g.sim.tutorial.unwrap().done, MINE + 1, "the coal comes up");
}

/// Let go below the edge, and with a belt put where a lift belongs, the words lead on.
#[test]
fn lifts_that_end_too_low_are_finished_one_by_one() {
    let (mut g, t, column) = at_the_lifts();
    let ahead = DIRS[usize::from(t.facing('^'))];
    drag(&mut g, t.cell('j').unwrap(), |g| face_wall(g, column[2], ahead, 0.5));
    let built = lifts(&g, &column);
    assert!((1..5).contains(&built), "{built}");
    assert!(
        g.opening_text(0).contains("Take it in hand") && g.opening_text(0).contains("Lift"),
        "{}",
        g.opening_text(0)
    );
    let next = column[built];
    g.sim.apply(
        ME,
        Action::PlaceBlock { pos: next, slot: slot_of(&g.sim, BELT.into()), facing: 0, against: next + ahead },
    );
    assert_eq!(g.opening_prompt(), Some((next, PROMPT_HOLD_LEFT)), "{}", g.opening_text(0));
    g.sim.apply(ME, Action::BreakBlock { pos: next });
    take_in_hand(&mut g, LIFT);
    assert!(g.opening_text(0).contains("end too low"), "{}", g.opening_text(0));
    for &cell in &column[built..] {
        assert_eq!(g.opening_prompt(), Some((cell, PROMPT_RIGHT_CLICK)));
        // Climbed as far as the lifts go, looking at the wall.
        let on = cell - UP;
        g.teleport(f64::from(on.x) + 0.5, f64::from(on.y), f64::from(on.z) + 0.5);
        face_wall(&mut g, cell, ahead, 0.5);
        g.set_using(true);
        g.run_ticks(2);
        g.set_using(false);
        g.run_ticks(20);
        assert!(g.sim.world.block_anywhere(cell) == Some(LIFT), "{cell:?}: {}", g.opening_text(0));
    }
    assert_eq!(goal(&g), Goal::Lay('t', '>'), "{}", g.opening_text(0));
}
