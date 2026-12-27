use super::*;
use crate::bytes::{ByteReader, ByteWriter};
use crate::daytime::DAY_TICKS;
use crate::sim::{PlayerId, SimEvent};
use crate::Game;

fn new_world() -> Sim {
    let mut sim = Sim::new(1337, 2);
    sim.build_opening();
    sim
}

fn run(sim: &mut Sim, ticks: u64) {
    for _ in 0..ticks {
        sim.step();
        sim.events.clear();
    }
}

/// Runs until the sun waits, and returns the calendar's tick then.
fn to_golden_hour(sim: &mut Sim) -> u64 {
    // Whole days are slow to step one by one, so start in the afternoon.
    sim.tick = DAY_TICKS * 9 / 24;
    for _ in 0..DAY_TICKS / 4 {
        if sim.sun_waits() {
            return sim.cal();
        }
        run(sim, 1);
    }
    panic!("the sun never waited");
}

#[test]
fn the_first_evening_waits_for_a_torch() {
    let mut sim = new_world();
    let at = to_golden_hour(&mut sim);
    assert!(sunlight(at) > 300, "still light");
    run(&mut sim, 600);
    assert_eq!(sim.cal(), at, "the sun stands still while the world runs on");
    assert_eq!(sim.held, 600);
    sim.codex.note(&[SimEvent::Crafted { player: PlayerId(0), item: ItemId::block(TORCH), count: 4 }]);
    run(&mut sim, 1);
    assert_eq!(sim.first_day, FirstDay::Fair);
    let mut waited = 0;
    while !is_dark(sim.cal()) {
        run(&mut sim, 1);
        waited += 1;
    }
    let seconds = waited / u64::from(crate::TICK_RATE);
    assert!((30..150).contains(&seconds), "dusk follows soon after the torch: {seconds} s");
}

#[test]
fn a_working_grid_lets_the_sun_go_too() {
    let mut sim = new_world();
    to_golden_hour(&mut sim);
    sim.quests.mark(FIRST_GRID_CRAFT_ID);
    run(&mut sim, 2);
    assert!(!sim.sun_waits() && sim.first_day == FirstDay::Fair);
}

#[test]
fn a_torch_in_the_morning_leaves_the_day_its_length() {
    let mut sim = new_world();
    sim.codex.note(&[SimEvent::Crafted { player: PlayerId(0), item: ItemId::block(TORCH), count: 4 }]);
    run(&mut sim, 10);
    assert_eq!((sim.held, sim.first_day), (0, FirstDay::Fair));
}

#[test]
fn the_weather_starts_with_the_first_morning() {
    let mut sim = new_world();
    sim.first_day = FirstDay::Fair;
    run(&mut sim, 3);
    assert!(!sim.atmosphere.started(), "calm and fair through the first night");
    sim.tick = DAY_TICKS * 20 / 24;
    while is_dark(sim.cal()) {
        run(&mut sim, 1);
    }
    run(&mut sim, 1);
    assert_eq!(sim.first_day, FirstDay::Over);
    assert!(sim.atmosphere.started());
}

#[test]
fn no_daily_work_falls_on_the_tick_the_sun_waits_at() {
    // Fields and pens do their daily work when the calendar's tick meets a phase; standing on one would repeat it.
    let at = to_golden_hour(&mut new_world()) % DAY_TICKS;
    assert!(at > 10_000, "past the fields' phases, which are their small ids");
    assert!(!at.is_multiple_of(DAY_TICKS / 10), "between the pens' collections");
}

#[test]
fn the_held_day_is_saved_and_older_worlds_have_none() {
    let mut sim = new_world();
    to_golden_hour(&mut sim);
    run(&mut sim, 90);
    let mut w = ByteWriter::default();
    sim.write_state(&mut w);
    let mut back = Sim::new(1337, 2);
    back.read_state(&mut ByteReader::new(&w.bytes)).expect("reads");
    assert_eq!((back.held, back.first_day, back.cal()), (sim.held, FirstDay::Waiting, sim.cal()));
    // Save 130 ended before the two (8 + 1 bytes).
    let old = &w.bytes[..w.bytes.len() - 9];
    let mut r = ByteReader::new(old);
    r.version = 130;
    let mut back = Sim::new(1337, 2);
    back.read_state(&mut r).expect("a save 130 reads whole");
    assert!(r.is_done());
    assert_eq!((back.held, back.first_day), (0, FirstDay::Over));
}

#[test]
fn milestones_are_timed_on_the_play_clock_across_a_save() {
    let mut g = Game::new(7, 2);
    g.run_ticks(30);
    g.skip_time(100.0);
    g.sim.milestones.note(
        g.sim.tick,
        &[SimEvent::Crafted { player: PlayerId(0), item: crate::item::IRON_INGOT, count: 1 }],
        false,
    );
    g.run_ticks(1);
    let splits = |g: &Game| g.milestone_ticks().into_iter().filter(|&t| t >= 0.0).collect::<Vec<_>>();
    assert_eq!(splits(&g), [31.0], "skipped time is not play time");
    let loaded = Game::from_save(&g.save(), 2).expect("loads");
    assert_eq!(splits(&loaded), [31.0]);
}
