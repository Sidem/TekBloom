use super::*;
use crate::belt_line::path;
use crate::block::{AIR, BELT, STONE, STORAGE};
use crate::factory::{Kind, Shape};
use crate::inventory::Stack;
use crate::item::{IRON_INGOT, IRON_ROD};
use crate::math::IVec3;
use crate::tests::{belt_test_slab, run_until_ready};

const EAST: u8 = 1;
const LIFTS: ItemId = ItemId::block(LIFT);
const PASS: ItemId = ItemId::block(UNDERPASS_IN);

/// A game on the test slab (y 201 is the first free level) with these stacks, everything researched if `known`.
fn game(stacks: &[(ItemId, u32)], known: bool) -> Game {
    let mut g = Game::new(2024, 3);
    run_until_ready(&mut g);
    belt_test_slab(&mut g);
    if known {
        for (t, tech) in TECHS.iter().enumerate() {
            (0..tech.units).for_each(|_| g.sim.factory.research.add_unit(t as u8));
        }
    }
    let inv = &mut g.sim.players[0].as_mut().unwrap().inventory;
    inv.slots = crate::inventory::Inventory::EMPTY.slots;
    for (slot, &(item, count)) in stacks.iter().enumerate() {
        inv.slots[slot] = Stack { item, count };
    }
    inv.selected = 0;
    g
}

/// Drags a line from `start` to `end` as the line tool does (`update_belt_line`).
fn drag(g: &mut Game, start: IVec3, end: IVec3) {
    let lifts = g.lifts_allowed(BELT.into());
    let plan = |lifts| {
        let ctx = path::Context { start_wall: None, belt_dir: &|_| None, lift_at: &|_| None };
        path::plan_with(|p| g.sim.world.get_block(p), &ctx, start, end, EAST, lifts)
    };
    let (cells, blocked) = plan(lifts);
    let wanted = Game::lifts_wanted(&cells, lifts, |n| plan(n).0);
    (g.line.cells, g.line.blocked, g.line.lifts_wanted) = (cells, blocked, wanted);
    g.assign_passes();
}

fn release(g: &mut Game) {
    let cells = std::mem::take(&mut g.line.cells);
    g.queue_build(&cells, false);
}

/// A ledge three blocks high for x >= 2, with the line dragged up onto it.
fn cliff(g: &mut Game) {
    for x in 2..=5 {
        for y in 201..204 {
            g.sim.world.set_block(IVec3::new(x, y, 0), STONE);
        }
    }
    g.teleport(0.5, 202.0, 3.5);
    drag(g, IVec3::new(-2, 201, 0), IVec3::new(5, 204, 0));
}

fn box_in_the_way(g: &mut Game) {
    g.sim.world.set_block(IVec3::new(1, 201, 0), STORAGE);
    g.teleport(0.5, 202.0, 3.5);
    drag(g, IVec3::new(-2, 201, 0), IVec3::new(4, 201, 0));
}

fn has(g: &Game, item: ItemId) -> u32 {
    g.inventory().count(item)
}

#[test]
fn missing_lifts_are_crafted_and_climb_the_cliff_by_themselves() {
    let mut g = game(&[(BELT.into(), 20), (IRON_ROD, 10)], true);
    cliff(&mut g);
    let label = g.belt_line_label();
    assert!(label.contains("Crafts 3 × Belt Lift") && !label.contains("missing"), "{label}");
    let amber = g.planned_cells().chunks(4).filter(|c| c[3] > 1).count();
    assert_eq!(amber, 3, "the lifts to be made have their own colour");
    let belts = g.line.cells.iter().filter(|c| c.piece == Piece::Belt).count() as u32;
    release(&mut g);
    assert!(g.take_line_notice().contains("Crafting 3 × Belt Lift"));
    assert!(g.take_line_notice().is_empty(), "said once");
    g.run_ticks(30);
    assert_eq!(g.sim.factory.count(Kind::Belt) as u32, belts, "the belts stand at once");
    assert_eq!(g.planned_cells().len(), 3 * 4, "the lifts still show while they are made");
    g.run_ticks(600);
    for y in 201..204 {
        assert_eq!(g.sim.factory.belt_at(IVec3::new(1, y, 0)).shape, Shape::Lift, "a lift at y {y}");
    }
    assert!(g.planned_cells().is_empty() && g.line.waiting.pieces.is_empty());
    // Two crafts of two lifts: 4 rods, 4 belts, one lift over.
    assert_eq!((has(&g, BELT.into()), has(&g, IRON_ROD), has(&g, LIFTS)), (20 - belts - 4, 6, 1));
}

#[test]
fn a_missing_underpass_is_crafted_but_never_from_the_belts_the_line_lays() {
    // Four belts for the line and four for the underpass.
    let mut g = game(&[(BELT.into(), 8)], true);
    box_in_the_way(&mut g);
    assert!(g.belt_line_label().contains("Crafts 1 × "), "{}", g.belt_line_label());
    release(&mut g);
    g.run_ticks(400);
    let at = |x| g.sim.factory.belt_at(IVec3::new(x, 201, 0)).shape;
    assert_eq!((at(0), at(2)), (Shape::Entry, Shape::Exit));
    assert_eq!((g.sim.factory.count(Kind::Belt), has(&g, BELT.into())), (6, 0));

    // One belt fewer: the line is laid whole and the underpass is named, with what it takes.
    let mut g = game(&[(BELT.into(), 7)], true);
    box_in_the_way(&mut g);
    let label = g.belt_line_label();
    assert!(label.contains("1 × ") && label.contains("missing") && label.contains("@items|Needs|"), "{label}");
    let flags: Vec<i32> = g.planned_cells().chunks(4).map(|c| c[3]).collect();
    assert_eq!(flags, [1, 1, 0, 0, 1, 1]);
    release(&mut g);
    assert!(g.take_line_notice().contains("Belt line without 1 × "));
    g.run_ticks(400);
    assert_eq!((g.sim.factory.count(Kind::Belt), has(&g, BELT.into()), has(&g, PASS)), (4, 3, 0));
}

#[test]
fn what_the_pack_holds_is_used_first_and_only_the_rest_is_made() {
    let mut g = game(&[(BELT.into(), 20), (LIFTS, 2), (IRON_INGOT, 10)], true);
    cliff(&mut g);
    assert!(g.belt_line_label().contains("Crafts 1 × Belt Lift"), "{}", g.belt_line_label());
    release(&mut g);
    g.run_ticks(20);
    let shape = |g: &Game, y| g.sim.factory.belt_at(IVec3::new(1, y, 0)).shape;
    assert_eq!((shape(&g, 201), shape(&g, 202)), (Shape::Lift, Shape::Lift));
    g.run_ticks(900);
    assert_eq!(shape(&g, 203), Shape::Lift, "made from ingots by way of rods");
}

#[test]
fn a_line_that_cannot_climb_says_which_research_it_needs() {
    let mut g = game(&[(BELT.into(), 20), (IRON_ROD, 10)], false);
    cliff(&mut g);
    let label = g.belt_line_label();
    assert!(label.contains("3 × Belt Lift missing: research Belt Lifts first"), "{label}");
    assert!(!label.contains("too big"), "the cliff isn't the trouble: {label}");
    release(&mut g);
    assert!(g.take_line_notice().contains("research Belt Lifts first"));
    g.run_ticks(300);
    assert_eq!((has(&g, IRON_ROD), g.sim.factory.count(Kind::Belt)), (10, 4), "it stops at the cliff");
}

#[test]
fn nothing_is_made_for_a_part_the_belts_do_not_reach() {
    let mut g = game(&[(BELT.into(), 2), (IRON_ROD, 10)], true);
    cliff(&mut g);
    assert!(!g.belt_line_label().contains("Crafts"), "{}", g.belt_line_label());
    release(&mut g);
    g.run_ticks(300);
    assert_eq!((has(&g, IRON_ROD), has(&g, LIFTS)), (10, 0));
}

#[test]
fn cancelling_the_craft_gives_up_the_pieces() {
    let mut g = game(&[(BELT.into(), 20), (IRON_ROD, 10)], true);
    cliff(&mut g);
    release(&mut g);
    g.run_ticks(20);
    assert_eq!(g.line.waiting.pieces.len(), 3);
    g.act(Action::CancelCraft { order: 0 });
    g.run_ticks(IDLE_TICKS + 10);
    assert!(g.line.waiting.pieces.is_empty());
    assert_eq!((has(&g, IRON_ROD), g.sim.world.get_block(IVec3::new(1, 201, 0))), (10, Some(AIR)));
}

#[test]
fn a_piece_waits_for_the_player_to_step_out_of_its_cell() {
    let mut g = game(&[(BELT.into(), 8)], true);
    box_in_the_way(&mut g);
    release(&mut g);
    g.teleport(2.5, 201.0, 0.5); // where the exit goes
    g.run_ticks(500);
    if g.body_blocks(UNDERPASS_IN, IVec3::new(2, 201, 0)) {
        assert_eq!((has(&g, PASS), g.line.waiting.pieces.len()), (1, 1), "made, and still to be placed");
    }
    g.teleport(0.5, 202.0, 3.5);
    g.run_ticks(60);
    assert_eq!((has(&g, PASS), g.sim.factory.belt_at(IVec3::new(2, 201, 0)).shape), (0, Shape::Exit));
}
