//! The rig's movement follows the digging without jumps, its meshes stay with their pit, and only the station is the item.

use super::*;
use crate::factory::render::{INSTANCE_FLOATS, MESH_SHIFT};
use crate::math::IVec3;

/// Mesh id and centre of every mesh the quarry draws, relative to its own cell.
fn meshes(q: &Quarry, time: f64) -> Vec<(u32, [f32; 3])> {
    let mut out = Vec::new();
    draw(q, &mut out, Vec3::ZERO, time);
    let id = |r: &[f32]| r[11] as u32 >> MESH_SHIFT;
    out.chunks_exact(INSTANCE_FLOATS).filter(|r| id(r) > 0).map(|r| (id(r), [r[0], r[1], r[2]])).collect()
}

fn quarry(tier: u8, facing: u8) -> Quarry {
    let mut q = Quarry::new(IVec3::new(0, 60, 0), facing);
    q.tier = tier;
    q
}

#[test]
fn the_tool_moves_without_jumps_and_ends_each_block_at_the_bottom() {
    for tier in 0..3 {
        assert!((plunge(tier, 0.0) + BITE).abs() < 1e-9 && (plunge(tier, 1.0) + BITE).abs() < 1e-9, "Mk{}", tier + 1);
        for i in 0..1000 {
            let step = plunge(tier, f64::from(i + 1) / 1000.0) - plunge(tier, f64::from(i) / 1000.0);
            assert!(step.abs() < 0.02, "Mk{} jumps {step} at {i}", tier + 1);
        }
        // Clear of the rock by the time the head has travelled most of the way.
        assert!(plunge(tier, TRAVEL * 0.7) > 0.0, "Mk{} drags", tier + 1);
    }
}

#[test]
fn every_tier_and_heading_stands_over_its_own_pit() {
    for tier in 0..3 {
        for facing in 0..4 {
            let q = quarry(tier, facing);
            let (lo, hi) = q.dig_box().bounds();
            let trolley = sculta::variant(QUARRY, "trolley", tier).unwrap().id;
            let cutter = sculta::variant(QUARRY, "cutter", tier).unwrap().id;
            let drawn = meshes(&q, 0.0);
            for (id, [x, _, z]) in drawn.iter().filter(|(id, _)| [trolley, cutter].contains(id)) {
                let (x, z) = (f64::from(*x) + 0.5, f64::from(*z) + 0.5);
                let inside = x > lo.x as f64 && x < hi.x as f64 + 1.0 && z > lo.z as f64 && z < hi.z as f64 + 1.0;
                assert!(inside, "Mk{} facing {facing}: mesh {id} at {x}, {z}", tier + 1);
            }
            assert_eq!(drawn.iter().filter(|(id, _)| *id == cutter).count(), if tier == 2 { 2 } else { 1 });
            let body = sculta::body(QUARRY, tier).unwrap();
            assert!(drawn.iter().any(|(id, _)| *id == body.id), "Mk{} station", tier + 1);
        }
    }
}

#[test]
fn an_idle_quarry_stands_still_and_a_digging_one_turns_its_cutters() {
    let poses = |q: &Quarry, time| {
        let mut out = Vec::new();
        draw(q, &mut out, Vec3::ZERO, time);
        out
    };
    for tier in 0..3 {
        let mut q = quarry(tier, 1);
        q.progress = q.full_work() / 2;
        for status in [QuarryStatus::NoPower, QuarryStatus::OutputFull, QuarryStatus::Paused, QuarryStatus::Flooded] {
            q.status = status;
            assert!(poses(&q, 0.0) == poses(&q, 0.4), "Mk{} moves while {status:?}", tier + 1);
        }
        q.status = QuarryStatus::Digging;
        assert_eq!(poses(&q, 0.0) != poses(&q, 0.4), tier > 0, "Mk{} by the clock", tier + 1);
        let before = poses(&q, 0.0);
        q.progress += q.full_work() / 10;
        assert!(poses(&q, 0.0) != before, "Mk{} follows its progress", tier + 1);
    }
}

#[test]
fn a_deep_wide_pit_stays_a_modest_number_of_meshes() {
    let mut q = quarry(2, 0);
    q.set(15, 59, false, QuarryMode::Shaft);
    let n = meshes(&q, 0.0).len();
    assert!(n < 500, "{n} meshes");
}
