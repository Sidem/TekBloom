//! A sensor's face: the lamp and needle follow its state, only the mode changes what is cached, and it stays in its cell.

use super::*;
use crate::factory::sensor::{SensorConfig, StatKind};
use crate::factory::INSTANCE_FLOATS;
use crate::math::IVec3;

fn sensor(op: LogicOp, stat: StatKind) -> Sensor {
    let mut s = Sensor::new(IVec3::ZERO, 0);
    s.apply_config(SensorConfig { op, stat, ..s.config() });
    s
}

fn drawn(s: &Sensor, rel: Vec3) -> (Vec<f32>, Vec<f32>) {
    let (mut fixed, mut live) = (Vec::new(), Vec::new());
    s.write_static(&mut fixed, rel);
    s.write_dynamic(&mut live, rel);
    (fixed, live)
}

#[test]
fn on_and_off_change_only_what_is_drawn_every_frame_at_any_distance() {
    for rel in [Vec3::ZERO, Vec3::new(120.0, 0.0, 0.0)] {
        let mut s = sensor(LogicOp::And, StatKind::Auto);
        let on = drawn(&s, rel);
        s.on = false;
        let off = drawn(&s, rel);
        assert_eq!(on.0, off.0);
        assert_ne!(on.1, off.1);
    }
    let far = drawn(&sensor(LogicOp::Switch, StatKind::Auto), Vec3::new(120.0, 0.0, 0.0));
    assert_eq!(far.1.len(), INSTANCE_FLOATS, "far away only the lamp");
}

#[test]
fn a_switch_has_a_lever_and_a_sender_a_mast() {
    let parts = |s: &Sensor| drawn(s, Vec3::ZERO).1.len() / INSTANCE_FLOATS;
    let mut s = sensor(LogicOp::Or, StatKind::Auto);
    assert_eq!(parts(&s), 3, "the lamp and a needle a side");
    s.out_ch = 4;
    assert_eq!(parts(&s), 5, "a mast and its ball");
    s.op = LogicOp::Switch;
    assert_eq!(parts(&s), 6, "a lever");
}

#[test]
fn the_needle_goes_from_low_on_the_left_to_high_on_the_right_of_both_readers() {
    let mut s = sensor(LogicOp::Threshold, StatKind::Temperature);
    let mut last = -1.0;
    for v in [-40, -30, 0, 50, 90] {
        s.last_val = Some(v);
        let share = s.reading();
        assert!(share >= last && (0.0..=1.0).contains(&share), "{v} degrees at {share}");
        last = share;
        for side in [-1.0, 1.0] {
            let [x, y, z] = s.needle_axes(side).map(|[x, y, z]| Vec3::new(x, y, z));
            // The reader's right: +x from the back (+z), -x from the front.
            assert!((y.x * side - ((share * 2.0 - 1.0) * SWING).sin()).abs() < 1e-9);
            let cross = Vec3::new(x.y * y.z - x.z * y.y, x.z * y.x - x.x * y.z, x.x * y.y - x.y * y.x);
            assert!((cross - z).length() < 1e-9, "a mirrored mesh shows its inside");
        }
    }
    assert_eq!(last, 1.0);
}

#[test]
fn a_timers_needle_runs_through_its_round() {
    let mut s = sensor(LogicOp::Timer, StatKind::Auto);
    (s.on_at, s.off_at, s.last_val) = (6, 2, Some(4));
    assert_eq!(s.reading(), 0.5);
}
