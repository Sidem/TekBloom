//! Routers stand barely over the belts, keep the way across free, and close the sides nothing is joined to.
use super::*;
use crate::block::{FILTER, MERGER, SPLITTER};
use crate::factory::render::INSTANCE_FLOATS;
use crate::factory::Factory;
use crate::math::IVec3;
use crate::world::World;

/// A belt's rails end here (`belt_model.rs`).
const BELT_RAILS: f32 = 0.26;

fn boxes(r: &Router) -> Vec<Vec<f32>> {
    let mut out = Vec::new();
    draw_static(r, &mut out, Vec3::ZERO);
    out.chunks_exact(INSTANCE_FLOATS).map(<[f32]>::to_vec).collect()
}

#[test]
fn routers_stand_just_over_the_belts() {
    for block in [SPLITTER, FILTER, MERGER] {
        let mesh = super::super::sculta::body(block, 0).unwrap();
        let top = mesh.centre[1] as f32 + mesh.size[1] / 2.0 + 0.5;
        assert!(top > BELT_RAILS && top < BELT_RAILS + 0.08, "{block} is {top} high");
        assert!(top <= GUIDE + 0.01, "the hull covers the guides");
        let r = Router::new(IVec3::new(0, 0, 0), 1, RouterKind::of(block));
        for b in boxes(&r).iter().skip(1) {
            assert!(b[1] + b[5] / 2.0 + 0.5 <= BELT_RAILS + 1e-4, "no box stands over the rails: {b:?}");
        }
    }
}

/// A splitter fed from the west with only its front joined: rails on both sides, lines in front and behind; joined to
/// nothing (its icon), four lines. Its tread takes the look of the best belt joined.
#[test]
fn unused_sides_are_closed_with_a_rail() {
    let at = IVec3::new(0, 0, 0);
    let mut f = Factory::default();
    f.place(&mut World::new(1, 2), SPLITTER, at, 1, at, 0);
    let rail = super::super::sculta::variant(SPLITTER, "rail", 0).unwrap().size;
    let count = |f: &Factory, size: [f32; 3]| boxes(&f.routers[0]).iter().filter(|b| b[4..7] == size).count();
    f.relink();
    assert_eq!((count(&f, LINE), count(&f, rail)), (4, 0));
    f.add_belt(IVec3::new(-1, 0, 0), 1);
    f.add_belt(IVec3::new(1, 0, 0), 1);
    f.set_tier(IVec3::new(1, 0, 0), 2);
    f.relink();
    assert_eq!((count(&f, LINE), count(&f, rail)), (2, 2));
    assert_eq!((f.routers[0].open, f.routers[0].tier), (1 << 1 | 1 << 3, 2));
    // One fed from in front is open there too.
    let mut f = Factory::default();
    f.place(&mut World::new(1, 2), SPLITTER, at, 1, at, 0);
    f.add_belt(IVec3::new(1, 0, 0), 3);
    f.relink();
    assert_eq!(f.routers[0].open, 1 << 1);
}
