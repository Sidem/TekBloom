//! The switch reads from its shape: closed arms touch over the middle, open ones leave a wide gap and stay in the cell.

use super::*;
use crate::factory::INSTANCE_FLOATS;

/// The corners of the arm on `side`, from the cell's middle.
fn arm(side: f64, closed: bool) -> Vec<Vec3> {
    let m = sculta::variant(POWER_BREAKER, "arm", 0).expect("an authored arm");
    let axes = arm_axes(side, closed);
    let mut out = Vec::new();
    for k in 0..8 {
        let at = [0, 1, 2].map(|i| m.centre[i] + f64::from(m.size[i]) * if k >> i & 1 == 0 { -0.5 } else { 0.5 });
        let turned = axes[0] * at[0] + axes[1] * at[1] + axes[2] * at[2];
        out.push(Vec3::new(side * AXLE.0, AXLE.1, 0.0) + turned);
    }
    out
}

#[test]
fn closed_arms_meet_over_the_middle_and_open_ones_leave_a_gap_inside_the_cell() {
    // How near the middle each arm comes, on its own side of it.
    let reach = |side: f64, closed| arm(side, closed).iter().map(|p| p.x * side).fold(f64::MAX, f64::min);
    for side in [-1.0, 1.0] {
        assert!((0.0..0.01).contains(&reach(side, true)), "closed: {}", reach(side, true));
        assert!(reach(side, false) > 0.1, "open: {}", reach(side, false));
        for closed in [true, false] {
            for p in arm(side, closed) {
                assert!(p.x.abs() <= 0.5 && p.y.abs() <= 0.56 && p.z.abs() <= 0.5, "{p:?} leaves the cell");
            }
        }
    }
}

#[test]
fn every_arms_axes_are_right_handed() {
    for side in [-1.0, 1.0] {
        for closed in [true, false] {
            let [x, y, z] = arm_axes(side, closed);
            let cross = Vec3::new(x.y * y.z - x.z * y.y, x.z * y.x - x.x * y.z, x.x * y.y - x.y * y.x);
            assert!((cross - z).length() < 1e-9, "side {side} closed {closed}: a mirrored mesh shows its inside");
        }
    }
}

#[test]
fn the_switch_and_its_channel_change_only_what_is_drawn_every_frame() {
    let draw = |closed, channel| {
        let mut out = Vec::new();
        draw_dynamic(&mut out, Vec3::ZERO, closed, channel);
        out
    };
    assert_ne!(draw(true, 0), draw(false, 0));
    assert_eq!(draw(true, 0).len(), 3 * INSTANCE_FLOATS, "two arms and the lights");
    assert_eq!(draw(true, 4).len(), 5 * INSTANCE_FLOATS, "and a plate front and back");
}
