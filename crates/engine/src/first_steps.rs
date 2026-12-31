//! The first-steps guide around the tips and tracked quest: where the maps' goal mark stands (the starter patch the
//! opening or active/pinned quest sends the player to), which recipe the build menu makes glow, and the copper patch
//! while the Go electric tip shows. Presentation: lives on `Game`, reads the core, never saved.
//!
//! Invariants: the opening's scene takes priority until `Step::Done`; after the opening, the active or pinned quest drives
//! `guide_goal` and `guide_craft_item` so HUD, map destination, and build menu always agree.

use crate::block::{BlockId, COAL_MINER, COAL_ORE, COPPER_ORE, IRON_ORE, SMELTER, STORAGE};
use crate::hints::GO_ELECTRIC;
use crate::item::ItemId;
use crate::math::IVec3;
use crate::opening::{miners_on, Step};
use crate::quests::{evaluate_quest, guide_craft_for_quest, QuestSnap, FIRST_GRID_CRAFT_ID, FIRST_GRID_GATHER_ID};
use crate::worldgen::compass;
use crate::Game;

impl Game {
    /// The destination the guide sends the player to now: its cell and marker block/ore.
    pub(crate) fn guide_goal(&self) -> Option<(IVec3, BlockId)> {
        if self.is_tutorial() {
            return None; // its prompts and outlines point the way
        }
        let o = self.sim.opening;
        match self.scene_step() {
            Step::PlaceCoal => o.and_then(|o| o.coal).map(|p| (p, COAL_ORE)),
            Step::PlaceIron => o.and_then(|o| o.iron).map(|p| (p, IRON_ORE)),
            Step::Done => {
                let quest = self.quest_now();
                let goal = quest.as_ref().and_then(|q| q.goal).map(|g| (g.at, g.block));
                goal.or_else(|| self.copper_goal().filter(|_| !quest.is_some_and(leads)).map(|p| (p, COPPER_ORE)))
            }
            _ => None,
        }
    }

    /// The active or pinned quest while it is open: its next action, where that is and what to hold for it.
    pub(crate) fn quest_now(&self) -> Option<QuestSnap> {
        let id = self.active_quest_id().filter(|_| !self.is_creative())?;
        evaluate_quest(id, &self.quest_ctx()).filter(|q| !q.done)
    }

    /// The items the build menu makes glow (tab and tile): Burner Miner during opening, either of the starter furnace
    /// and boxes right after it, then the next craftable item for the active/pinned quest (Coal Generator, Power Pole, Miner Mk1, Lab, Scanner, Quarry, Torch).
    pub(crate) fn guide_craft_items(&self) -> Vec<ItemId> {
        if self.is_tutorial() {
            return self.tutorial_craft().into_iter().collect();
        }
        if self.opening_now() == Step::StartKit {
            return vec![SMELTER.into(), STORAGE.into()];
        }
        self.guide_craft_item().into_iter().collect()
    }

    fn guide_craft_item(&self) -> Option<ItemId> {
        match self.scene_step() {
            Step::Craft | Step::CraftIron => {
                (self.inventory().count(COAL_MINER.into()) == 0).then_some(COAL_MINER.into())
            }
            Step::Done => {
                if !self.is_creative() {
                    if let Some(qid) = self.active_quest_id() {
                        let ctx = self.quest_ctx();
                        if let Some(item) = guide_craft_for_quest(qid, &ctx) {
                            return Some(item);
                        }
                    }
                }
                // Only what the pack pays for: else the menu points at a tile that does nothing.
                let miner = COAL_MINER.into();
                (self.copper_goal().is_some() && self.inventory().count(miner) == 0 && self.affordable(miner) > 0)
                    .then_some(miner)
            }
            _ => None,
        }
    }

    /// The copper patch for the Go electric tip, while it is the next tip and no miner digs copper yet.
    pub(crate) fn copper_goal(&self) -> Option<IVec3> {
        let f = &self.sim.factory;
        let wanted = !self.is_creative()
            && self.scene_step() == Step::Done
            && self.hint_progress() as usize == GO_ELECTRIC
            && miners_on(f, COPPER_ORE).is_none()
            && f.electric_miners() == 0;
        if !wanted {
            return None;
        }
        self.starter_copper_patch()
    }

    /// Active quest id: explicit HUD pin/track if set, else the recommended main quest.
    pub(crate) fn active_quest_id(&self) -> Option<usize> {
        if let Some(id) = self.tracked_quest {
            return Some(id);
        }
        let rec = self.quest_recommended();
        (rec >= 0).then_some(rec as usize)
    }

    /// " It lies about 40 blocks north-east of you." for a cell to walk to.
    pub(crate) fn bearing(&self, cell: IVec3) -> String {
        let eye = self.body().eye();
        let (dx, dz) = (cell.x - eye.x.floor() as i32, cell.z - eye.z.floor() as i32);
        let far = ((dx * dx + dz * dz) as f64).sqrt() as i32;
        format!(" It lies about {far} blocks {} of you.", compass(dx, dz))
    }
}

/// The first grid's cards say by themselves where to go, or that there is nowhere to go: no other place is marked then.
fn leads(q: QuestSnap) -> bool {
    q.id == FIRST_GRID_GATHER_ID || q.id == FIRST_GRID_CRAFT_ID
}

#[cfg(test)]
mod tests;
