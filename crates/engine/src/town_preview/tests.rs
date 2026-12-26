use super::*;
use crate::block::{AIR, DIRT};
use crate::settlements::{Role, STAGES};
use crate::townsfolk::tests::grown;

/// Looks at every building of the first town once, as as many frames would.
fn look_round(g: &mut Game) {
    let eye = g.body().eye();
    for _ in 0..g.sim.settlements.towns[0].plots.len() {
        g.standing.look(&g.sim.settlements.towns, &g.sim.world, eye);
    }
}

fn frames(g: &Game) -> Vec<IVec3> {
    let mut out = Vec::new();
    g.town_boxes(&mut out);
    out.chunks(7).map(|b| IVec3::new(b[0], b[1] + 1, b[2])).collect()
}

#[test]
fn a_building_loses_its_frame_when_it_stands_whatever_the_others_wait_for() {
    let (mut g, _) = grown(0, 2);
    let t = g.sim.settlements.towns[0].clone();
    let corner = |k: usize| t.plots[k].corner(t.pos);
    // The drones' cursor is still on the first building, and the last one misses a wall.
    let last = t.plots.len() - 1;
    let wall = t.plots[last].cells(t.pos, t.kind).into_iter().find(|c| c.role == Role::Wall).unwrap();
    g.sim.world.set_block_anywhere(wall.pos, AIR);
    g.sim.settlements.towns[0].cursor = 0;
    g.standing = Standing::default();
    assert!(frames(&g).is_empty(), "nothing looked at yet: a world still loading shows no frames");
    look_round(&mut g);
    assert_eq!(frames(&g), vec![corner(last)], "only the unfinished one");
    // A block broken in the first frames that one, and none of the finished ones after it.
    let wall0 = t.plots[0].cells(t.pos, t.kind).into_iter().find(|c| c.role == Role::Wall).unwrap();
    g.sim.world.set_block_anywhere(wall0.pos, AIR);
    g.sim.world.set_shaped_anywhere(wall.pos, wall.block, wall.shape);
    look_round(&mut g);
    assert_eq!(frames(&g), vec![corner(0)]);
    // A house from an older version stands on bare ground: its floor is still to come, but it is no building site.
    g.sim.world.set_shaped_anywhere(wall0.pos, wall0.block, wall0.shape);
    for c in t.plots[1].cells(t.pos, t.kind).into_iter().filter(|c| c.role == Role::Floor) {
        g.sim.world.set_block_anywhere(c.pos, DIRT);
    }
    look_round(&mut g);
    assert_eq!(frames(&g), vec![]);
}

#[test]
fn every_building_of_every_kind_of_town_gets_its_whole_floor() {
    for kind in 0..KINDS.len() as u8 {
        let (g, _) = grown(kind, STAGES as u8);
        let t = &g.sim.settlements.towns[0];
        for (k, p) in t.plots.iter().enumerate() {
            let floor = p.cells(t.pos, t.kind).into_iter().filter(|c| c.role == Role::Floor);
            let bare: Vec<_> = floor.filter(|c| g.sim.world.get_block(c.pos) != Some(c.block)).collect();
            assert!(bare.is_empty(), "{} building {k}: {bare:?}", KINDS[kind as usize].name);
            assert_eq!(standing(&g.sim.world, t, p), Some(true), "{} building {k}", KINDS[kind as usize].name);
        }
    }
}
