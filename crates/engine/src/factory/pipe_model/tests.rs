//! Pipework meshes: every arm and straight run reaches the face it joins, each fluid wears its own variant and only a
//! mixed network lights the fault collar, and a pump's fan turns with its pressure and stands still when nothing flows.

use super::*;
use crate::block::BlockId;
use crate::factory::render::{INSTANCE_FLOATS, MESH_SHIFT, PITCH};
use crate::factory::Machine;
use crate::hitbox::Boxes;
use crate::math::IVec3;

fn piece(block: BlockId, arms: u8, fluid: Fluid) -> Pipework {
    let mut p = Pipework::new(IVec3::ZERO, block, 0);
    (p.arms, p.fluid) = (arms, fluid);
    p
}

/// The mesh records `p` draws standing still: id, yaw, pitch, tint and centre.
fn records(p: &Pipework) -> Vec<(u32, f32, f32, u16, [f32; 3])> {
    let mut out = Vec::new();
    p.write_static(&mut out, Vec3::ZERO);
    out.chunks_exact(INSTANCE_FLOATS)
        .map(|r| (r[11] as u32 >> MESH_SHIFT, r[3], r[PITCH], r[9] as u16, [r[0], r[1], r[2]]))
        .collect()
}

/// Where a mesh's own +Y points, as the shader turns it (yaw after pitch).
fn up(yaw: f32, pitch: f32) -> [f32; 3] {
    [-yaw.sin() * pitch.sin(), pitch.cos(), yaw.cos() * pitch.sin()]
}

#[test]
fn every_arm_points_at_the_face_it_joins() {
    let arm = sculta::variant(PIPE, "arm", 0).unwrap();
    for block in [PIPE, PUMP, OUTLET] {
        for (f, n) in FACES.iter().enumerate() {
            // A second joined face off the axis makes a pipe a bend, so it draws arms too.
            let other = (f + 2) % 6;
            let all = records(&piece(block, 1 << f | 1 << other, Fluid::Water));
            let arms: Vec<_> = all.iter().filter(|r| r.0 == arm.id).collect();
            assert_eq!(arms.len(), 2, "block {block} face {f}");
            let n = [n.x as f32, n.y as f32, n.z as f32];
            let hit = arms
                .iter()
                .any(|r| (0..3).all(|k| (up(r.1, r.2)[k] - n[k]).abs() < 1e-5 && (r.4[k] - n[k] * 0.25).abs() < 1e-3));
            assert!(hit, "block {block} face {f}: {arms:?}");
        }
    }
}

#[test]
fn a_pipe_joined_along_one_axis_is_one_straight_length() {
    let run = sculta::body(PIPE, 0).unwrap();
    for (axis, ends) in
        [[0b1u8, 0b10, 0b11], [0b100, 0b1000, 0b1100], [0b1_0000, 0b10_0000, 0b11_0000]].iter().enumerate()
    {
        for &arms in ends {
            let all = records(&piece(PIPE, arms, Fluid::Water));
            assert_eq!(all.len(), 1);
            assert_eq!(all[0].0, run.id);
            assert!(up(all[0].1, all[0].2)[axis].abs() > 0.999, "arms {arms:06b}");
        }
    }
    // Alone it lies as it was placed: facing 0 looks along z, facing 1 along x.
    for (facing, axis) in [(0, 2), (1, 0)] {
        let p = Pipework::new(IVec3::ZERO, PIPE, facing);
        let all = records(&p);
        assert!(all.len() == 1 && up(all[0].1, all[0].2)[axis].abs() > 0.999);
    }
}

#[test]
fn each_fluid_has_its_own_look_and_only_mixing_shows_a_fault() {
    let ids = |arms| {
        [Fluid::Water, Fluid::Steam, Fluid::Mixed].map(|f| records(&piece(PIPE, arms, f)).last().copied().unwrap())
    };
    for arms in [0b11, 0b101] {
        let [water, steam, mixed] = ids(arms);
        assert!(water.0 != steam.0 && steam.0 != mixed.0 && water.0 != mixed.0);
        assert_eq!([water.3, steam.3, mixed.3], [0, 0, FAULT]);
    }
}

#[test]
fn a_pump_fan_follows_the_pressure_and_rests_when_nothing_flows() {
    let fan = sculta::parts(PUMP, 0).next().unwrap().mesh.id;
    let yaw = |flow, pressure, time| {
        let mut p = Pipework::new(IVec3::ZERO, PUMP, 0);
        (p.flow, p.pressure) = (flow, pressure);
        let mut out = Vec::new();
        p.write_dynamic(&mut out, Vec3::ZERO, time);
        out.chunks_exact(INSTANCE_FLOATS).find(|r| r[11] as u32 >> MESH_SHIFT == fan).unwrap()[3]
    };
    assert_eq!(yaw(Flow::NoPower, 1000, 0.1), 0.0);
    let (low, full) = (yaw(Flow::Working, 200, 0.1), yaw(Flow::Working, 1000, 0.1));
    assert!(0.0 < low && low < full, "{low} {full}");
}

#[test]
fn a_pipe_is_aimed_at_on_its_tube_and_not_in_the_corner_of_its_cell() {
    let mut out = Vec::new();
    piece(PIPE, 0b11, Fluid::Water).model(&mut out, Vec3::ZERO, 0.0);
    let boxes = Boxes::from_instances(&out).unwrap();
    let along_z = |x: f64, y: f64| boxes.enter(Vec3::new(x, y, -1.0), Vec3::new(0.0, 0.0, 1.0)).is_some();
    assert!(along_z(0.05, 0.5) && along_z(0.95, 0.5), "both ends of a run along x");
    assert!(!along_z(0.5, 0.9) && !along_z(0.05, 0.1), "above and below it");
}
