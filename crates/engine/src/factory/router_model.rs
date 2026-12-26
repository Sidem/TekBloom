//! Drawing the belt routers (splitter, filter, merger) as low, open pieces of the belt line: the joined belts' own tread
//! runs on through them, items ride across in sight (`router_ride.rs`), and only four corner guides stand a little over
//! the belts' rails. The authored body (`tools/sculta/router-components.mjs`) has the deck, the guides in the kind's
//! shape and colour, and the plate whose arrows say what it does; this file adds what depends on the line it stands in:
//! - The tread in the look and speed of the fastest belt joined to it, its sides moving the way items go there.
//! - Each side: a lit line in the port's colour (blue in, orange out), or a belt's rail where nothing is joined, so a
//!   router with an unused side reads as a stretch of belt. One joined to nothing (an icon, a ghost) shows every line.
//! - Near the camera: a lit chevron on the side the last item went by, the item it holds, and a filter's signs. An
//!   outlet's sign stands on the guide to its right with a small arrow the way it goes: the picked items in turn
//!   (`ICON_SECONDS` each), or the white star where everything else goes. An outlet that takes nothing has none.
//!
//! `router.rs` owns the routing; nothing here is core. The crosshair's box is [`hull`].

use std::f32::consts::FRAC_PI_2;

use crate::block::{tex, FILTER, SPLITTER};
use crate::entities::push_item_model;
use crate::item::{self, ItemId};
use crate::math::Vec3;

use super::belt::{ride_unit, BELT_HEIGHT, BELT_TIERS, ITEM_DETAIL_RANGE};
use super::filter_rules::FilterRules;
use super::port_marks::{arrow_look, chevron, Flow};
use super::render::{mark_beacon_tinted, mark_belt_scroll, push_box, push_mesh};
use super::router::{Router, RouterKind};
use super::router_ride::crossing;
use super::{opposite, DIRS};

/// Heights are from the cell's floor. The top of the corner guides (the mesh's): a little over a belt's rails.
const GUIDE: f32 = 0.31;
/// The tread's box: as wide as a belt's, over the deck.
const TREAD: [f32; 3] = [0.84, 0.08, 1.0];
/// A side's own strip of tread, from the main one to the cell's edge.
const STRIP: f32 = 0.08;
/// The lit line over an open port: across, high, along; and how far out it lies.
const LINE: [f32; 3] = [0.5, 0.016, 0.03];
const LINE_OUT: f32 = 0.475;
/// The served side's chevron, between the plate's arrow and the port's line; where its tip lies pointing out and in.
const CHEVRON_SCALE: f32 = 0.45;
const CHEVRON_HEIGHT: f32 = 0.2;
const CHEVRON_OUT: f32 = 0.45;
const CHEVRON_IN: f32 = 0.34;
/// A filter's sign: how far its guide's middle is from the cell's, how big its item is (a full cube's width), how far
/// back from its arrow it stands, and how long each picked item shows.
const POST: f32 = 0.385;
const ICON_UNIT: f64 = 0.13;
const ICON_BACK: f32 = 0.025;
const ICON_SECONDS: f64 = 1.2;
const POINTER_SCALE: f32 = 0.3;
const POINTER_OUT: f32 = 0.492;

/// What a side (front, left, right, behind) of a `kind` does with items.
fn flow(kind: RouterKind, side: usize) -> Flow {
    match (kind, side) {
        (RouterKind::Merger, 0) => Flow::Out,
        (RouterKind::Merger, _) | (_, 3) => Flow::In,
        _ => Flow::Out,
    }
}

/// The router's sides: front, left, right, behind.
fn sides(r: &Router) -> [u8; 4] {
    let [front, left, right] = r.out_dirs();
    [front, left, right, opposite(front)]
}

/// The yaw of a thing on the belt line heading `dir` (its -z that way).
fn heading(dir: u8) -> f32 {
    f32::from(dir) * FRAC_PI_2
}

/// `h` above the floor of the cell whose centre is `rel`, `out` from its middle towards `dir`.
fn spot(rel: Vec3, h: f32, dir: u8, out: f32) -> Vec3 {
    rel + Vec3::new(0.0, f64::from(h - 0.5), 0.0) + DIRS[dir as usize].as_vec3() * f64::from(out)
}

/// The router's model at camera-relative `rel` (its cell's centre).
pub fn draw(r: &Router, out: &mut Vec<f32>, rel: Vec3, time: f64) {
    draw_static(r, out, rel);
    draw_dynamic(r, out, rel, time);
}

/// What stands still (the treads scroll in the shader): the body, the treads, and each side's line or rail.
pub fn draw_static(r: &Router, out: &mut Vec<f32>, rel: Vec3) {
    let mesh = super::sculta::body(r.kind.block(), 0).expect("authored routing body");
    let [x, y, z] = mesh.centre;
    let (s, c) = [(0.0, 1.0), (1.0, 0.0), (0.0, -1.0), (-1.0, 0.0)][r.dir as usize];
    let at = rel + Vec3::new(c * x - s * z, y, s * x + c * z);
    push_mesh(out, at, heading(r.dir), 0.0, mesh.size, mesh.id, tex::MAT_METAL, 0);

    let top = [BELT_TIERS[r.tier as usize].top, tex::FRAME, tex::FRAME];
    let under = BELT_HEIGHT - TREAD[1] / 2.0;
    push_box(out, spot(rel, under, r.dir, 0.0), heading(r.dir), TREAD, 0.0, top, true);
    mark_belt_scroll(out, r.tier);
    for (k, &side) in sides(r).iter().enumerate() {
        let flow = flow(r.kind, k);
        if k == 1 || k == 2 {
            let along = if flow == Flow::Out { side } else { opposite(side) };
            let strip = [TREAD[0], TREAD[1], STRIP];
            push_box(out, spot(rel, under, side, 0.5 - STRIP / 2.0), heading(along), strip, 0.0, top, true);
            mark_belt_scroll(out, r.tier);
        }
        if r.open == 0 || r.open & 1 << side != 0 {
            push_box(out, spot(rel, BELT_HEIGHT, side, LINE_OUT), heading(side), LINE, 0.0, [tex::FRAME; 3], false);
            mark_beacon_tinted(out, arrow_look(flow));
        } else {
            let rail = super::sculta::variant(SPLITTER, "rail", 0).expect("authored router rail");
            let [_, y, z] = rail.centre.map(|v| v as f32);
            let tint = u16::from(r.tier);
            push_mesh(out, spot(rel, y + 0.5, side, -z), heading(side), 0.0, rail.size, rail.id, tex::MAT_METAL, tint);
        }
    }
}

/// What is drawn only within `ITEM_DETAIL_RANGE` of the camera: the served chevron, a filter's signs, the held item.
pub fn draw_dynamic(r: &Router, out: &mut Vec<f32>, rel: Vec3, time: f64) {
    if rel.x * rel.x + rel.y * rel.y + rel.z * rel.z > ITEM_DETAIL_RANGE * ITEM_DETAIL_RANGE {
        return;
    }
    let sides = sides(r);
    if let Some(k) = served_side(r) {
        let (side, flow) = (sides[k], flow(r.kind, k));
        let (along, tip) = if flow == Flow::Out { (side, CHEVRON_OUT) } else { (opposite(side), CHEVRON_IN) };
        chevron(out, spot(rel, CHEVRON_HEIGHT, side, tip), along, CHEVRON_SCALE, arrow_look(flow));
    }
    if r.kind == RouterKind::Filter {
        for (k, &side) in sides[..3].iter().enumerate() {
            sign(out, &r.rules, k, rel, side, time);
        }
    }
    if let Some(def) = item::def(r.held).filter(|_| r.held != ItemId::NONE) {
        let unit = ride_unit(r.held);
        let (x, z) = crossing(r.from, r.dir, r.into);
        let high = BELT_HEIGHT + def.size[1] * unit / 2.0 - 0.5;
        push_item(out, r.held, rel + Vec3::new(x.into(), high.into(), z.into()), heading(r.dir), unit.into());
    }
}

/// The router's solid volume for the crosshair: up to its guides, still whatever moves.
pub fn hull(out: &mut Vec<f32>, rel: Vec3) {
    push_box(out, spot(rel, GUIDE / 2.0, 0, 0.0), 0.0, [1.0, GUIDE, 1.0], 0.0, [tex::FRAME; 3], false);
}

/// The side (in `sides` order) the last item went by: an outlet of a splitter or filter, an inlet of a merger.
fn served_side(r: &Router) -> Option<usize> {
    match (r.kind, r.last as usize) {
        (_, 3..) => None,
        // `ins` is behind, left, right.
        (RouterKind::Merger, 0) => Some(3),
        (_, k) => Some(k),
    }
}

/// `item`'s model, or its plain box if it has none.
fn push_item(out: &mut Vec<f32>, item: ItemId, at: Vec3, yaw: f32, unit: f64) {
    if !push_item_model(out, item, at, yaw, unit) {
        if let Some(def) = item::def(item) {
            push_box(out, at, yaw, def.size.map(|s| s * unit as f32), 0.0, def.tex, false);
        }
    }
}

/// What outlet `k` (front, left, right) of a filter takes, on the guide right of the outlet's `side`: its picked items in
/// turn or the wildcard star for everything else, behind an arrow; nothing for an outlet that takes nothing.
fn sign(out: &mut Vec<f32>, rules: &FilterRules, k: usize, rel: Vec3, side: u8, time: f64) {
    let picks = &rules.picks[k];
    let rest = rules.rest & 1 << k != 0;
    if picks.is_empty() && !rest {
        return;
    }
    let across = DIRS[(side as usize + 1) % 4].as_vec3() * f64::from(POST);
    let on = |h: f32, out: f32| spot(rel, GUIDE + h, side, out) + across;
    chevron(out, on(0.02, POINTER_OUT), side, POINTER_SCALE, arrow_look(Flow::Out));
    if !picks.is_empty() {
        let item = picks[(time / ICON_SECONDS) as usize % picks.len()];
        let high = item::def(item).map_or(1.0, |d| d.size[1]) * ICON_UNIT as f32;
        push_item(out, item, on(0.004 + high / 2.0, POST - ICON_BACK), heading(side), ICON_UNIT);
    } else {
        let star = super::sculta::variant(FILTER, "star", 0).expect("authored wildcard star");
        push_mesh(out, on(0.012, POST - ICON_BACK), heading(side), 0.0, star.size, star.id, tex::MAT_METAL, 0);
    }
}

#[cfg(test)]
mod tests;
