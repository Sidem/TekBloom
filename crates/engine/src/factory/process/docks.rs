//! The railway's docks as spec rows: the loading dock (belts fill it, a train stopped on it takes the items) and the
//! unloading dock (a train gives it its cargo, belts empty it). Both hold items like a silo (`Pick::Load`,
//! `Pick::Unload`, `Pick::stores`); the trade with a train is `factory/trains/docks.rs`. A dock is a piece of rail:
//! one cell standing on a straight rail node and taking its place (`factory/rail/pieces.rs`), its track along the
//! model's z. Belts feed it and empty it from the sides; the cars run through the middle, so its mesh keeps out of the
//! space a car needs (`CAR_HALF` either side, below `CAR_TOP`; `clear` in `tools/sculta/families/loading_dock.mjs`).
//! To add another dock kind: a spec row here, its mesh, a `Pick` and its arm in `trade`.

use crate::block::{LOADING_DOCK, UNLOADING_DOCK};

use super::super::footprint::Footprint;
use super::model::{part, Look};
use super::specs::{Energy, Pick, ProcessSpec, ProcessTier};

/// Slots of a dock's store: two wagons' worth.
const SLOTS: usize = 48;

const TIER: [ProcessTier; 1] = [ProcessTier { energy: Energy::Recipe, speed: 1000, fuel: 0, power: 0 }];

pub const LOADING_DOCK_SPEC: ProcessSpec = ProcessSpec {
    block: LOADING_DOCK,
    categories: &[],
    pick: Pick::Load,
    buffers: [0, 0, SLOTS],
    side: 0,
    tiers: &TIER,
    footprint: Footprint { size: [1, 1, 1], ports: &[] },
    verb: "Loading",
    products: "items",
    waiting: "",
    map_colour: 0xe0a030,
    compute: 0,
    // The goods falling from the nose into the wagon.
    parts: &[part([0.0, (CAR_TOP + WAGON_TOP) / 2.0, 0.0], [0.16, CAR_TOP - WAGON_TOP, 0.16], Look::Pour)],
};

pub const UNLOADING_DOCK_SPEC: ProcessSpec = ProcessSpec {
    block: UNLOADING_DOCK,
    categories: &[],
    pick: Pick::Unload,
    buffers: [0, 0, SLOTS],
    side: 0,
    tiers: &TIER,
    footprint: Footprint { size: [1, 1, 1], ports: &[] },
    verb: "Unloading",
    products: "items",
    waiting: "",
    map_colour: 0x30a0e0,
    compute: 0,
    parts: &[part([0.0, -0.27, 0.0], [0.14, 0.32, 0.14], Look::Pour)],
};

/// The space a car runs through, from the cell's centre: half its width, and its roof.
#[cfg(test)]
pub const CAR_HALF: f32 = 0.56;
pub const CAR_TOP: f32 = 1.12;
/// The wagon's rim (`trains/model.rs`), where a loading dock's goods land.
const WAGON_TOP: f32 = 0.7;
