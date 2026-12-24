//! A drone turns to look where it flies, at most so fast, and keeps looking there while it hovers.

use super::*;

/// The way a drone of this yaw looks (a mesh's front is +z).
fn looks(yaw: f32) -> Vec3 {
    yawed(f64::from(yaw))[2]
}

#[test]
fn a_drone_turns_to_where_it_flies_and_keeps_looking_there() {
    let mut h = Headings::default();
    for way in [Vec3::new(0.2, 0.0, 0.0), Vec3::new(-0.1, 0.05, 0.1), Vec3::new(0.0, 0.0, -0.2)] {
        let mut last = h.face(Fleet::Cargo, 3, way, 0.0);
        for i in 1..=240 {
            let yaw = h.face(Fleet::Cargo, 3, way, f64::from(i) / 60.0);
            let turned = f64::from(yaw - last).abs();
            assert!(turned <= TURN / 60.0 + 1e-3 || (turned - TAU).abs() < 0.1, "no jump: {last} to {yaw}");
            last = yaw;
        }
        let flat = Vec3::new(way.x, 0.0, way.z);
        assert!((looks(last) - flat * (1.0 / flat.length())).length() < 1e-3, "{way:?}: looks {:?}", looks(last));
        assert_eq!(h.face(Fleet::Cargo, 3, Vec3::new(0.0, 0.1, 0.0), 5.0), last, "hovering");
        h = Headings::default();
    }
}

#[test]
fn a_cargo_drone_shows_its_lamp_only_with_a_load_and_a_parked_one_stands_still() {
    let draw = |time: Option<f64>, loaded| {
        let mut out = Vec::new();
        push_cargo_drone(&mut out, Vec3::ZERO, 0.4, time, loaded);
        out
    };
    let record = crate::factory::INSTANCE_FLOATS;
    assert_eq!(draw(None, true).len(), draw(None, false).len() + record);
    assert_ne!(draw(Some(1.0), false), draw(Some(1.1), false), "its rotors turn");
    assert_eq!(draw(None, false).len(), 6 * record, "body, four rotors, crate");
}
