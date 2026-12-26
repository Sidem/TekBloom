use super::*;
use crate::item::SURVEY_SATELLITE;
use crate::math::IVec3;

#[test]
fn a_burst_draws_a_ring_of_puffs_near_the_eye_and_is_gone_after_its_life() {
    let mut fx = OrbitFx::default();
    fx.burst(Vec3::new(10.0, 0.0, 0.0), 5.0, 1.0);
    let (mut near, mut far, mut late) =
        (smoke::SmokeTrack::default(), smoke::SmokeTrack::default(), smoke::SmokeTrack::default());
    fx.write(&mut near, Vec3::ZERO, 5.5);
    fx.write(&mut far, Vec3::new(DRAW_RANGE + 50.0, 0.0, 0.0), 5.5);
    assert!(!near.out.is_empty() && far.out.is_empty(), "drawn near the eye only");
    fx.write(&mut late, Vec3::ZERO, 5.0 + LIFE + 0.1);
    assert!(late.out.is_empty() && fx.bursts.is_empty(), "forgotten once over");
    for i in 0..MAX_BURSTS + 5 {
        fx.burst(Vec3::ZERO, i as f64, 1.0);
    }
    assert_eq!(fx.bursts.len(), MAX_BURSTS, "the oldest go first");
}

#[test]
fn a_launch_queues_its_toast_and_a_sound_and_a_landing_only_a_sound() {
    let mut g = Game::new(7, 2);
    g.sim.events.push(SimEvent::Launched { pos: IVec3::new(4, 70, 4), item: SURVEY_SATELLITE });
    g.sim.events.push(SimEvent::PodLanded { pos: IVec3::new(40, 70, 4) });
    g.handle_sim_events();
    assert_eq!(g.next_launch(), SURVEY_SATELLITE.0);
    assert_eq!(g.next_launch(), 0, "one toast");
    assert_eq!(g.orbit_fx.bursts.len(), 2, "a burst each");
}

#[test]
fn a_satellite_brought_down_falls_as_a_streak_and_is_told_once() {
    let mut g = Game::new(7, 2);
    let eye = g.body().eye();
    g.launch_satellite_at(eye.x as i32, eye.z as i32);
    let sat = g.sim.factory.orbit.list()[0];
    g.deorbit(sat.launched as f64, sat.from[0], sat.from[1]);
    g.run_ticks(1);
    assert!(g.sim.factory.orbit.list().is_empty());
    assert_eq!((g.next_deorbit(), g.next_deorbit()), (SURVEY_SATELLITE.0, 0), "one toast");
    let at = |s: f64| g.orbit_fx.streaks(eye, g.orbit_fx.falls[0].start + s);
    let (early, late) = (at(1.0), at(FALL_LIFE - 1.0));
    assert_eq!(early.len(), 4 * TAIL);
    assert!(early[1] > late[1], "it sinks towards the horizon");
    assert!(early[3] > HEAT && early[3] > early[7], "the head is the hottest");
    assert!(at(FALL_LIFE + 1.0).is_empty(), "then it is gone");
}
