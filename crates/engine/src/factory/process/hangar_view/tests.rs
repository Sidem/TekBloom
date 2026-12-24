//! The port's deck: screens fold without leaving the port or turning inside out, and as many drones wait as are home.

use super::*;
use crate::item::DRONE;
use crate::math::IVec3;
use crate::world::World;

fn port(tier: u8, dir: u8) -> Factory {
    let mut f = Factory::default();
    let at = IVec3::new(0, 3, 4);
    f.place(&mut World::new(1, 2), DRONE_PORT, at, dir, at, tier);
    f
}

/// The middles of the drones waiting at the port of `f`, from the port's own middle.
fn parked(f: &Factory) -> Vec<(Vec3, bool)> {
    let p = &f.processors[0];
    let middle = p.pos.as_vec3() + Vec3::new(0.5, 0.5, 0.5) + p.footprint().centre(p.dir);
    let mut out = Vec::new();
    f.parked_drones(|_| true, |at, _, cargo| out.push((at - middle, cargo)));
    out
}

#[test]
fn screens_lean_in_when_shut_and_stand_when_open_with_right_handed_axes() {
    let tip = |k, open| {
        let (foot, axes) = screen(k, open);
        let [x, y, z] = axes;
        let cross = Vec3::new(x.y * y.z - x.z * y.y, x.z * y.x - x.x * y.z, x.x * y.y - x.y * y.x);
        assert!((cross - z).length() < 1e-9, "screen {k}: a mirrored mesh shows its inside");
        let high = foot + y * 0.72;
        (high.x * high.x + high.z * high.z).sqrt()
    };
    for k in 0..SCREENS {
        assert!(tip(k, 0.0) < 0.95, "screen {k} shut");
        assert!((1.3..1.55).contains(&tip(k, 1.0)), "screen {k} open");
    }
}

#[test]
fn as_many_drones_wait_as_are_home_and_there_is_room_for() {
    for tier in 0..5 {
        for dir in 0..4 {
            let mut f = port(tier, dir);
            assert!(parked(&f).is_empty());
            f.processors[0].input.add(DRONE, 3);
            assert_eq!(parked(&f).len(), 3);
            f.processors[0].input.add(DRONE, 40);
            let all = parked(&f);
            assert_eq!(all.len(), BERTHS[usize::from(tier)].len());
            for (i, (a, cargo)) in all.iter().enumerate() {
                assert!(!cargo && a.x.abs() < 1.0 && a.z.abs() < 1.0 && a.y > DECK, "{a:?} is on the deck");
                assert!(all[..i].iter().all(|(b, _)| (*a - *b).length() > 0.7), "Mk{}: two drones touch", tier + 1);
            }
        }
    }
}

#[test]
fn cargo_drones_stand_on_their_crates() {
    let mut f = port(1, 0);
    f.processors[0].input.add(CARGO_DRONE, 1);
    let all = parked(&f);
    assert!(all[0].1 && all[0].0.y - 0.47 >= DECK, "the crate's foot is on the deck: {:?}", all[0]);
}

#[test]
fn the_port_opens_step_by_step_and_a_dish_stands_still_without_power() {
    let f = port(4, 0);
    let p = &f.processors[0];
    let go = |goal: f64| move |v: f64, dt: f64| v + (goal - v).clamp(-UNFOLD * dt, UNFOLD * dt);
    p.eased(10.0, go(0.0));
    let first = p.eased(10.05, go(1.0));
    assert!(first > 0.0 && first < 0.1, "{first}");
    assert!(p.eased(99.0, go(1.0)) - first <= UNFOLD * MAX_STEP + 1e-6, "a long gap is one short step");

    let f = port(2, 0);
    let draw = |time| {
        let mut out = Vec::new();
        draw_port(&f.processors[0], &mut out, Vec3::ZERO, 0.0, time);
        out
    };
    assert_eq!(draw(1.0), draw(1.05));
}
