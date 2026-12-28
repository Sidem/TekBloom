use super::*;
use crate::tests::run_until_ready;

const DT: f64 = 1.0 / 60.0;

/// A new world standing at spawn, with the guide's goal at the copper patch (the opening skipped).
fn at_the_copper_step() -> (Game, IVec3) {
    let mut g = Game::new_normal(1337, 6);
    run_until_ready(&mut g);
    for _ in 0..120 {
        g.update(DT); // the body settles, and the world counts as begun
    }
    let copper = g.starter_copper_patch().expect("copper");
    g.sim.opening.as_mut().expect("an opening").progress = crate::opening::Progress::Over;
    g.set_tracked_quest(6);
    assert_eq!(g.place_to_show(), Some(copper));
    (g, copper)
}

fn frames(g: &mut Game, n: usize) -> usize {
    (0..n)
        .filter(|_| {
            g.update(DT);
            g.glancing()
        })
        .count()
}

#[test]
fn the_camera_shows_a_new_place_once_and_comes_home() {
    let (mut g, copper) = at_the_copper_step();
    let before = (g.body().pos, g.body().yaw, g.body().pitch);
    assert_eq!(frames(&mut g, 60), 0, "not before the host allows it");
    g.set_glance(true);
    let mut nearest = f64::MAX;
    let mut away = 0;
    for _ in 0..720 {
        g.update(DT);
        away += usize::from(g.glancing());
        nearest = nearest.min((g.render_eye - copper.as_vec3()).length());
    }
    let seconds = away as f64 * DT;
    assert!((6.0..=8.0).contains(&seconds), "slow enough to follow: {seconds} s");
    assert!(nearest < BACK + ABOVE + 8.0, "it got there: {nearest}");
    assert!(!g.glancing() && (g.render_eye - g.body().eye()).length() < 0.1, "and home again");
    assert_eq!((g.body().pos, g.body().yaw, g.body().pitch), before, "only the camera moved");
    assert_eq!(frames(&mut g, 120), 0, "each place once");
}

#[test]
fn jump_or_a_click_ends_it_but_not_a_hand_on_the_mouse() {
    for end in 0..5 {
        let (mut g, _) = at_the_copper_step();
        g.set_glance(true);
        while !g.glancing() {
            g.update(DT);
        }
        frames(&mut g, 60);
        let before = (g.body().pos, g.body().yaw);
        match end {
            0 => g.set_move(0.0, 0.0, true, false, false),
            1 => g.set_mining(true),
            2 => g.set_using(true),
            3 => g.set_glance(false),
            _ => {
                g.set_move(1.0, 0.0, false, true, false);
                g.look(0.3, 0.1);
                assert_eq!(frames(&mut g, 60), 60, "it goes on");
                assert_eq!((g.body().pos, g.body().yaw), before, "and the body waits");
                continue;
            }
        }
        assert!(!g.mining && !g.using, "the click does nothing else");
        assert!(frames(&mut g, 60) <= (CUT / DT) as usize + 2, "back at once ({end})");
    }
}

#[test]
fn a_loaded_world_does_not_show_what_was_shown() {
    let (mut g, _) = at_the_copper_step();
    g.sim.tick = OLD_WORLD + 1;
    let mut g = Game::from_save(&g.save(), 6).expect("loads");
    run_until_ready(&mut g);
    g.sim.opening.as_mut().expect("an opening").progress = crate::opening::Progress::Over;
    g.set_tracked_quest(6);
    g.set_glance(true);
    assert_eq!(frames(&mut g, 200), 0);
}

#[test]
fn it_looks_past_leaves_and_stays_home_when_nothing_is_to_be_seen() {
    use crate::block::LEAVES;
    let (mut g, copper) = at_the_copper_step();
    let goal = copper.as_vec3() + Vec3::new(0.5, 0.5, 0.5);
    let from = Vec3::new(1.0, 0.0, 0.0);
    let plain = g.clear_view(goal, from).expect("a view of the copper");
    // A leafy crown right where the camera would rest.
    let c = plain.floor();
    let crown =
        |r: i32| (-r..=r).flat_map(move |x| (-r..=r).flat_map(move |y| (-r..=r).map(move |z| IVec3::new(x, y, z))));
    for d in crown(2) {
        g.sim.world.set_block_anywhere(c + d, LEAVES);
    }
    let other = g.clear_view(goal, from).expect("another side is free");
    assert_ne!(other.floor(), c);
    let line = goal + Vec3::new(0.0, 0.8, 0.0) - other;
    let seen = (0..12).all(|k| {
        let p = other + line * (f64::from(k) / 20.0);
        g.sim.world.block_anywhere_or_generate(p.floor()) == crate::block::AIR
    });
    assert!(seen, "nothing between the camera and the copper");
    // Leaves all around the place.
    for d in crown(6).filter(|d| d.x.abs().max(d.y.abs()).max(d.z.abs()) >= 4) {
        g.sim.world.set_block_anywhere(copper + d, LEAVES);
    }
    assert!(g.clear_view(goal, from).is_none());
    g.set_glance(true);
    assert_eq!(frames(&mut g, 200), 0, "no ride into the leaves");
}

#[test]
fn the_tutorial_ends_with_a_flight_over_the_ores() {
    let mut g = Game::new_tutorial(6);
    // From the last lesson's bed, where a player ends.
    let mut night = g.sim.tutorial.expect("a tutorial");
    night.done = 10;
    let bed = night.cell('B').expect("a bed").as_vec3();
    g.teleport(bed.x + 0.5, bed.y, bed.z + 1.5);
    run_until_ready(&mut g);
    g.set_glance(true);
    frames(&mut g, 10);
    assert!(!g.glancing() && !g.take_tour_end());
    g.sim.tutorial.as_mut().expect("a tutorial").done = 11;
    assert!(g.tutorial_finished());
    let mut shown: Vec<i32> = Vec::new();
    let (mut seconds, mut highest) = (0.0, 0.0f64);
    while !g.take_tour_end() {
        g.update(DT);
        seconds += DT;
        assert!(seconds < 60.0, "it ends");
        highest = highest.max(g.render_eye.y - g.body().eye().y);
        let item = g.glance_shows();
        if item >= 0 && shown.last() != Some(&item) {
            shown.push(item);
        }
    }
    let ores = [crate::block::COAL_ORE, crate::block::IRON_ORE, crate::block::COPPER_ORE];
    for ore in ores.map(|b| i32::from(crate::item::ItemId::block(b).0)) {
        assert!(shown.contains(&ore), "{ore} in {shown:?}");
    }
    assert!((15.0..40.0).contains(&seconds) && highest > 25.0, "{seconds} s, {highest} up, {shown:?}");
    // It stays up there behind the end screen until that closes.
    g.set_glance(false);
    frames(&mut g, 60);
    assert!(g.view_away() && !g.glancing() && !g.take_tour_end());
    g.end_tour();
    frames(&mut g, 240);
    assert_eq!(g.sun_time(), crate::daytime::sun_time(g.sim.cal()), "the world's own sun again");
    // Seen at first light it is morning; an afternoon stays as it is.
    assert_eq!(tour::risen(0.24, 0.0), 0.24);
    assert!((tour::risen(0.24, 1.0) - 0.38).abs() < 1e-9 && tour::risen(0.6, 1.0) == 0.6);
    assert!(!g.view_away() && (g.render_eye - g.body().eye()).length() < 0.1);
}

#[test]
fn the_tour_can_be_skipped_and_never_comes_after_loading() {
    let mut g = Game::new_tutorial(3);
    run_until_ready(&mut g);
    g.set_glance(true);
    frames(&mut g, 10);
    g.sim.tutorial.as_mut().expect("a tutorial").done = 11;
    frames(&mut g, 90);
    g.set_mining(true);
    assert!(g.take_tour_end() && !g.mining);
    let mut back = Game::from_save(&g.save(), 3).expect("loads");
    run_until_ready(&mut back);
    back.set_glance(true);
    frames(&mut back, 60);
    assert!(!back.view_away() && !back.take_tour_end());
    // Without camera rides the end screen comes at once.
    let mut g = Game::new_tutorial(3);
    g.update(DT);
    g.sim.tutorial.as_mut().expect("a tutorial").done = 11;
    g.update(DT);
    g.skip_tour();
    assert!(g.take_tour_end() && !g.take_tour_end());
}

/// Its player has flown over the ores before: the end screen, and no flight.
#[test]
fn the_advanced_tutorial_ends_without_a_flight() {
    let mut g = Game::new_advanced_tutorial(3);
    run_until_ready(&mut g);
    g.set_glance(true);
    frames(&mut g, 10);
    let lessons = g.sim.tutorial.expect("a tutorial").lessons().len() as u8;
    g.sim.tutorial.as_mut().expect("a tutorial").done = lessons;
    frames(&mut g, 5);
    assert!(g.take_tour_end() && !g.take_tour_end() && !g.view_away());
    g.end_tour();
}
