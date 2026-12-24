//! The upgrader (research: Assembly): a 2×2×2 processor (`Pick::Chosen`, `Category::Refit`) that raises a Mk1 item to the tier
//! the player chooses. Belts bring the Mk1 item and the kits of every step up to that tier; the kits are used up and the
//! tier's item comes out of the front. The recipes are one row per tier (`recipes/refit.rs`), derived from `FAMILIES`,
//! so a new tier or family needs nothing here. Behaviour is the generic processor's; this file is only the spec row.
//!
//! To change its pace or price: [`STEP_KW`] and the recipe rows' seconds (`recipes/refit.rs`).

use crate::block::{tex, UPGRADER};
use crate::recipes::Category;

use super::super::footprint::{Footprint, Port, Role, Side, Which};
use super::model::{part, Look, Part};
use super::{Energy, Pick, ProcessSpec, ProcessTier};

pub(super) mod view;

#[cfg(test)]
mod tests;

/// What it draws while it works, in kW.
const STEP_KW: u32 = 30;

pub const UPGRADER_SPEC: ProcessSpec = ProcessSpec {
    block: UPGRADER,
    categories: &[Category::Refit],
    pick: Pick::Chosen,
    // The Mk1 item and up to four kinds of kit (green, blue, violet, gold).
    buffers: [5, 0, 1],
    side: 0,
    tiers: &[ProcessTier { energy: Energy::Electric, speed: 1000, fuel: 0, power: STEP_KW }],
    footprint: Footprint {
        size: [2, 2, 2],
        ports: &[
            Port { side: Side::Back, role: Role::In, cell: Which::All },
            Port { side: Side::Left, role: Role::In, cell: Which::All },
            Port { side: Side::Right, role: Role::In, cell: Which::All },
            Port { side: Side::Front, role: Role::Out, cell: Which::All },
        ],
    },
    verb: "Upgrading",
    products: "upgraded items",
    waiting: "",
    map_colour: 0x7a5bd6,
    compute: 0,
    parts: &PARTS,
};

/// A banded plinth under the Sculta press, whose beam (boxed here for the display's sake) carries the product.
const PARTS: [Part; 4] = [
    part([0.0, -0.9, 0.0], [1.96, 0.2, 1.96], Look::Band(tex::FRAME)),
    part([0.0, 0.76, -0.6], [1.52, 0.2, 0.3], Look::Tex([tex::FRAME; 3])),
    part([0.0, 0.0, 0.0], [1.9, 1.7, 1.9], Look::Upgrader),
    part([0.0, 1.16, -0.6], super::parts::DISPLAY, Look::Product),
];
