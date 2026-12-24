//! A batch shows its real steps: the head of each step's kit in front when it presses, and the piece a Mk up after it.

use super::*;
use crate::factory::{INSTANCE_FLOATS, MESH_SHIFT};
use crate::item::POLE_MK4;
use crate::math::IVec3;
use crate::recipes::MACHINE_RECIPES;

fn row(makes: ItemId) -> u16 {
    use crate::recipes::Category;
    MACHINE_RECIPES.iter().position(|r| r.category == Category::Refit && r.main().0 == makes).unwrap() as u16
}

#[test]
fn a_pole_passes_three_heads_and_grows_three_times() {
    let r = &MACHINE_RECIPES[usize::from(row(POLE_MK4))];
    assert_eq!(colours(r).collect::<Vec<_>>(), [1, 2, 3]);
    let items = tiers::family(crate::block::POLE).unwrap().items;
    let seen: Vec<_> = (0..300).map(|k| piece(r, Stage::at(f64::from(k) / 300.0, 3).tier()).unwrap()).collect();
    let mut steps = seen.clone();
    steps.dedup();
    assert_eq!(steps, items[..4]);
}

#[test]
fn every_upgrade_names_a_piece_and_a_kit_for_every_step() {
    use crate::recipes::Category;
    for r in MACHINE_RECIPES.iter().filter(|r| r.category == Category::Refit) {
        assert_eq!(colours(r).count(), r.inputs.len() - 1, "{:?}", r.main());
        for tier in 0..r.inputs.len() {
            assert!(piece(r, tier).is_some(), "{:?} at step {tier}", r.main());
        }
        assert_eq!(piece(r, 0), Some(r.inputs[0].0));
    }
}

#[test]
fn the_head_that_presses_is_the_steps_colour_over_the_middle() {
    let spec = super::super::super::spec(UPGRADER).unwrap();
    let head = variant(UPGRADER, "head", 0).unwrap();
    let r = &MACHINE_RECIPES[usize::from(row(POLE_MK4))];
    let mut p = Processor::new(IVec3::ZERO, spec, 0);
    p.batch = Some(row(POLE_MK4));
    for (step, colour) in colours(r).enumerate() {
        let share = (step as f64 + 0.6) / 3.0;
        p.progress = (share * f64::from(crate::factory::ticks(r.seconds)) * 1000.0) as u32;
        let mut out = Vec::new();
        draw_upgrader(&p, &mut out, Vec3::new(0.0, 0.0, 0.0), 0.0, 0.0);
        let heads: Vec<_> =
            out.chunks_exact(INSTANCE_FLOATS).filter(|r| (r[11] as u32) >> MESH_SHIFT == head.id).collect();
        assert_eq!(heads.len(), HEADS);
        let low = heads.iter().min_by(|a, b| a[1].total_cmp(&b[1])).unwrap();
        assert!(low[0].abs() < 1e-3 && low[2].abs() < 1e-3, "step {step}: {:?}", &low[..3]);
        let tint = crate::factory::shape_of(low).4[1];
        assert_eq!(usize::from(tint & 7), colour, "step {step}");
    }
}

#[test]
fn the_revolver_takes_the_short_way() {
    for (a, b) in [(1, 4), (4, 1), (2, 3), (1, 1)] {
        let (from, to) = (facing(a), facing(b));
        assert!((between(from, to, 1.0) - from).abs() <= PI + 1e-9);
        let off = (between(from, to, 1.0) - to).rem_euclid(2.0 * PI);
        assert!(off < 1e-9 || off > 2.0 * PI - 1e-9);
    }
    assert!((between(facing(4), facing(1), 1.0) - facing(4)).abs() < 1.6, "a quarter, not three");
}
