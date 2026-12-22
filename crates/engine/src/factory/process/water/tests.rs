//! The water budget: the pipe's limit on a network's pumps, fair sharing of a short network and the meters.

use super::super::sprinkler::SPRINKLER_SPEC;
use super::super::steam::draw_water;
use super::super::Kinds;
use super::*;
use crate::block::{PIPE, PUMP, SPRINKLER, WATER};
use crate::factory::pipes::Pipework;
use crate::factory::power::Power;
use crate::factory::pumping::step_pipework;
use crate::math::IVec3;
use crate::world::World;

/// One fully powered grid with one pole (0).
fn powered() -> Power {
    let mut p = Power::default();
    p.pole_grid.push(0);
    p.supply.push(1);
    p.demand.push(1);
    p
}

/// Mk1 pumps on one network, each with a water block under it that never runs dry, stepped for `seconds`; the units
/// they lifted between them.
fn lifted(pumps: i32, seconds: u32) -> u32 {
    let mut world = World::new(1, 2);
    let mut pieces: Vec<Pipework> = (0..pumps).map(|i| Pipework::new(IVec3::new(i * 3, 200, 0), PUMP, 0)).collect();
    let poles = vec![Some(0); pieces.len()];
    let mut units = 0;
    for _ in 0..seconds * TICK_RATE {
        for p in &pieces {
            world.set_block_anywhere(p.pos - IVec3::new(0, 1, 0), WATER);
        }
        step_pipework(&mut pieces, &poles, &powered(), &mut world, &|_| false, &mut Vec::new());
        for p in &mut pieces {
            units += std::mem::take(&mut p.held);
        }
    }
    units
}
#[test]
fn the_pumps_on_one_network_lift_no_more_than_the_pipe_carries() {
    assert_eq!(lifted(2, 10), 2 * 2 * 10, "under the limit every pump runs at its rate");
    let limit = PIPE_LIMIT / 1000;
    assert_eq!(lifted(10, 10), limit * 10, "ten pumps could lift 20 a second: they share the pipe's {limit}");
}

fn sprinkler(x: i32) -> Processor {
    let mut p = Processor::new(IVec3::new(x, 0, 0), &SPRINKLER_SPEC, 0);
    p.steam.nets = vec![0];
    p
}

#[test]
fn a_short_network_shares_its_water_alike() {
    let mut ps = vec![sprinkler(0), sprinkler(2), sprinkler(4)];
    let inlets = Kinds::of(&ps).water;
    let mut pipes = vec![Pipework::new(IVec3::ZERO, PUMP, 0)];
    let mut got = [0u32; 3];
    for tick in 0..3000 {
        pipes[0].held = 1;
        draw_water(&mut ps, &inlets, &mut pipes, tick);
        // Each uses what it gets at once, so all three are always empty and only one unit a tick arrives.
        for (p, n) in ps.iter_mut().zip(&mut got) {
            *n += std::mem::take(&mut p.steam.water);
        }
    }
    assert!(got.iter().all(|&n| (900..=1100).contains(&n)), "{got:?}");
}

#[test]
fn the_emptiest_tank_is_filled_first() {
    let mut ps = vec![sprinkler(0), sprinkler(2)];
    ps[0].steam.water = 3;
    let inlets = Kinds::of(&ps).water;
    let mut pipes = vec![Pipework::new(IVec3::ZERO, PUMP, 0)];
    pipes[0].held = 1;
    draw_water(&mut ps, &inlets, &mut pipes, 0);
    assert_eq!((ps[0].steam.water, ps[1].steam.water), (3, 1));
}

#[test]
fn a_network_shows_what_is_drawn_supplied_and_carried() {
    let mut f = Factory::default();
    let world = &mut World::new(1, 2);
    f.place(world, SPRINKLER, IVec3::ZERO, 0, IVec3::ZERO, 0);
    f.place(world, PIPE, IVec3::new(1, 0, 0), 0, IVec3::ZERO, 0);
    f.place(world, PUMP, IVec3::new(2, 0, 0), 0, IVec3::ZERO, 0);
    f.relink();
    let net = f.pipework[0].net;
    assert!(f.water_bar(net).starts_with("@status|err|"), "an unpowered pump lifts nothing");
    f.power = powered();
    f.power.pipe_pole = vec![None, Some(0)];
    assert_eq!(f.water_budget(net), (200, 2000), "a sprinkler draws 0.2, a Mk1 pump lifts 2");
    assert_eq!(f.water_bar(net), "@bar|Water|200|2000|0.2 / 2.0 a second|ok");
    assert_eq!(f.pipe_bar(net), "@bar|Pipe|2000|12000|2.0 / 12.0 a second|cyan");
}
