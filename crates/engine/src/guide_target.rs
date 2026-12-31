//! What the guide points at on screen, and the steps that depend on the local player's hands and open panel (`ONB-PICK`,
//! `ONB-PANEL`, `START-KIT`): the opening's step with "take it in hand" put in front of "place it", the words for a step
//! while a panel is open, and the one button, slot or tile the host rings (`web/src/ui/guide-ring.ts`).
//!
//! Invariants: presentation only, lives on `Game`, reads the core, never saved. `Opening::step` knows nothing of hands or
//! panels, so co-op players in different screens still agree on the progress. To point at something new: a `TARGET_*`
//! name, its case in `guide_target_now`, and `data-guide` on the element.

use crate::block::{BELT, COAL_MINER, STORAGE};
use crate::factory::{Kind, ROLE_FUEL};
use crate::inventory::{HOTBAR_SLOTS, NO_SLOT};
use crate::item::{self, ItemId};
use crate::math::IVec3;
use crate::opening::{Panel, Progress, Step};
use crate::quests::FLAG_KIT_CRAFTED;
use crate::Game;

mod quest_ring;

/// What the host rings: the names its elements carry (`data-guide="<name>:<argument>"`). The box's Take all button, the
/// machine's put-in button for an item, a hotbar slot on the HUD, a backpack slot in the open inventory, the recipe tile
/// (or its tab) of an item; for the tutorial the left-hand slot, a tech on the research screen, two tabs of the
/// analytics, and a mode, the width and the depth on the quarry console.
pub const TARGET_TAKE_ALL: &str = "take-all";
pub const TARGET_PUT_IN: &str = "put-in";
pub const TARGET_HOTBAR: &str = "hotbar";
pub const TARGET_PACK: &str = "pack";
pub const TARGET_RECIPE: &str = "recipe";
pub const TARGET_LEFT_HAND: &str = "offhand";
pub const TARGET_TECH: &str = "tech";
pub const TARGET_POWER_TAB: &str = "stats-power";
pub const TARGET_MACHINES_TAB: &str = "stats-machines";
/// What a task has the player read: the power left over or missing, a kind of machine in the list of the slowest; and the
/// pins under the map.
pub const TARGET_POWER_LEFT: &str = "power-left";
pub const TARGET_SLOWEST: &str = "slowest";
pub const TARGET_MAP_PINS: &str = "map-pins";
/// The card of ghost mode's keys, which shows with no screen open.
pub const TARGET_GHOST_KEYS: &str = "ghost-keys";
pub const TARGET_QUARRY_MODE: &str = "quarry-mode";
pub const TARGET_QUARRY_WIDTH: &str = "quarry-width";
pub const TARGET_QUARRY_DEPTH: &str = "quarry-depth";

/// How near a patch or a spot the player is asked to take the thing in hand; farther off they are still walking.
const HAND_RANGE: f64 = 12.0;

/// What the local player looks at instead of the world.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub(crate) struct OpenPanel {
    pub kind: Panel,
    /// The box or machine shown.
    pub at: IVec3,
}

impl Game {
    /// What the opening asks of the local player now: the scene's step, or first to take in hand what it sets down, or
    /// past it the word on the starter furnace and boxes.
    pub(crate) fn opening_now(&self) -> Step {
        let step = self.scene_step();
        if step == Step::Done && self.sim.tutorial.is_none() && self.start_kit_unknown() {
            Step::StartKit
        } else if self.to_take_in_hand(step).is_some() {
            Step::Select
        } else {
            step
        }
    }

    /// The scene's own step, whatever the player holds.
    pub(crate) fn scene_step(&self) -> Step {
        self.sim.opening.map_or(Step::Done, |o| o.step(self.inventory(), &self.sim.factory))
    }

    /// The item `step` sets down when it is in the pack, not in hand, and the place is near.
    fn to_take_in_hand(&self, step: Step) -> Option<ItemId> {
        let (item, near): (ItemId, _) = if self.is_tutorial() {
            (self.tutorial_in_hand()?, true)
        } else {
            let item = match step {
                Step::Place => BELT,
                Step::PlaceCoal | Step::PlaceIron => COAL_MINER,
                Step::BoxCoal => STORAGE,
                _ => return None,
            };
            let (cell, _) = self.scene_marker(step)?;
            (item.into(), step == Step::Place || (cell.as_vec3() - self.body().pos).length() <= HAND_RANGE)
        };
        let inv = self.inventory();
        let held = inv.selected != NO_SLOT && inv.selected_stack().count > 0 && inv.selected_stack().item == item;
        (near && !held && inv.count(item) > 0).then_some(item)
    }

    /// The new world's miners run and the player neither crafted a furnace or a box nor looked at where, nor went on to
    /// electricity.
    fn start_kit_unknown(&self) -> bool {
        let f = &self.sim.factory;
        !self.is_creative()
            && !self.kit_seen
            && self.sim.opening.is_some_and(|o| o.progress == Progress::Over && o.hut.is_some())
            && !self.sim.quests.has_flag(FLAG_KIT_CRAFTED)
            && f.electric_miners() == 0
            && f.count(Kind::Generator) == 0
    }

    /// The words for "take it in hand": the slot's own key, or where to find it in the backpack.
    pub(crate) fn select_text(&self) -> String {
        let Some(item) = self.to_take_in_hand(self.scene_step()) else { return Step::Select.text().to_string() };
        let name = item::name(item);
        match (self.slot_of(item), self.panel_kind()) {
            (Some(slot), None) if slot < HOTBAR_SLOTS => {
                format!("*Take it in hand:* press [{}] or [scroll] to select the *{name}* you picked up.", slot + 1)
            }
            (Some(slot), Some(_)) if slot < HOTBAR_SLOTS => {
                format!("*Take it in hand:* close this with [E], then press [{}] to select the *{name}*.", slot + 1)
            }
            (_, None) => format!("*Your {name} is in the backpack:* press [E] to open it."),
            _ => format!("*Move the {name} to the hotbar:* hold [Shift] and click it."),
        }
    }

    fn slot_of(&self, item: ItemId) -> Option<usize> {
        self.inventory().open().iter().position(|s| s.count > 0 && s.item == item)
    }

    /// The host opened `panel` or closed the last one. Closing the build menu ends the word on the starter kit.
    pub(crate) fn panel_changed(&mut self, panel: Option<OpenPanel>) {
        let build = |p: Option<OpenPanel>| p.is_some_and(|p| p.kind == Panel::Build);
        if build(self.open_panel) && !build(panel) && self.opening_now() == Step::StartKit {
            self.kit_seen = true;
        }
        self.open_panel = panel;
    }

    pub(crate) fn panel_kind(&self) -> Option<Panel> {
        self.open_panel.map(|p| p.kind)
    }

    /// What to ring on screen now: a `TARGET_*` and its argument (an item or a slot).
    pub(crate) fn guide_target_now(&self) -> Option<(&'static str, i32)> {
        let panel = self.open_panel;
        let step = self.opening_now();
        if step == Step::Done && !self.is_tutorial() {
            return self.quest_ring();
        }
        if step == Step::Select {
            let slot = self.slot_of(self.to_take_in_hand(self.scene_step())?)?;
            return match panel {
                None if slot < HOTBAR_SLOTS => Some((TARGET_HOTBAR, slot as i32)),
                Some(_) if slot >= HOTBAR_SLOTS => Some((TARGET_PACK, slot as i32)),
                _ => None,
            };
        }
        if panel.is_none() && self.tutorial_hands_full() {
            return Some((TARGET_HOTBAR, NO_SLOT as i32)); // the empty-hands stop beside the slots
        }
        if panel.is_none() && self.tutorial_to_left_hand() {
            return Some((TARGET_LEFT_HAND, 0));
        }
        let Some(panel) = panel else { return self.ghost_keys_ring() };
        if self.is_tutorial() {
            return self.tutorial_ring(panel.kind, panel.at);
        }
        match panel.kind {
            Panel::Box if step == Step::Take && self.box_has_goods(panel.at) => Some((TARGET_TAKE_ALL, 0)),
            Panel::Box if self.short_of_ingots(step) && self.scene_marker(step).is_some_and(|m| m.0 == panel.at) => {
                Some((TARGET_TAKE_ALL, 0))
            }
            Panel::Build if self.short_of_ingots(step) => None,
            Panel::Machine => self.fuel_to_put_in(panel.at).map(|item| (TARGET_PUT_IN, i32::from(item.0))),
            Panel::Build if matches!(step, Step::Craft | Step::CraftIron) && self.miner_craft_queued() => None,
            Panel::Build => self.payable_craft().map(|item| (TARGET_RECIPE, i32::from(item.0))),
            _ => None,
        }
    }

    fn box_has_goods(&self, at: IVec3) -> bool {
        self.sim.factory.box_slots(at).is_some_and(|s| s.iter().any(|s| s.count > 0))
    }

    /// Something in the pack that lights the machine at `at`, when its fire has nothing to burn.
    pub(crate) fn fuel_to_put_in(&self, at: IVec3) -> Option<ItemId> {
        let f = &self.sim.factory;
        let cold = f.panel(at)?.slots.iter().any(|s| s.0 == ROLE_FUEL && s.1.count == 0);
        let burns = |s: &&crate::inventory::Stack| s.count > 0 && crate::recipes::burn_time(s.item).is_some();
        cold.then(|| self.inventory().open().iter().filter(burns).map(|s| s.item).find(|&i| f.wants(at, i))).flatten()
    }
}

#[cfg(test)]
mod tests;
