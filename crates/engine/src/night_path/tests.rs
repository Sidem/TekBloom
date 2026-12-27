use super::*;
use crate::block::{AIR, STONE};
use crate::daytime::{is_dark, DAY_TICKS};
use crate::item::ItemId;
use crate::sim::FirstDay;
use crate::tests::run_until_ready;

/// A flat stone floor high in the air to walk on: feet at y = 201.
fn floor() -> Game {
    let mut g = Game::new(7, 3);
    run_until_ready(&mut g);
    let p = g.body().pos.floor();
    let top = p.y + 40;
    g.fill_blocks(p.x - 12, top, p.z - 12, p.x + 12, top, p.z + 12, STONE);
    g.fill_blocks(p.x - 12, top + 1, p.z - 12, p.x + 12, top + 5, p.z + 12, AIR);
    g
}

#[test]
fn the_way_goes_round_a_wall_and_up_a_step() {
    let mut g = floor();
    let p = g.body().pos.floor() + IVec3::new(0, 41, 0);
    // A wall across the straight line with a way round it, and the goal on a one-block step.
    g.fill_blocks(p.x + 3, p.y, p.z - 6, p.x + 3, p.y + 2, p.z + 2, STONE);
    g.fill_blocks(p.x + 6, p.y, p.z - 1, p.x + 9, p.y, p.z + 1, STONE);
    let to = p + IVec3::new(8, 1, 0);
    let way = search(&g.sim.world, p, to);
    assert_eq!(way[0], p);
    let last = way[way.len() - 1];
    assert!((last.x - to.x).abs() + (last.z - to.z).abs() <= 1 && last.y == to.y, "{last:?}");
    for w in way.windows(2) {
        assert_eq!((w[0].x - w[1].x).abs() + (w[0].z - w[1].z).abs(), 1, "one column at a time");
        assert!((w[0].y - w[1].y).abs() <= 1);
        assert!(open(&g.sim.world, w[1]) && open(&g.sim.world, w[1] + UP), "through nothing solid");
    }
    assert!(way.iter().any(|c| c.z > p.z + 2), "round the wall's end");
}

#[test]
fn walled_in_it_still_points_the_right_way() {
    let mut g = floor();
    let p = g.body().pos.floor() + IVec3::new(0, 41, 0);
    g.fill_blocks(p.x + 5, p.y, p.z - 12, p.x + 5, p.y + 3, p.z + 12, STONE);
    let way = search(&g.sim.world, p, p + IVec3::new(9, 0, 0));
    assert_eq!(way[way.len() - 1].x, p.x + 4, "up to the wall");
}

#[test]
fn the_first_night_leads_from_the_torch_to_the_bed_and_the_morning() {
    let mut g = Game::new_normal(1337, 4);
    run_until_ready(&mut g);
    let bunk = g.sim.opening.and_then(|o| o.hut).expect("a hut").bunk;
    assert_ne!(g.quest_recommended(), crate::quests::TORCH_QUEST_ID as i32, "not before there is a torch or a grid");
    // Torches made: the evening may come, and the torch quest is the main one until one is placed and held.
    g.sim.codex.record(ItemId::block(crate::block::TORCH));
    g.run_ticks(2);
    assert_eq!(g.sim.first_day, FirstDay::Fair);
    assert_eq!(g.quest_recommended(), crate::quests::TORCH_QUEST_ID as i32);
    g.sim.quests.mark(crate::quests::TORCH_QUEST_ID);
    assert_eq!(g.quest_recommended(), BED_QUEST_ID as i32);
    assert_eq!(g.quest_ctx().opening.and_then(|o| o.hut).map(|h| h.bunk), Some(bunk));

    // The lights lead to the bed and end beside it.
    g.write_night_path(g.render_eye, 0.0, 0.1);
    let way = &g.night_path.way;
    let last = way[way.len() - 1];
    assert!((last.x - bunk.x).abs() + (last.z - bunk.z).abs() <= 2, "from {:?} to {last:?}, bed {bunk:?}", way[0]);
    assert!(g.halos.len() >= 3 * HALO_FLOATS, "lights on the way and the bed's glow");

    // In bed until morning: the quest is done, the lights are gone and the main line goes on.
    g.sim.tick = DAY_TICKS * 21 / 24;
    assert!(is_dark(g.sim.cal()));
    let me = g.local;
    g.act_as(me, crate::action::Action::Rest(crate::rest::Lying { at: bunk, pace: 40 }));
    g.run_ticks(2);
    assert!(g.sim.rest.of(me).is_some(), "the open roof does not keep anyone up");
    for _ in 0..DAY_TICKS {
        g.sim.step();
        g.sim.events.clear();
        if g.sim.rest.of(me).is_none() {
            break;
        }
    }
    assert!(!is_dark(g.sim.cal()));
    g.run_ticks(61);
    assert!(g.quest_is_done(BED_QUEST_ID as u32));
    assert_ne!(g.quest_recommended(), BED_QUEST_ID as i32);
}
