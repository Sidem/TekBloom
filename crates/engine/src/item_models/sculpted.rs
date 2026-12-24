//! Icons and loose models of the items with a Sculta model of their own (`factory/sculta`, `tools/sculta/items`): goods,
//! tools, vehicles. The body and the pieces on their seats, stood on the floor the item's size gives it, its front (+z) to
//! the icon's viewer. A model stays where its recipe put it, since a tool is gripped by its handle (`avatars/tool_hold.rs`);
//! one that reaches out of its block is centred and shrunk to fit it, never grown. Built once, on first use. A new item needs no code here:
//! its recipe is enough. The rail signal is the one that stands by the track (`families/rail.mjs`).

use std::sync::OnceLock;

use super::icon_frame::outline_points;
use super::placed::back_to_front;
use super::{Form, Part};
use crate::block::{tex, RAIL};
use crate::factory::sculta::{self, Mesh};
use crate::item::{self, ItemId, RAIL_SIGNAL};

/// The parts of `item`, or none when it has no Sculta model of its own.
pub(super) fn parts(item: ItemId) -> &'static [Part] {
    static BUILT: OnceLock<Vec<Vec<Part>>> = OnceLock::new();
    BUILT
        .get_or_init(|| (0..item::ITEM_COUNT as u16).map(|id| model(ItemId(id))).collect())
        .get(usize::from(item.0))
        .map_or(&[], Vec::as_slice)
}

/// `mesh` as a part, its recipe's origin at `seat`.
pub(super) fn put(mesh: Mesh, seat: [f64; 3], tint: u16) -> Part {
    Part {
        center: [0, 1, 2].map(|k| (seat[k] + mesh.centre[k]) as f32),
        size: mesh.size,
        yaw: 0.0,
        tex: [tex::MAT_METAL, tint, tex::MAT_METAL],
        form: Form::Mesh(mesh.id, 0.0),
    }
}

fn model(item: ItemId) -> Vec<Part> {
    let mut all = Vec::new();
    if let Some(m) = sculta::item(item) {
        all.push(put(m.body, [0.0; 3], m.tint));
        all.extend(m.pieces.iter().flat_map(|p| p.seats.iter().map(|&s| put(p.mesh, s, m.tint))));
    } else if let Some(m) = Some(RAIL_SIGNAL).filter(|&s| s == item).and_then(|_| sculta::variant(RAIL, "signal", 0)) {
        all.push(put(m, [0.0; 3], 0));
    } else {
        return all;
    }
    let floor = -0.5 * item::def(item).map_or(1.0, |d| d.size[1]);
    let (mut lo, mut hi) = ([f32::MAX; 3], [f32::MIN; 3]);
    for q in all.iter().flat_map(outline_points) {
        for k in 0..3 {
            (lo[k], hi[k]) = (lo[k].min(q[k]), hi[k].max(q[k]));
        }
    }
    let span = (hi[0] - lo[0]).max(hi[2] - lo[2]).max((hi[1] - lo[1]) / (0.5 - floor)).max(1.0);
    let middle = |k: usize| if lo[k] < -0.5 || hi[k] > 0.5 { (lo[k] + hi[k]) / 2.0 } else { 0.0 };
    let (x, z) = (middle(0), middle(2));
    for p in &mut all {
        p.center = [(p.center[0] - x) / span, floor + (p.center[1] - lo[1]) / span, (p.center[2] - z) / span];
        p.size = p.size.map(|s| s / span);
    }
    back_to_front(all)
}
