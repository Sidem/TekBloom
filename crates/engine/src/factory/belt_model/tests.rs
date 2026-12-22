//! Straight authored rails preserve tread scroll, open hit hulls, rotations and all procedural shape fallbacks.
use super::*;
use crate::factory::render::{INSTANCE_FLOATS, MESH_SHIFT};
use crate::math::IVec3;

fn mesh_id(r: &[f32]) -> u32 {
    (r[11] as u32) >> MESH_SHIFT
}

#[test]
fn straight_belt_tiers_keep_scroll_and_separate_hit_boxes_in_all_rotations() {
    for tier in 0..4 {
        for dir in 0..4 {
            let mut b = Belt::new(IVec3::new(1, 0, 0), dir, Shape::Flat, tier);
            b.out = Link::Belt { belt: 0, mid: false };
            b.fed_by_belt = true;
            let mut visual = Vec::new();
            b.frame_static(&mut visual, Vec3::ZERO);
            let records: Vec<_> = visual.chunks_exact(INSTANCE_FLOATS).collect();
            assert_eq!(records.len(), 2, "one tread and one continuous rail mesh");
            let (tread, rails) = (records[0], records[1]);
            assert_eq!((tread[11] as u32 >> 10) & 7, u32::from(tier) + 1);
            assert_eq!(&tread[4..7], &[0.84, BELT_HEIGHT, 1.0]);
            assert_eq!(mesh_id(rails), super::super::sculta::body(crate::block::BELT, tier).unwrap().id);
            assert_eq!((rails[3], rails[9]), (dir as f32 * FRAC_PI_2, f32::from(tier)));
            assert_eq!(&rails[4..7], &[1.0, 0.26, 1.0]);
            let mut hit = Vec::new();
            b.frame_hit(&mut hit, Vec3::ZERO);
            assert_eq!(hit.len(), 3 * INSTANCE_FLOATS);
            assert!(hit.chunks_exact(INSTANCE_FLOATS).all(|r| mesh_id(r) == 0));
            let hull = crate::hitbox::Boxes::from_instances(&hit).unwrap();
            assert!(hull.enter(Vec3::new(0.5, 0.24, 0.5), Vec3::new(0.0, 1.0, 0.0)).is_none());
            // End caps are still selected by the real links.
            b.out = Link::None;
            b.fed_by_belt = false;
            visual.clear();
            b.frame_static(&mut visual, Vec3::ZERO);
            assert_eq!(visual.len(), 4 * INSTANCE_FLOATS);
        }
    }
}

#[test]
fn conveyor_shapes_keep_their_hits_and_emit_the_correct_authored_variants() {
    use crate::block::{BELT, LIFT, POWER_BELT, UNDERPASS_IN};
    use crate::factory::sculta;
    for tier in 0..4 {
        for dir in 0..4 {
            for shape in [Shape::Up, Shape::Down, Shape::Lift, Shape::Drop, Shape::Entry, Shape::Exit, Shape::Power] {
                for (below, above) in [(false, false), (false, true), (true, false), (true, true)] {
                    let mut b = Belt::new(IVec3::new(0, 0, 0), dir, shape, tier);
                    b.lift_below = below;
                    b.lift_above = above;
                    let expected = match shape {
                        Shape::Up | Shape::Down => sculta::variant(BELT, "ramp", tier),
                        Shape::Lift | Shape::Drop => match (below, above) {
                            (false, false) => sculta::body(LIFT, tier),
                            (false, true) => sculta::variant(LIFT, "foot", tier),
                            (true, false) => sculta::variant(LIFT, "head", tier),
                            _ => sculta::variant(LIFT, "middle", tier),
                        },
                        Shape::Entry | Shape::Exit => sculta::body(UNDERPASS_IN, tier),
                        Shape::Power => sculta::body(POWER_BELT, tier),
                        _ => None,
                    };
                    let (mut out, mut hit) = (Vec::new(), Vec::new());
                    b.frame_static(&mut out, Vec3::ZERO);
                    b.frame_hit(&mut hit, Vec3::ZERO);
                    assert!(!hit.is_empty() && hit.chunks_exact(INSTANCE_FLOATS).all(|r| mesh_id(r) == 0));
                    let records = out.chunks_exact(INSTANCE_FLOATS).filter(|r| mesh_id(r) != 0).collect::<Vec<_>>();
                    assert_eq!(records.len(), usize::from(expected.is_some()), "{shape:?}");
                    if let Some(mesh) = expected {
                        assert_eq!(mesh_id(records[0]), mesh.id);
                        assert_eq!(records[0][9], f32::from(tier));
                    }
                    if matches!(shape, Shape::Up | Shape::Down) {
                        let tread = out.chunks_exact(INSTANCE_FLOATS).find(|r| mesh_id(r) == 0).unwrap();
                        assert_ne!(tread[11] as u32 & 1, 0, "ramp tread crops its UVs like a flat belt");
                    }
                    if shape.is_lift() {
                        let mut tray = Vec::new();
                        b.push_carrier(&mut tray, &local(dir, Vec3::ZERO), dir as f32 * FRAC_PI_2, 0.5, 0.0);
                        assert!(tray.is_empty());
                        b.push_carrier(&mut tray, &local(dir, Vec3::ZERO), dir as f32 * FRAC_PI_2, 0.5, 0.5);
                        assert_eq!(mesh_id(&tray), sculta::variant(LIFT, "carrier", tier).unwrap().id);
                        assert!((tray[6] - 0.2).abs() < 0.001);
                    }
                }
            }
        }
    }
}

#[test]
fn curved_passes_clear_the_visible_item_path_in_both_hands() {
    use crate::factory::belt::ITEM_SIZE;
    use crate::factory::belt_curve::{BEND_LEFT, BEND_RIGHT};
    use crate::factory::{sculta, DIRS};
    for tier in 0..4 {
        let hood = sculta::variant(crate::block::UNDERPASS_IN, "hood", tier).unwrap();
        assert!((hood.size[2] - 0.2).abs() < 0.001);
        for dir in 0..4 {
            for shape in [Shape::Entry, Shape::Exit] {
                for bend in [BEND_LEFT, BEND_RIGHT] {
                    let mut b = Belt::new(IVec3::new(0, 0, 0), dir, shape, tier);
                    b.bend = bend;
                    b.curve_from = Some(b.entry_side());
                    let d = DIRS[b.pass_line() as usize];
                    let sign = if shape == Shape::Entry { 1.0 } else { -1.0 };
                    // The gate occupies the last .2 of the underground-facing half.
                    // Every visible standard-size item overlapping that depth must
                    // fit between the .44-wide opening sides.
                    for i in 0..=100 {
                        let p = i as f32 / 100.0;
                        if !b.shows(p) {
                            continue;
                        }
                        let (x, _, z) = b.item_at(p);
                        let forward = sign * (x * d.x as f32 + z * d.z as f32);
                        let across = (z * d.x as f32 - x * d.z as f32).abs();
                        let r = ITEM_SIZE / 2.0;
                        if forward + r >= 0.3 {
                            assert!(across + r < 0.44, "{shape:?} {dir} {bend} progress {p}");
                        }
                    }
                    assert!(b.shows(0.5));
                    assert_eq!(b.shows(0.2), shape == Shape::Entry);
                    assert_eq!(b.shows(0.8), shape == Shape::Exit);
                    let mut out = Vec::new();
                    b.frame_static(&mut out, Vec3::ZERO);
                    assert!(out.chunks_exact(INSTANCE_FLOATS).any(|r| mesh_id(r) == hood.id));
                }
            }
        }
    }
}

#[test]
fn corner_rails_share_one_mesh_and_preserve_tread_and_hits_in_both_hands() {
    for tier in 0..4 {
        let mesh = super::super::sculta::variant(crate::block::BELT, "corner", tier).unwrap();
        for dir in 0..4 {
            for side in [(dir + 3) % 4, (dir + 1) % 4] {
                let mut b = Belt::new(IVec3::new(0, 0, 0), dir, Shape::Flat, tier);
                b.curve_from = Some(side);
                let (mut visual, mut hits) = (Vec::new(), Vec::new());
                b.frame_static(&mut visual, Vec3::ZERO);
                b.frame_hit(&mut hits, Vec3::ZERO);
                let records: Vec<_> = visual.chunks_exact(INSTANCE_FLOATS).collect();
                let hulls: Vec<_> = hits.chunks_exact(INSTANCE_FLOATS).collect();
                assert_eq!((records.len(), hulls.len()), (4, 6));
                for i in 0..3 {
                    assert_eq!(records[i], hulls[i * 2]);
                }
                assert!(hulls.iter().all(|r| mesh_id(r) == 0));
                assert_eq!(mesh_id(records[3]), mesh.id);
                let turn = if side == (dir + 3) % 4 { dir } else { (dir + 1) % 4 };
                assert_eq!(records[3][3], turn as f32 * FRAC_PI_2);
                assert_eq!(records[3][9], f32::from(tier));
            }
        }
    }
}
