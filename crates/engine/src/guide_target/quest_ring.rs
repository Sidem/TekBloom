//! The guide past the opening, while a panel covers the quest card or the thing to place isn't in hand: what to ring for
//! the quest at hand, and its next action in words for the card above an open box, machine or build menu.
//!
//! Invariants: presentation only, like `guide_target.rs`; both follow `QuestSnap::goal` and `hold`, so they never ask for
//! something else than the quest card. Only for the first grid and the first night: later nobody needs the ring.

use wasm_bindgen::prelude::*;

use super::{TARGET_HOTBAR, TARGET_PACK, TARGET_PUT_IN, TARGET_RECIPE, TARGET_TAKE_ALL};
use crate::inventory::{HOTBAR_SLOTS, NO_SLOT};
use crate::item::{self, ItemId};
use crate::opening::{Panel, Step};
use crate::quests::{QuestSnap, BED_QUEST_ID, FIRST_GRID_CRAFT_ID, FIRST_GRID_GATHER_ID, TORCH_QUEST_ID};
use crate::Game;

const TAUGHT: [usize; 4] = [FIRST_GRID_GATHER_ID, FIRST_GRID_CRAFT_ID, TORCH_QUEST_ID, BED_QUEST_ID];

#[wasm_bindgen]
impl Game {
    /// The next action of a beginner's quest while a box, a machine or the build menu hides its card; empty otherwise.
    pub fn quest_panel_text(&self) -> String {
        self.panel_words().unwrap_or_default()
    }
}

impl Game {
    /// The quest at hand while it is one the guide leads through.
    fn taught_quest(&self) -> Option<QuestSnap> {
        let q = self.quest_now().filter(|q| TAUGHT.contains(&q.id))?;
        (!self.is_tutorial() && self.opening_now() == Step::Done).then_some(q)
    }

    /// What to ring for the quest at hand.
    pub(super) fn quest_ring(&self) -> Option<(&'static str, i32)> {
        let q = self.taught_quest()?;
        let slot = q.hold.filter(|&item| item != ItemId::NONE).and_then(|item| self.slot_of(item));
        let Some(panel) = self.open_panel else {
            let slot = if q.hold == Some(ItemId::NONE) { NO_SLOT } else { slot.filter(|&s| s < HOTBAR_SLOTS)? };
            return Some((TARGET_HOTBAR, slot as i32));
        };
        let there = q.goal.is_some_and(|g| g.at == panel.at);
        match panel.kind {
            Panel::Build => match slot.filter(|&s| s >= HOTBAR_SLOTS) {
                Some(slot) => Some((TARGET_PACK, slot as i32)),
                None => self.payable_craft().map(|item| (TARGET_RECIPE, i32::from(item.0))),
            },
            Panel::Box if there && self.box_has_goods(panel.at) => Some((TARGET_TAKE_ALL, 0)),
            Panel::Machine => self
                .fuel_to_put_in(panel.at)
                .or_else(|| {
                    q.put.filter(|&ore| self.inventory().count(ore) > 0 && self.sim.factory.wants(panel.at, ore))
                })
                .map(|i| (TARGET_PUT_IN, i.0.into())),
            _ => None,
        }
    }

    /// Of what the build menu makes glow, the first the pack pays for.
    pub(super) fn payable_craft(&self) -> Option<ItemId> {
        self.guide_craft_items().into_iter().find(|&item| self.affordable(item) > 0)
    }

    fn panel_words(&self) -> Option<String> {
        let panel = self.open_panel?;
        if !matches!(panel.kind, Panel::Build | Panel::Box | Panel::Machine) {
            return None;
        }
        let q = self.taught_quest()?;
        let ring = self.quest_ring();
        if let Some(item) = q.hold.filter(|&item| item != ItemId::NONE) {
            let name = item::name(item);
            return Some(match self.slot_of(item) {
                Some(slot) if slot < HOTBAR_SLOTS => {
                    format!("*Take it in hand:* close this with [E], then press [{}] to select the *{name}*.", slot + 1)
                }
                _ if panel.kind == Panel::Build => {
                    format!("*Move the {name} to the hotbar:* hold [Shift] and click it.")
                }
                _ => format!("*Your {name} is in the backpack:* hold [Shift] and click it."),
            });
        }
        let there = q.goal.is_some_and(|g| g.at == panel.at);
        Some(match (panel.kind, ring) {
            (Panel::Build, Some(_)) => {
                let name = self.payable_craft().map_or("", item::name);
                format!("*Craft it here:* click the glowing *{name}*. Its parts are made on the way.")
            }
            (Panel::Box, Some(_)) => "*Press Take all*, then close the box with [E].".to_string(),
            (Panel::Machine, Some(_)) => "*Put it in:* press the glowing button. Then close this with [E].".to_string(),
            (Panel::Machine, None) if there => {
                "*Click what lies in it* to take it, then close this with [E].".to_string()
            }
            _ => format!("{}. (Close this with [E] first.)", q.next_action),
        })
    }
}
