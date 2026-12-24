//! Loose stock: which goods ride a belt as heaps, and the logs of every wood (round, though blocks), each as thick as its
//! trunk in the world. Every other good is a Sculta model (`tools/sculta/items`).

use super::shapes::bar_x;
use super::Part;
use crate::block::{self, tex};
use crate::item::{
    ItemId, CRUSHED_BAUXITE, CRUSHED_COPPER, CRUSHED_IRON, FIRST_WOOD_LOG, PIGMENT_BLACK, PIGMENT_BLUE, PIGMENT_GREEN,
    PIGMENT_RED, PIGMENT_WHITE, PIGMENT_YELLOW, QUICKLIME, SULFUR, WASHED_BAUXITE, WASHED_COPPER, WASHED_IRON,
};

/// Whether `item` is a heap of loose stuff (crushed and washed ore, sulfur, quicklime): small lumps that ride a belt
/// bigger than their proportions say (`factory::belt::ride_unit`).
pub fn is_heap(item: ItemId) -> bool {
    is_mixed_pigment(item)
        || matches!(
            item,
            CRUSHED_IRON
                | CRUSHED_COPPER
                | CRUSHED_BAUXITE
                | WASHED_IRON
                | WASHED_COPPER
                | WASHED_BAUXITE
                | SULFUR
                | QUICKLIME
                | PIGMENT_RED
                | PIGMENT_GREEN
                | PIGMENT_BLACK
                | PIGMENT_WHITE
                | PIGMENT_YELLOW
        )
}

/// Whether `item` is a mixed-hue pigment (ids `PIGMENT_BLUE` on, in order).
fn is_mixed_pigment(item: ItemId) -> bool {
    item.0.checked_sub(PIGMENT_BLUE.0).is_some_and(|i| (i as usize) < block::TINT_COUNT)
}

pub(super) fn parts(item: ItemId) -> &'static [Part] {
    match item {
        LOG_ITEM => &OAK_LOG,
        BIRCH_ITEM => &BIRCH_LOG_MODEL,
        SNAG_ITEM => &SNAG_LOG_MODEL,
        id if (FIRST_WOOD_LOG.0..FIRST_WOOD_LOG.0 + WOOD_LOGS.len() as u16).contains(&id.0) => {
            &WOOD_LOGS[(id.0 - FIRST_WOOD_LOG.0) as usize]
        }
        _ => &[],
    }
}

const LOG_ITEM: ItemId = ItemId::block(block::LOG);
const BIRCH_ITEM: ItemId = ItemId::block(block::BIRCH_LOG);
const SNAG_ITEM: ItemId = ItemId::block(block::SNAG_LOG);

/// A log lying along x, as round and as thick as its trunk in the world (`mesher/logs.rs` `radius`), end grain on its
/// cut ends, resting on the cube's floor.
const fn log(d: f32, side: u16) -> [Part; 1] {
    let mut p = bar_x([0.0, -0.5 + d * 0.5, 0.0], 0.92, d, side);
    p.tex = [tex::LOG_TOP, side, tex::LOG_TOP];
    [p]
}
const OAK_LOG: [Part; 1] = log(0.8, tex::LOG_SIDE);
const BIRCH_LOG_MODEL: [Part; 1] = log(0.6, tex::BIRCH_SIDE);
const SNAG_LOG_MODEL: [Part; 1] = log(0.7, tex::DEAD_SIDE);
/// The other woods' logs (item::FIRST_WOOD_LOG order), each as thick as its trunk, then a bamboo cane.
static WOOD_LOGS: [[Part; 1]; 9] = [
    log(0.6, tex::BIRCH_SIDE),
    log(0.72, tex::PINE_SIDE),
    log(0.68, tex::PALM_SIDE),
    log(0.76, tex::CHERRY_SIDE),
    log(0.84, tex::BAOBAB_SIDE),
    log(0.76, tex::ACACIA_SIDE),
    log(0.84, tex::REDWOOD_SIDE),
    log(0.72, tex::EUCALYPTUS_SIDE),
    log(0.26, tex::BAMBOO_SIDE),
];
