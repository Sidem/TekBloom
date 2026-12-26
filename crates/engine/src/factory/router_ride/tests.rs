//! An item crosses a router in one unbroken move, from the belt it left to the end of the belt it goes onto.
use super::super::tests::{round_trip, run, stocked_box};
use super::*;
use crate::block::{BlockId, FILTER, IRON_ORE, MERGER, SPLITTER};
use crate::factory::belt::{Belt, BeltItem, BELT_TIERS};
use crate::factory::belt_shape::Shape;
use crate::factory::provenance::Tag;
use crate::factory::Factory;
use crate::math::IVec3;
use crate::world::World;

const EAST: u8 = 1;

fn riding(p: f32, ride: Ride) -> BeltItem {
    BeltItem { item: IRON_ORE.into(), n: 1, p, tag: Tag::UNKNOWN, ride: Some(ride) }
}

fn gap(a: (f32, f32, f32), b: (f32, f32, f32)) -> f32 {
    ((a.0 - b.0).powi(2) + (a.1 - b.1).powi(2) + (a.2 - b.2).powi(2)).sqrt()
}

#[test]
fn an_item_starts_at_the_edge_it_came_in_by_and_ends_where_the_belt_says() {
    for to in 0..4u8 {
        for from in (0..4u8).filter(|&f| f != (to + 2) % 4) {
            let belt = Belt::new(IVec3::new(0, 0, 0), to, Shape::Flat, 0);
            let place = |p: f32| belt.item_place(&riding(p, Ride::new(from, to, 0.0, false))).unwrap();
            let (i, o) = (DIRS[from as usize], DIRS[to as usize]);
            let edge = (-(i.x as f32) * 0.5 - o.x as f32, 0.0, -(i.z as f32) * 0.5 - o.z as f32);
            assert!(gap(place(0.0), edge) < 0.01, "{from} to {to}: starts at {:?}", place(0.0));
            assert!(gap(place(1.0), belt.item_at(1.0)) < 0.01, "{from} to {to}: ends with the belt");
            // Never a jump: two blocks in the time the core takes for one.
            for k in 0..200 {
                let step = gap(place(k as f32 / 200.0), place((k + 1) as f32 / 200.0));
                assert!(step <= HASTE / 200.0 + 1e-3, "{from} to {to} jumps {step} at {k}");
            }
        }
    }
}

#[test]
fn an_item_that_waited_in_the_middle_goes_on_from_there() {
    let belt = Belt::new(IVec3::new(0, 0, 0), EAST, Shape::Flat, 0);
    let at = belt.item_place(&riding(0.0, Ride::new(EAST, EAST, MIDDLE, false))).unwrap();
    assert!(gap(at, (-1.0, 0.0, 0.0)) < 0.01, "{at:?}");
    // From a machine right beside the router: the middle too.
    assert_eq!(crossing(FROM_NOWHERE, EAST, 0.0), (0.0, 0.0));
}

#[test]
fn a_router_over_a_drop_lets_items_down_onto_it() {
    let drop = Belt::new(IVec3::new(1, 0, 0), EAST, Shape::Drop, 0);
    let top = drop.item_at(0.0).1;
    for (up, floor) in [(true, 1.0), (false, 0.0)] {
        let ride = Ride::new(EAST, EAST, 0.0, up);
        assert_eq!(ride.at(-1.0, top).1, floor, "in at the router's own floor");
        assert!((ride.at(-0.001, top).1 - top).abs() < 0.01, "out at the drop's top");
    }
}

/// A box feeding `block` from the west and a box behind each belt leading away.
fn line(block: BlockId, tier: u8) -> Factory {
    let mut f = Factory::default();
    let at = IVec3::new(0, 0, 0);
    stocked_box(&mut f, IVec3::new(-3, 0, 0), IRON_ORE.into(), 60);
    f.place(&mut World::new(1, 2), block, at, EAST, at, 0);
    for x in [-2, -1, 1, 2] {
        f.add_shaped_belt(IVec3::new(x, 0, 0), EAST, Shape::Flat, tier);
    }
    f.add_storage(IVec3::new(3, 0, 0));
    f
}

/// Followed tick by tick, the first item is seen all the way: no tick moves it further than it can ride.
#[test]
fn an_item_is_seen_all_the_way_through_every_router_at_every_belt_tier() {
    for block in [SPLITTER, FILTER, MERGER] {
        for tier in 0..4 {
            let mut f = line(block, tier);
            let most = BELT_TIERS[tier as usize].speed * HASTE * crate::TICK as f32 + 0.02;
            let (mut last, mut inside): (Option<f32>, u32) = (None, 0);
            for _ in 0..600 {
                run(&mut f, crate::TICK, |_| {});
                // The leading item's x: the belts' furthest, or the router's.
                let on_belts = f
                    .belts
                    .iter()
                    .flat_map(|b| b.items.iter().filter_map(|it| b.item_place(it).map(|(x, ..)| b.pos.x as f32 + x)));
                let r = &f.routers[0];
                let held = (r.held != crate::item::ItemId::NONE).then(|| crossing(r.from, r.dir, r.into).0);
                let Some(x) = on_belts.chain(held).reduce(f32::max) else { continue };
                if x > 1.9 {
                    break;
                }
                if let Some(before) = last {
                    assert!(x >= before - 1e-3 && x - before <= most, "{block} Mk{}: {before} to {x}", tier + 1);
                }
                inside += u32::from(x > -0.5 && x < 0.5);
                last = Some(x);
            }
            assert!(last.is_some_and(|x| x > 1.5), "{block}: the item got through");
            assert!(inside >= 3, "{block} Mk{}: seen inside for {inside} ticks", tier + 1);
        }
    }
}

/// The ride is only for the eye: a factory loaded without it runs on the same.
#[test]
fn rides_change_nothing_in_the_core() {
    let bytes = |f: &Factory| {
        let mut w = crate::bytes::ByteWriter::default();
        f.write_state(&mut w);
        w.bytes
    };
    let mut f = line(SPLITTER, 1);
    run(&mut f, 4.0, |_| {});
    assert!(f.belts.iter().any(|b| b.items.iter().any(|it| it.ride.is_some())), "items came through the splitter");
    let mut g = round_trip(&f);
    assert!(g.belts.iter().all(|b| b.items.iter().all(|it| it.ride.is_none())), "a loaded item has none");
    run(&mut f, 5.0, |_| {});
    run(&mut g, 5.0, |_| {});
    assert!(bytes(&f) == bytes(&g));
}
