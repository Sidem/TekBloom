//! Items after `EXTRA` in `item.rs`, which is full: **new items are appended here**, in id order. To add one: a
//! constant and its row. So far: the Mk2 and Mk3 of the processing machines that had none (`factory/tiers.rs`) and of
//! the personal drone (`helpers/drone/`).

use super::rows::device;
use super::{ItemDef, ItemId, MAX_STACK};
use crate::block::{self, tex, AIR, FACE_BOTTOM, FACE_SIDE, FACE_TOP};

pub const CRUSHER_MK2: ItemId = ItemId(536);
pub const CRUSHER_MK3: ItemId = ItemId(537);
pub const WASHER_MK2: ItemId = ItemId(538);
pub const WASHER_MK3: ItemId = ItemId(539);
pub const ARC_FURNACE_MK2: ItemId = ItemId(540);
pub const ARC_FURNACE_MK3: ItemId = ItemId(541);
pub const ELECTROLYTIC_CELL_MK2: ItemId = ItemId(542);
pub const ELECTROLYTIC_CELL_MK3: ItemId = ItemId(543);
pub const REFINERY_MK2: ItemId = ItemId(544);
pub const REFINERY_MK3: ItemId = ItemId(545);
pub const CRACKER_MK2: ItemId = ItemId(546);
pub const CRACKER_MK3: ItemId = ItemId(547);
pub const CHEMICAL_PLANT_MK2: ItemId = ItemId(548);
pub const CHEMICAL_PLANT_MK3: ItemId = ItemId(549);
pub const PERSONAL_DRONE_MK2: ItemId = ItemId(550);
pub const PERSONAL_DRONE_MK3: ItemId = ItemId(551);

pub(super) const APPENDED: [ItemDef; 16] = [
    tier("Crusher Mk2", block::CRUSHER),
    tier("Crusher Mk3", block::CRUSHER),
    tier("Ore Washer Mk2", block::WASHER),
    tier("Ore Washer Mk3", block::WASHER),
    tier("Arc Furnace Mk2", block::ARC_FURNACE),
    tier("Arc Furnace Mk3", block::ARC_FURNACE),
    tier("Electrolytic Cell Mk2", block::ELECTROLYTIC_CELL),
    tier("Electrolytic Cell Mk3", block::ELECTROLYTIC_CELL),
    tier("Refinery Mk2", block::REFINERY),
    tier("Refinery Mk3", block::REFINERY),
    tier("Cracker Mk2", block::CRACKER),
    tier("Cracker Mk3", block::CRACKER),
    tier("Chemical Plant Mk2", block::CHEMICAL_PLANT),
    tier("Chemical Plant Mk3", block::CHEMICAL_PLANT),
    device("Personal Drone Mk2", tex::PERSONAL_DRONE, [0.6, 0.25, 0.6]),
    device("Personal Drone Mk3", tex::PERSONAL_DRONE, [0.6, 0.25, 0.6]),
];

/// A tier of a machine block, wearing that block's faces (the icon adds the tier chip).
const fn tier(name: &'static str, of: block::BlockId) -> ItemDef {
    let f = block::DEFS[of as usize].faces;
    let tex = [f[FACE_TOP], f[FACE_SIDE], f[FACE_BOTTOM]];
    ItemDef { name, stack: MAX_STACK, tex, size: [1.0; 3], places: AIR }
}
