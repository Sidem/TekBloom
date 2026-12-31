//! What a beginner's quest asks to place goes to the hotbar as soon as it is made: by then the hotbar is full of dirt,
//! logs and leaves, and the new machine would lie unseen in the backpack (scripted playtest, 2026-12-30).
//!
//! Core state, applied in `Sim::step` right after the hand-crafting. Invariants: only in worlds with the opening scene and
//! only until the quest is done; nothing is lost, the stack in the way moves to the backpack; never the slot in hand.
//! To add an item: its quest in `wanted`.

use crate::block::{GENERATOR, MINER, POLE, TORCH};
use crate::item::ItemId;
use crate::sim::{Sim, SimEvent};

use super::{FIRST_GRID_CRAFT_ID, TORCH_QUEST_ID};

const WANTED: [ItemId; 4] = [ItemId::block(GENERATOR), ItemId::block(POLE), ItemId::block(MINER), ItemId::block(TORCH)];

impl Sim {
    fn wanted(&self, item: ItemId) -> bool {
        let quest = if item == ItemId::block(TORCH) { TORCH_QUEST_ID } else { FIRST_GRID_CRAFT_ID };
        self.opening.is_some() && WANTED.contains(&item) && !self.quests.is_done(quest)
    }

    /// Moves what was crafted since event `from` to its player's hotbar, when a quest asks to place it.
    pub(crate) fn hand_over_crafts(&mut self, from: usize) {
        for i in from..self.events.len() {
            let SimEvent::Crafted { player, item, .. } = self.events[i] else { continue };
            if !self.wanted(item) {
                continue;
            }
            if let Some(Some(core)) = self.players.get_mut(player.0 as usize) {
                core.inventory.bring_to_hotbar(item, &WANTED);
            }
        }
    }
}
