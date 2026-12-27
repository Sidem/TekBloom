use super::*;
use crate::action::Action;
use crate::block::{BELT, MINER, STONE, STORAGE};
use crate::item::{IRON_INGOT, IRON_PLATE, IRON_ROD};
use crate::sim::{PlayerId, Sim};

const P: PlayerId = PlayerId(0);

fn parts(sim: &Sim, wants: &[(ItemId, u32)], stock: &[(ItemId, u32)]) -> Parts {
    let there = |i| stock.iter().find(|s| s.0 == i).map_or(0, |s| s.1);
    parts_for(&sim.player(P).unwrap().inventory, &sim.factory.research, false, wants, &there)
}

#[test]
fn what_lies_in_boxes_is_fetched_and_the_rest_comes_down_to_what_hands_cannot_make() {
    let mut sim = Sim::new(7, 2);
    sim.apply(P, Action::Give { item: IRON_INGOT, count: 3 });
    // 12 belts: 8 are in a box, the other 4 are a plate and a rod, which are the three ingots carried.
    let got = parts(&sim, &[(BELT.into(), 12)], &[(BELT.into(), 8)]);
    assert_eq!(got.fetch, [(BELT.into(), 8)]);
    assert!(got.short.is_empty());
    // One more belt takes another three ingots; a smelter makes those.
    let got = parts(&sim, &[(BELT.into(), 13)], &[(BELT.into(), 8)]);
    assert_eq!(got.short, [(IRON_INGOT, 3)]);
}

#[test]
fn two_parts_never_count_the_same_supply_twice() {
    let sim = Sim::new(7, 2);
    let got = parts(&sim, &[(IRON_PLATE, 5), (IRON_ROD, 5)], &[(IRON_PLATE, 5), (IRON_INGOT, 3)]);
    assert_eq!(got.fetch, [(IRON_PLATE, 5), (IRON_INGOT, 3)]);
    assert_eq!(got.short, [(IRON_INGOT, 2)]);
}

#[test]
fn raw_materials_are_what_comes_out_of_the_ground() {
    let raw = raw_for(&[(MINER.into(), 2), (STORAGE.into(), 1), (STONE.into(), 4)]);
    let name = |i: &(ItemId, u32)| crate::item::name(i.0);
    assert!(
        raw.iter().all(|r| !name(r).contains("Ingot") && !name(r).contains("Plate")),
        "{:?}",
        raw.iter().map(name).collect::<Vec<_>>()
    );
    assert!(raw.contains(&(STONE.into(), 4)), "stone is its own raw material");
    assert!(raw.windows(2).all(|w| w[0].1 >= w[1].1), "most first");
    assert!(raw_for(&[]).is_empty());
}

/// The playtest's case (`CRAFT-NEED`): ingots in the pack but no stone. Plates and rods are made on the way; only the
/// stone is missing. An empty pack is short of ingots, not of plates.
#[test]
fn only_what_cannot_be_made_counts_as_missing() {
    use crate::block::{COAL_MINER, GENERATOR, STONE};
    use crate::item::{IRON_INGOT, IRON_PLATE, IRON_ROD};
    let research = Research::default();
    let row = |id| RECIPES.iter().position(|r| r.output == ItemId::block(id)).unwrap() as u16;
    let mut inv = Inventory::default();
    inv.add(IRON_INGOT, 20);
    let state = |inv: &Inventory, item| {
        inputs_for(inv, &research, false, row(COAL_MINER)).0.into_iter().find(|i| i.item == item).unwrap()
    };
    for part in [IRON_PLATE, IRON_ROD] {
        assert_eq!((state(&inv, part).state, state(&inv, part).from), (InputState::Makeable, IRON_INGOT));
    }
    assert_eq!(state(&inv, STONE.into()).state, InputState::Missing);
    assert_eq!(inputs_for(&inv, &research, false, row(COAL_MINER)).1, [(STONE.into(), 8)]);

    inv.add(STONE.into(), 8);
    assert_eq!(state(&inv, STONE.into()).state, InputState::InPack);
    assert!(inputs_for(&inv, &research, false, row(COAL_MINER)).1.is_empty());

    // Parts of parts: an empty pack is short of raw things only, never of a part a hand recipe makes.
    let (inputs, short) = inputs_for(&Inventory::default(), &research, false, row(GENERATOR));
    assert!(inputs.iter().all(|i| i.state == InputState::Missing));
    assert!(!short.is_empty() && short.iter().all(|s| !RECIPES.iter().any(|r| r.output == s.0)), "{short:?}");
}
