use super::*;
use crate::action::Action;
use crate::block::{COAL_ORE, SMELTER, STONE};
use crate::item::IRON_INGOT;

fn to_the_belt(g: &mut Game) {
    let o = g.sim.opening.unwrap();
    g.act(Action::BreakBlock { pos: o.loose });
    g.run_ticks(1);
    g.give(BELT, 1);
    g.run_ticks(1);
}

/// `ONB-PICK`: with the belt in the pack but nothing in hand, the tip names the slot; scrolling away brings it back.
#[test]
fn the_belt_is_taken_in_hand_before_it_is_placed() {
    let mut g = Game::new_normal(2024, 2);
    to_the_belt(&mut g);
    assert_eq!(g.opening_now(), Step::Select);
    let slot = g.slot_of(BELT.into()).unwrap();
    assert!(slot < HOTBAR_SLOTS);
    let text = g.select_text();
    assert!(text.contains(&format!("[{}]", slot + 1)) && text.contains("scroll"), "{text}");
    assert_eq!(g.guide_target_now(), Some((TARGET_HOTBAR, slot as i32)));
    assert!(g.opening_prompt().is_none(), "no right-click prompt with empty hands");
    assert!(!g.opening_boxes().is_empty(), "the gap stays outlined");

    g.act(Action::SelectSlot { slot: slot as u8 });
    g.run_ticks(1);
    assert_eq!(g.opening_now(), Step::Place);
    assert!(g.opening_prompt().is_some() && g.guide_target().is_empty());
    g.act(Action::SelectSlot { slot: ((slot + 1) % HOTBAR_SLOTS) as u8 });
    g.run_ticks(1);
    assert_eq!(g.opening_now(), Step::Select, "scrolled away again");
}

/// Outside the hotbar the tip leads through the backpack, and the ring sits on the slot there.
#[test]
fn an_item_in_the_backpack_is_pointed_at_there() {
    let mut g = Game::new_normal(2024, 2);
    to_the_belt(&mut g);
    let inv = &mut g.sim.players[0].as_mut().unwrap().inventory;
    let slot = inv.slots.iter().position(|s| s.item == BELT.into() && s.count > 0).unwrap();
    inv.slots.swap(slot, HOTBAR_SLOTS + 3);
    assert!(g.select_text().contains("[E]"), "{}", g.select_text());
    assert!(g.guide_target().is_empty(), "nothing on the HUD to ring");
    g.set_open_panel("build", 0, 0, 0);
    assert!(g.select_text().contains("[Shift]"), "{}", g.select_text());
    assert_eq!(g.guide_target_now(), Some((TARGET_PACK, HOTBAR_SLOTS as i32 + 3)));
}

/// A miner is only asked into the hand near its patch: on the walk the tip keeps saying where to go.
#[test]
fn a_miner_is_taken_in_hand_at_the_patch() {
    let mut g = Game::new_normal(2024, 2);
    let o = g.sim.opening.as_mut().unwrap();
    o.progress = Progress::Mining;
    let coal = o.coal.unwrap();
    g.give(COAL_MINER, 1);
    g.run_ticks(1);
    assert_eq!(g.opening_now(), Step::PlaceCoal);
    g.teleport(f64::from(coal.x) + 3.5, f64::from(coal.y) + 1.0, f64::from(coal.z) + 0.5);
    assert_eq!(g.opening_now(), Step::Select);
    assert!(g.guide_goal().is_some(), "the map mark stays");
}

/// `ONB-PANEL`: an open panel changes the words to the click inside it and rings the button.
#[test]
fn open_panels_change_the_words_and_ring_the_button() {
    let mut g = Game::new_normal(2024, 2);
    let o = g.sim.opening.unwrap();
    g.sim.opening.as_mut().unwrap().progress = Progress::Fixed;
    let text = |g: &Game| g.opening_text(g.opening_step());
    assert_eq!(g.opening_now(), Step::Take);
    assert!(text(&g).contains("[Right-click]"), "{}", text(&g));
    g.set_open_panel("box", o.out.x, o.out.y, o.out.z);
    assert!(text(&g).contains("Press Take all"), "{}", text(&g));
    assert_eq!(g.guide_target(), "take-all:0");

    g.act(Action::TakeContents { pos: o.out });
    g.run_ticks(2);
    assert_eq!(g.opening_now(), Step::Craft);
    assert!(text(&g).contains("Close this"), "the box is still open: {}", text(&g));
    g.set_open_panel("build", 0, 0, 0);
    assert!(text(&g).contains("Follow the ring"), "{}", text(&g));
    assert_eq!(g.guide_target_now(), Some((TARGET_RECIPE, i32::from(COAL_MINER))));

    // A cold miner's panel rings the coal button until it is lit.
    g.set_open_panel("", 0, 0, 0);
    let coal = o.coal.unwrap();
    let at = coal + IVec3::new(0, 1, 0);
    g.give(COAL_MINER, 1);
    g.run_ticks(1);
    let slot = g.slot_of(COAL_MINER.into()).unwrap() as u8;
    g.act(Action::PlaceBlock { pos: at, slot, facing: 0, against: coal });
    g.run_ticks(1);
    g.set_open_panel("machine", at.x, at.y, at.z);
    assert_eq!(g.opening_now(), Step::FuelCoal);
    assert_eq!(g.guide_target_now(), Some((TARGET_PUT_IN, i32::from(COAL_ORE))));
    g.insert_into_machine_count(at.x, at.y, at.z, COAL_ORE, 2);
    g.run_ticks(1);
    assert!(g.guide_target().is_empty(), "lit");
}

/// `START-KIT`: once the miners run the guide says the furnace and boxes were a gift; crafting either one ends it, and
/// it is saved.
#[test]
fn the_start_kit_is_explained_until_one_is_crafted() {
    let mut g = Game::new_normal(2024, 2);
    g.sim.opening.as_mut().unwrap().progress = Progress::Over;
    assert_eq!(g.opening_now(), Step::StartKit);
    assert_eq!(g.guide_craft(), [SMELTER, STORAGE]);
    g.give(STONE, 32);
    g.give(IRON_INGOT.0, 1);
    g.run_ticks(1);
    let recipe = crate::recipes::RECIPES.iter().position(|r| r.output == SMELTER.into()).unwrap();
    assert!(g.craft(recipe as u32, 1) == 1, "a furnace takes only stone");
    g.skip_time(20.0);
    assert_eq!(g.opening_now(), Step::Done);
    let loaded = Game::load(&g.save(), 2).unwrap();
    assert_eq!(loaded.opening_now(), Step::Done);
}

/// The gift can also just be read: the pack often pays for neither, so looking at the two and closing the menu will do.
#[test]
fn the_start_kit_needs_no_crafting() {
    let mut g = Game::new_normal(2024, 2);
    g.sim.opening.as_mut().unwrap().progress = Progress::Over;
    g.set_open_panel("box", 0, 0, 0);
    g.set_open_panel("", 0, 0, 0);
    assert_eq!(g.opening_now(), Step::StartKit, "another panel is not it");
    g.set_open_panel("build", 0, 0, 0);
    assert_eq!(g.opening_now(), Step::StartKit, "it is explained while the menu is open");
    assert!(g.guide_target().is_empty(), "nothing to press that does nothing");
    let loaded = Game::load(&g.save(), 2).unwrap();
    assert_eq!(loaded.opening_now(), Step::Done, "a loaded world doesn't say it again");
    g.set_open_panel("", 0, 0, 0);
    assert_eq!(g.opening_now(), Step::Done);
}

/// The Craft step over an open box counts the ingots like the card without one, and says to close it.
#[test]
fn the_craft_step_over_a_box_says_what_is_missing() {
    let mut g = Game::new_normal(2024, 2);
    let o = g.sim.opening.unwrap();
    g.sim.opening.as_mut().unwrap().progress = Progress::Mining;
    assert_eq!(g.opening_now(), Step::Craft);
    g.give(IRON_INGOT.0, 32);
    g.give(STONE, 16);
    g.run_ticks(1);
    g.set_open_panel("box", o.source.x, o.source.y, o.source.z);
    let text = g.opening_text(g.opening_step());
    assert_eq!(text, format!("{} (Close this with [E] first.)", g.craft_opening_text()));
}
