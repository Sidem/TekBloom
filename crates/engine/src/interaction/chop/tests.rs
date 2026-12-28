use super::*;
use crate::block::{is_log, DIRT, GRASS};
use crate::sim::PlayerId;
use crate::tests::run_until_ready;
use crate::worldgen::KINDS;

/// The target on the bark and its "aim here" belong to a tree under way: walking past one shows neither.
#[test]
fn the_target_shows_once_the_tree_was_struck() {
    let mut g = Game::new(1337, 2);
    run_until_ready(&mut g);
    let spawn = g.body().pos.floor();
    let foot = IVec3::new(spawn.x + 4, spawn.y, spawn.z);
    for (x, z) in (-4..=4).flat_map(|x| (-4..=4).map(move |z| (x, z))) {
        for y in -2..30 {
            let b = if y < -1 { DIRT } else { [GRASS, AIR][usize::from(y >= 0)] };
            g.sim.world.set_block_anywhere_later(foot + IVec3::new(x, y, z), b);
        }
    }
    g.sim.world.set_block_anywhere_later(foot, KINDS[0].sapling);
    g.sim.grow_sapling(foot);
    let id = g.sim.world.block_anywhere_or_generate(foot);
    assert!(is_log(id), "it grew");
    g.target = Some(RayHit { block: foot, normal: IVec3::new(-1, 0, 0), id });

    assert_eq!(g.chop_progress(), Some(0.0), "a tree that can be felled");
    assert!(g.chop_mark_at().is_empty() && g.chop_prompt().is_empty(), "no target before the first swing");
    g.sim.apply(PlayerId(0), Action::ChopTree { pos: foot, at: foot.as_vec3(), from: 0 });
    assert!(g.chop_progress() > Some(0.0));
    assert_eq!(g.chop_mark_at().len(), 6, "there from the first swing on");
    assert_eq!(g.chop_prompt().len(), 4);
}
