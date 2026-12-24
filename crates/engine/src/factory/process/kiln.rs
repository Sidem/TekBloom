//! Glass Kiln (`block::GLASS_KILN`, L-COLOUR): a brick-and-iron burner furnace that melts glass, sand or quartz
//! together with any of the 16 pigments into stained glass (`recipes/glass.rs`), and fires clay into terracotta, kaolin
//! and granite into porcelain, and porcelain with a pigment into glazed tiles (`Category::Firing`, `recipes/clay.rs`).
//!
//! Uses `Pick::ByInput` with 2 input slots + 1 fuel slot + 1 output slot (`SINGLE` 1×1×1 footprint), so players can
//! drop or belt-feed any silica source (`GLASS`, `SAND` or `QUARTZ_ORE`) plus any pigment and coal/charcoal/wood fuel,
//! and the kiln automatically melts the matching stained glass colour.

use crate::block::{tex, GLASS_KILN};
use crate::recipes::Category;

use super::super::footprint::SINGLE;
use super::model::{part, Look, Part};
use super::specs::{Energy, Pick, ProcessSpec, ProcessTier};

pub(super) const GLASS_KILN_SPEC: ProcessSpec = ProcessSpec {
    block: GLASS_KILN,
    categories: &[Category::Glassmaking, Category::Firing],
    pick: Pick::ByInput,
    buffers: [2, 1, 1],
    side: 0,
    tiers: &[ProcessTier { energy: Energy::Burner, speed: 1000, fuel: 1000, power: 0 }],
    footprint: SINGLE,
    verb: "Melting",
    products: "stained glass and ceramics",
    waiting: "Waiting for glass, sand or quartz + pigment, or clay",
    map_colour: 0xe89b3c,
    compute: 0,
    parts: &KILN_PARTS,
};

/// The Sculta beehive (boxed here for the display's sake), what moves at it, and the product on its cap.
const KILN_PARTS: [Part; 3] = [
    part([0.0, -0.055, -0.07], [0.80, 0.61, 0.80], Look::Tex([tex::KILN_TOP, tex::KILN_SIDE, tex::MAT_GUNMETAL])),
    part([0.0, 0.0, 0.0], [0.96, 0.96, 0.96], Look::Kiln),
    part([0.06, 0.43, -0.05], [0.36, 0.36, 0.36], Look::Product),
];

pub(super) mod view;

#[cfg(test)]
mod tests;
