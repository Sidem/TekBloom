//! Presentation-only models shared by loose items and inventory icons: Sculta meshes for goods, tools and gear (`sculpted`),
//! machines as they stand in the world (`placed`), and the box assemblies left over (this file and its other modules).
//! Coordinates and dimensions are fractions of a full item cube (y up); parts are drawn in order, so
//! list them back to front (the icon looks from +x, +z, above). Add a static slice for a new model.
//! A part may turn about its own vertical axis (`yaw`) and is a box or a round body (`form`: `shapes::cylinder`,
//! `bar_x`); never fake a round thing from turned or crossed boxes (`tests.rs` checks).
//! Invariant: every item that is not a block has a model, its bottom at `-size[1] / 2` of its `ItemDef` (where it
//! rests on the ground and on belts), never a picture of the item. A new item gets a recipe in `tools/sculta/items`.

pub use crate::factory::{Axis, Form};
use crate::item::ItemId;

mod fire;
mod fish;
mod fixtures;
mod icon_frame;
mod placed;

mod plants;
mod sculpted;
mod shapes;
mod stock;
pub use fish::ROD_REEL;
pub use stock::is_heap;
mod street;

pub use icon_frame::icon_frame;

#[derive(Clone, Copy)]
pub struct Part {
    pub center: [f32; 3],
    pub size: [f32; 3],
    /// Turn about the part's own vertical axis, radians (0 for most parts: the box stays axis-aligned).
    pub yaw: f32,
    pub tex: [u16; 3],
    /// A box, or a round body filling the box (`factory::push_round`: its size is across, along, across).
    pub form: Form,
}

const fn part(center: [f32; 3], size: [f32; 3], layer: u16) -> Part {
    turned(center, size, 0.0, layer)
}

const fn turned(center: [f32; 3], size: [f32; 3], yaw: f32, layer: u16) -> Part {
    Part { center, size, yaw, tex: [layer; 3], form: Form::Box }
}

pub fn parts(item: ItemId) -> &'static [Part] {
    static TABLE: std::sync::OnceLock<Box<[&'static [Part]]>> = std::sync::OnceLock::new();
    if let Some(table) = TABLE.get() {
        return table.get(item.0 as usize).copied().unwrap_or(&[]);
    }
    if placed::is_building() {
        return parts_uncached(item);
    }
    let table =
        TABLE.get_or_init(|| (0..crate::item::ITEM_COUNT as u16).map(|id| parts_uncached(ItemId(id))).collect());
    table.get(item.0 as usize).copied().unwrap_or(&[])
}

/// The parts of `item` in a hand: a fishing rod's are its straight rod alone, which the hand bends and the line is
/// drawn from (`avatars/rod.rs`); anything else is held as it lies.
pub fn held_parts(item: ItemId) -> &'static [Part] {
    if item == crate::item::FISHING_ROD {
        return fish::rod_in_hand();
    }
    parts(item)
}

fn parts_uncached(item: ItemId) -> &'static [Part] {
    if placed::authored(item).is_some() {
        return placed::parts(item);
    }
    let own = sculpted::parts(item);
    if !own.is_empty() {
        return own;
    }
    [stock::parts, fire::parts, fixtures::parts, street::parts, placed::parts, plants::parts]
        .iter()
        .map(|find| find(item))
        .find(|model| !model.is_empty())
        .unwrap_or(&[])
}

#[cfg(test)]
mod tests;
