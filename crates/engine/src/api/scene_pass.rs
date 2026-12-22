//! Scene recording helper for atomic underpass pairs (no change to placement rules).
use wasm_bindgen::prelude::*;

use crate::action::Action;
use crate::factory::{PassPlan, DIRS};
use crate::item::ItemId;
use crate::math::IVec3;
use crate::Game;

#[wasm_bindgen]
impl Game {
    /// Like place_item_at, but uses the normal pair action and consumes one actual pair item.
    #[allow(clippy::too_many_arguments)] // Flat coordinates and facings match the existing scene API.
    pub fn place_pass_at(&mut self, x: i32, y: i32, z: i32, item: u16, facing: u8, span: i32, exit_facing: u8) {
        let me = self.local;
        let item = ItemId(item);
        self.sim.apply(me, Action::Give { item, count: 1 });
        let Some(slot) = self.sim.player(me).and_then(|p| p.inventory.slots.iter().position(|s| s.item == item)) else {
            return;
        };
        let entry = IVec3::new(x, y, z);
        let d = DIRS[(facing % 4) as usize];
        if !(1..=11).contains(&span) {
            return;
        }
        let exit = entry + IVec3::new(d.x * span, 0, d.z * span);
        self.sim.apply(me, Action::PlacePass(PassPlan { entry, exit, slot: slot as u8, facing, exit_facing }));
    }
}
