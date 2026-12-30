use super::*;

fn drawn(g: &mut Game, dt: f64) -> Vec<[f32; 3]> {
    g.instances.clear();
    g.write_cheers(dt, Vec3::ZERO);
    g.instances.chunks(INSTANCE_FLOATS).map(|r| [r[0], r[1], r[2]]).collect()
}

#[test]
fn a_cheer_goes_up_comes_down_and_is_told_once() {
    let mut g = Game::new(7, 2);
    assert_eq!(g.take_cheer(), 0);
    g.cheer(&[IVec3::new(10, 5, 10)], WON);
    assert_eq!((g.take_cheer(), g.take_cheer()), (WON, 0));
    let top = |p: &[[f32; 3]]| p.iter().map(|p| p[1]).fold(f32::MIN, f32::max);
    let early = drawn(&mut g, 0.1);
    assert_eq!(early.len(), PIECES as usize);
    let high = drawn(&mut g, 0.9);
    assert!(top(&high) > top(&early) + 1.0, "it rises");
    let late = drawn(&mut g, 3.0);
    assert!(top(&late) < top(&high), "and sinks");
    let near = |p: &[f32; 3]| (p[0] - 10.5).hypot(p[2] - 10.5) < 4.0 && p[1] >= 5.0;
    assert!(late.iter().all(near), "none falls through the ground or flies off");
    assert!(drawn(&mut g, 1.0).is_empty());
}

#[test]
fn a_cheer_waits_behind_an_open_screen() {
    let mut g = Game::new(7, 2);
    g.set_open_panel("stats-power", 0, 0, 0);
    assert!(g.open_panel.is_some());
    g.cheer(&[IVec3::new(0, 5, 0)], WON);
    assert_eq!((g.take_cheer(), drawn(&mut g, 9.0).len()), (0, 0));
    g.set_open_panel("", 0, 0, 0);
    assert_eq!((g.take_cheer(), drawn(&mut g, 0.1).len()), (WON, PIECES as usize));
}

#[test]
fn a_room_done_is_seen_wherever_the_player_looks() {
    let mut g = Game::new(7, 2);
    g.set_look(0.0, -0.4);
    let feet = g.body().pos;
    let far = IVec3::new(900, 5, 900);
    g.room_done(far, [far; 2], true);
    let ahead: Vec<Vec3> = g.cheers.list.iter().map(|b| b.foot - feet).filter(|d| d.length() < 9.0).collect();
    assert_eq!(ahead.len(), 3, "a wave each");
    assert!(ahead.iter().all(|d| d.z < -4.0 && d.x.abs() < 1.5), "in front: {ahead:?}");
    assert!(g.cheers.list.len() <= MOST);
}

#[test]
fn the_last_one_is_bigger_and_there_is_an_end_to_it() {
    let mut g = Game::new(7, 2);
    let spot = IVec3::new(0, 5, 0);
    g.cheer(&[spot], WON);
    g.cheer(&[spot], WON_ALL);
    assert_eq!(g.take_cheer(), WON_ALL, "the bigger news");
    let first = drawn(&mut g, 0.1).len();
    assert!(drawn(&mut g, 2.0 * WAVE).len() > first, "it comes in waves");
    (0..20).for_each(|_| g.cheer(&[spot], WON));
    assert_eq!(g.cheers.list.len(), MOST);
}
