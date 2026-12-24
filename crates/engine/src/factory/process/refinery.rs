//! The refinery, the cracker, the chemical plant and the electrolyser (Milestone 10): chemistry processors, ordinary recipe machines
//! (`Pick::ByInput`, categories `Distilling` and `Cracking`; the plant is `Pick::Chosen`, `Chemistry`) that also take
//! **water** from a pipe: a blue inlet on the left side (`Role::Water`; `steam.rs` links it and `draw_water` fills
//! the machine's small tank, a few units) and a recipe's `water_use` units are spent when a batch starts. With the
//! tank empty a machine reports `NoWater` and waits.
//!
//! - **Shells go through:** Distil turns 3 crude oil barrels into a naphtha, a diesel and a heavy oil barrel
//!   and a sulfur; Crack turns 2 heavy oil barrels into a naphtha and a diesel barrel. The first output leaves
//!   the front, the others the side hatches on the right (a mixed belt: the player sorts it with filters). A full
//!   stream stops the machine (`Status::OutputFull`, with the stream named), so using or storing every one is the
//!   game. Numbers: docs/TECH_ERAS.md section 6. The plant (plastic, acid, lubricant) hands the empty barrels
//!   back through its side hatch.
//!
//! To add a chemistry machine: a spec row here, a `Category`, a block and a `MACHINES` row.

use crate::block::{CHEMICAL_PLANT, CRACKER, ELECTROLYSER, REFINERY};

use super::super::footprint::{Footprint, Port, Role, Side, Which};
use super::parts::{banded, maker};
use super::{Energy, Pick, ProcessSpec, ProcessTier};
use crate::recipes::Category;

#[cfg(test)]
mod tests;

const IN_BACK: Port = Port { side: Side::Back, role: Role::In, cell: Which::All };
const OUT_FRONT: Port = Port { side: Side::Front, role: Role::Out, cell: Which::All };
const SIDE_RIGHT: Port = Port { side: Side::Right, role: Role::Side, cell: Which::All };

pub const REFINERY_SPEC: ProcessSpec = ProcessSpec {
    block: REFINERY,
    categories: &[Category::Distilling],
    pick: Pick::ByInput,
    buffers: [1, 0, 1],
    side: 3,
    tiers: &[
        ProcessTier { energy: Energy::Electric, speed: 1000, fuel: 0, power: 150 },
        ProcessTier { energy: Energy::Electric, speed: 2000, fuel: 0, power: 300 },
        ProcessTier { energy: Energy::Electric, speed: 3000, fuel: 0, power: 450 },
    ],
    footprint: Footprint {
        size: [3, 3, 4],
        ports: &[IN_BACK, OUT_FRONT, SIDE_RIGHT, Port { side: Side::Left, role: Role::Water, cell: Which::Nth(1) }],
    },
    verb: "Distilling",
    products: "naphtha",
    waiting: "Waiting for crude oil barrels",
    map_colour: 0x6a7a8e,
    compute: 0,
    parts: &banded([3.0, 3.0, 4.0]),
};

pub const CRACKER_SPEC: ProcessSpec = ProcessSpec {
    block: CRACKER,
    categories: &[Category::Cracking],
    pick: Pick::ByInput,
    buffers: [1, 0, 1],
    side: 1,
    tiers: &[
        ProcessTier { energy: Energy::Electric, speed: 1000, fuel: 0, power: 90 },
        ProcessTier { energy: Energy::Electric, speed: 2000, fuel: 0, power: 180 },
        ProcessTier { energy: Energy::Electric, speed: 3000, fuel: 0, power: 270 },
    ],
    footprint: Footprint {
        size: [2, 2, 3],
        ports: &[IN_BACK, OUT_FRONT, SIDE_RIGHT, Port { side: Side::Left, role: Role::Water, cell: Which::Nth(0) }],
    },
    verb: "Cracking",
    products: "naphtha",
    waiting: "Waiting for heavy oil barrels",
    map_colour: 0x96705f,
    compute: 0,
    parts: &banded([2.0, 2.0, 3.0]),
};

/// The chemical plant: the player chooses plastic, acid or lubricant in its panel (`Pick::Chosen`). Belts bring the
/// inputs in at the back, the product leaves the front, and plastic's two spare shells the side hatches.
pub const PLANT_SPEC: ProcessSpec = ProcessSpec {
    block: CHEMICAL_PLANT,
    categories: &[Category::Chemistry],
    pick: Pick::Chosen,
    buffers: [3, 0, 1],
    side: 1,
    tiers: &[
        ProcessTier { energy: Energy::Electric, speed: 1000, fuel: 0, power: 120 },
        ProcessTier { energy: Energy::Electric, speed: 2000, fuel: 0, power: 240 },
        ProcessTier { energy: Energy::Electric, speed: 3000, fuel: 0, power: 360 },
    ],
    footprint: Footprint {
        size: [3, 2, 3],
        ports: &[IN_BACK, OUT_FRONT, SIDE_RIGHT, Port { side: Side::Left, role: Role::Water, cell: Which::Nth(0) }],
    },
    verb: "Making",
    products: "plastic, acid, lubricant or batteries",
    waiting: "",
    map_colour: 0x5fa88f,
    compute: 0,
    parts: &banded([3.0, 2.0, 3.0]),
};

/// The electrolyser splits water into hydrogen and oxygen barrels (`Splitting`): empties in at the back, hydrogen out
/// of the front and oxygen from the right-hand hatch.
pub const ELECTROLYSER_SPEC: ProcessSpec = ProcessSpec {
    block: ELECTROLYSER,
    categories: &[Category::Splitting],
    pick: Pick::ByInput,
    buffers: [1, 0, 1],
    side: 1,
    tiers: &[ProcessTier { energy: Energy::Electric, speed: 1000, fuel: 0, power: 500 }],
    footprint: Footprint {
        size: [2, 2, 2],
        ports: &[IN_BACK, OUT_FRONT, SIDE_RIGHT, Port { side: Side::Left, role: Role::Water, cell: Which::Nth(0) }],
    },
    verb: "Splitting",
    products: "hydrogen",
    waiting: "Waiting for empty barrels",
    map_colour: 0x4f86a8,
    compute: 0,
    parts: &maker([2.0, 2.0, 2.0]),
};
