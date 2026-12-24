//! The chip fab (Milestone 11, the Wafers and Accelerators techs): a 4×4×3 clean room, an ordinary recipe machine
//! (`Pick::ByInput`, `Category::Fabrication`, 1 MW). It takes what either recipe uses, so one fab does both jobs:
//! - **Wafer** (8 s): 2 silicon, an acid barrel and a pure water barrel; the two shells come back through the
//!   side hatches (the pure water is filled in a chemical plant: `recipes/machine.rs`).
//! - **AI accelerator** (20 s): 2 wafers, 2 processors and a plastic, so the player belts wafers back in.
//!
//! Six kinds of input share its six input slots (a stack each); `half_fed_text` names what a half-fed batch still lacks
//! (the launch site uses it too).
//! Numbers: docs/TECH_ERAS.md section 7.
//!
//! To make another fab product: a `Fabrication` recipe row.

use crate::block::CHIP_FAB;
use crate::item;
use crate::recipes::{Category, MachineRecipe, MACHINE_RECIPES};

use super::super::footprint::{Footprint, Port, Role, Side, Which};
use super::parts::maker;
use super::{Energy, Pick, ProcessSpec, ProcessTier, Processor, Status};

#[cfg(test)]
mod tests;

pub const FAB_SPEC: ProcessSpec = ProcessSpec {
    block: CHIP_FAB,
    categories: &[Category::Fabrication],
    pick: Pick::ByInput,
    // Silicon, acid, pure water, wafers, processors and plastic: one slot for each.
    buffers: [6, 0, 1],
    side: 1,
    tiers: &[ProcessTier { energy: Energy::Electric, speed: 1000, fuel: 0, power: 1000 }],
    footprint: Footprint {
        size: [4, 4, 3],
        ports: &[
            Port { side: Side::Back, role: Role::In, cell: Which::All },
            Port { side: Side::Front, role: Role::Out, cell: Which::All },
            Port { side: Side::Right, role: Role::Side, cell: Which::All },
        ],
    },
    verb: "Etching",
    products: "wafers or accelerators",
    waiting: "Waiting for silicon, acid and pure water (wafers), or wafers, processors and plastic (accelerators)",
    map_colour: 0x7a6ad0,
    compute: 0,
    parts: &maker([4.0, 4.0, 3.0]),
};

impl Processor {
    /// What a chip fab or launch site that holds part of a batch still lacks ("Waiting for 1 Acid Barrel"); `None` for
    /// another machine, one that is working, or an empty one (which says what it takes).
    pub(super) fn half_fed_text(&self) -> Option<String> {
        let category =
            *self.spec.categories.first().filter(|c| matches!(c, Category::Fabrication | Category::Launch))?;
        if self.status != Status::NoInput {
            return None;
        }
        // The recipe it is furthest into: the most inputs fully present, among those it holds anything of.
        let done = |r: &MachineRecipe| r.inputs.iter().filter(|&&(i, n)| self.input.count_like(i) >= n).count();
        let touched = |r: &&MachineRecipe| r.inputs.iter().any(|&(i, _)| self.input.count_like(i) > 0);
        let fab = MACHINE_RECIPES.iter().filter(|r| r.category == category).filter(touched);
        let best = fab
            .fold(None, |b: Option<&MachineRecipe>, r| if b.is_none_or(|b| done(r) > done(b)) { Some(r) } else { b });
        let lacking: Vec<String> = best?
            .inputs
            .iter()
            .filter(|&&(i, n)| self.input.count_like(i) < n)
            .map(|&(i, n)| format!("{} {}", n - self.input.count_like(i), item::name(i)))
            .collect();
        (!lacking.is_empty()).then(|| format!("Waiting for {}", lacking.join(", ")))
    }
}
