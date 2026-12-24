//! The frames stay right-handed and agree with the machine's own coordinates (`model::local_sc`).

use super::super::model::local_sc;
use super::*;

fn cross(a: Vec3, b: Vec3) -> Vec3 {
    Vec3::new(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x)
}

#[test]
fn every_turn_keeps_a_frame_right_handed() {
    for dir in 0..4 {
        for k in 0..12 {
            let angle = f64::from(k) * 0.55 - 3.0;
            for f in [
                axes(dir),
                about_y(axes(dir), angle),
                about_x(axes(dir), angle),
                about_x(about_y(axes(dir), angle), 0.7),
            ] {
                assert!((cross(f[0], f[1]) - f[2]).length() < 1e-9, "heading {dir}, angle {angle}");
            }
        }
    }
}

#[test]
fn a_machines_axes_are_its_model_frame() {
    for dir in 0..4u8 {
        let (s, c) = DIR_SC[usize::from(dir)];
        let at = [0.3, -0.2, 0.7];
        assert!((point(axes(dir), at) - local_sc(Vec3::new(0.0, 0.0, 0.0), s, c, at)).length() < 1e-12);
    }
}
