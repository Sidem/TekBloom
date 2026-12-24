//! Every tier's crane holds together wherever its patch sends the head: its meshes are as long as `RIGS` says, its rams
//! and telescoping stages never come apart or stick out, and its ropes and rams end on their pins.

use super::*;
use crate::factory::render::{INSTANCE_FLOATS, MESH_SHIFT};

/// Wrists over the whole patch: from beside the pivot to the farthest cell, from a laid stem's height to a high swing.
fn wrists(tier: u8) -> impl Iterator<Item = Vec3> {
    let far = reach(tier);
    (1..=60).flat_map(move |i| (0..20).map(move |j| (i, j))).filter_map(move |(i, j)| {
        let (d, y) = (far * f64::from(i) / 60.0, -0.1 + 0.18 * f64::from(j));
        // It only swings high well inside the patch.
        (y < 2.2 || d < far * 0.8).then(|| Vec3::new(0.0, y, d))
    })
}

fn long(name: &str, tier: u8) -> f64 {
    let m = sculta::variant(FORESTER, name, tier).unwrap();
    m.centre[1] + f64::from(m.size[1]) / 2.0
}

#[test]
fn the_meshes_are_as_long_as_the_rigs_say() {
    assert_eq!(RIGS.len(), SIZES.len());
    for (tier, rig) in (0..).zip(&RIGS) {
        for (name, want) in [("boom", rig.boom), ("stick", rig.stick), ("inner", rig.stage), ("outer", rig.stage)] {
            let got = long(name, tier);
            assert!((got - want).abs() < 0.12, "Mk{} {name} is {got} long, not {want}", tier + 1);
        }
        // In proportion to the patch.
        assert!((rig.boom / reach(tier) - 0.32).abs() < 0.02, "Mk{}", tier + 1);
    }
}

#[test]
fn the_stick_and_its_stages_stay_joined_at_every_reach() {
    for (tier, rig) in (0..).zip(&RIGS) {
        for wrist in wrists(tier) {
            let a = arm(Vec3::ZERO, wrist, Vec3::new(0.0, 0.0, 1.0), rig, reach(tier));
            let out = (a.span - (rig.stick - TAIL)) * 0.5;
            assert!(out < rig.stage - 0.1, "Mk{} stage out {out} of {} at {wrist:?}", tier + 1, rig.stage);
            // A stage drawn in at all starts inside the stick.
            assert!(rig.stage < rig.stick, "Mk{}", tier + 1);
            // The stick's far end is at the wrist or before it, never past it.
            let end = a.tail(rig) + a.down * rig.stick;
            assert!((end - a.knuckle).length() <= a.span + 1e-6, "Mk{} runs past the wrist at {wrist:?}", tier + 1);
        }
    }
}

#[test]
fn the_rams_reach_both_pins_and_never_poke_out_of_their_barrels() {
    for (tier, rig) in (0..).zip(&RIGS) {
        let (barrel, rod) = (long("barrel", tier), long("rod", tier));
        for wrist in wrists(tier) {
            let a = arm(Vec3::ZERO, wrist, Vec3::new(0.0, 0.0, 1.0), rig, reach(tier));
            for (k, [from, to]) in a.rams(Vec3::ZERO, rig).into_iter().enumerate() {
                let d = (to - from).length();
                assert!(d > barrel.max(rod), "Mk{} ram {k} is {d} at {wrist:?}, its barrel {barrel}", tier + 1);
                assert!(rig.ropes || d < barrel + rod, "Mk{} ram {k} comes apart at {d}, {wrist:?}", tier + 1);
            }
        }
    }
}

#[test]
fn every_piece_is_drawn_and_the_claws_close_on_the_trunk() {
    let draw_at = |tier: u8, arms: f64, d: f64| {
        let toward = Vec3::new(0.0, 0.0, 1.0);
        let head = Vec3::new(0.0, 0.0, d);
        let pose = Pose { head, toward, tilt: 0.0, arms, saw: 0.0, load: Load::Empty, log: crate::block::LOG };
        let mut out = Vec::new();
        draw(&mut out, Vec3::ZERO, &pose, tier, u16::from(tier));
        out.chunks_exact(INSTANCE_FLOATS).map(<[f32]>::to_vec).collect::<Vec<_>>()
    };
    let id = |r: &[f32]| r[11] as u32 >> MESH_SHIFT;
    for tier in 0..3 {
        let far = draw_at(tier, 1.0, reach(tier));
        for name in
            ["turret", "boom", "saddle", "stick", "inner", "outer", "barrel", "rod", "rotator", "head", "claw", "saw"]
        {
            let want = sculta::variant(FORESTER, name, tier).unwrap().id;
            let n = far.iter().filter(|r| id(r) == want).count();
            assert_eq!(n, if matches!(name, "barrel" | "rod" | "claw") { 2 } else { 1 }, "Mk{} {name}", tier + 1);
        }
        let claw = sculta::variant(FORESTER, "claw", tier).unwrap().id;
        let apart = |arms| {
            let xs: Vec<f32> = draw_at(tier, arms, 5.0).iter().filter(|r| id(r) == claw).map(|r| r[0]).collect();
            assert!((xs[0] + xs[1]).abs() < 1e-4, "Mk{}: one claw on each side, {xs:?}", tier + 1);
            (xs[0] - xs[1]).abs()
        };
        assert!(apart(0.0) > apart(1.0) + 0.3, "Mk{} claws close", tier + 1);
    }
}
