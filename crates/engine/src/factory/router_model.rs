//! Sculta routing gatehouses (`tools/sculta/router-components.mjs`): four open ports beneath an ivory lid,
//! with directional legends, flared intakes and a low transfer deck. Live port bands, the last-served chevron,
//! filter signs and the held item are presentation overlays; `router.rs` still owns the item routing.
//! - Over the side the last item went by (splitter, filter: the outlet served; merger: the inlet taken from) a solid lit
//!   chevron points the way it moved, so round robin is a light walking round the roof. The held item sits inside,
//!   seen through the openings.
//! - The filter has a dark cross-shaped scanner canopy, copper intake and ivory outlet housings. Each dark outlet
//!   display carries its picked items in turn (one at a time, `ICON_SECONDS` each), or the lit white wildcard star where
//!   everything else goes. An outlet that takes nothing carries nothing.
//!
//! Beyond `ITEM_DETAIL_RANGE` only the authored shell and bands are drawn. Hit boxes come from [`hull`];
//! icons and loose items reuse the placed mesh. Overlay dimensions match the authored geometry.

use std::f32::consts::{FRAC_PI_2, FRAC_PI_3};

use crate::block::tex;
use crate::entities::push_item_model;
use crate::item::{self, ItemId};
use crate::math::Vec3;

use super::belt::{ride_unit, ITEM_DETAIL_RANGE};
use super::filter_rules::FilterRules;
use super::port_marks::{arrow_look, chevron, Flow};
use super::render::{mark_beacon_tinted, push_box, push_mesh, push_shape, Form};
use super::router::{Router, RouterKind};
use super::DIRS;

/// Heights are from the cell's floor. The floor plate, under a belt's top so items glide in over it.
const PLATE: [f32; 3] = [0.9, 0.14, 0.9];
/// How far the posts and headers stand from the middle (their centres).
const EDGE: f32 = 0.4;
/// A header over an opening: across, high, thick; its foot matches the mesh's clearance.
const HEADER: [f32; 3] = [0.72, 0.28, 0.06];
const HEADER_FOOT: f32 = 0.58;
/// The roof: across, thick; its foot is the headers' top.
const ROOF: [f32; 3] = [0.94, 0.06, 0.94];
const ROOF_FOOT: f32 = HEADER_FOOT + HEADER[1];
/// A lit band along the roof's edge over each opening, in the port's colour, so the kind reads from far and at night:
/// across, high, thick; its centre stands just off the roof's side.
const BAND: [f32; 3] = [0.7, 0.03, 0.02];
const BAND_OUT: f32 = ROOF[2] / 2.0 + BAND[2] / 2.0 + 0.002;
/// The sorter has a lower cross-shaped canopy beneath its central scanner lens.
const FILTER_CANOPY_TOP: f32 = 0.86;
const FILTER_BAND: [f32; 3] = [0.50, 0.03, 0.02];
const FILTER_DISPLAY_HEIGHT: f32 = 0.696;
const FILTER_DISPLAY_FACE: f64 = 0.472;
/// A roof chevron's size, and how far from the middle its tip sits (an inlet's points in, so its tip is nearer).
const CHEVRON_SCALE: f32 = 0.6;
const CHEVRON_OUT: f32 = 0.36;
const CHEVRON_IN: f32 = 0.2;
/// How big a filter's pick is on its header (a full cube's width), and how long each picked item shows.
const ICON_UNIT: f64 = 0.2;
const ICON_SECONDS: f64 = 1.2;
/// The filter's wildcard star: lit white, three crossed bars standing on the header's face.
const WILDCARD: u32 = 0xf2f2f2;
const STAR_BAR: [f32; 3] = [0.04, 0.2, 0.03];
/// The filter's scanner lamp under its hood.
const SCANNER: u32 = 0xffb030;

/// What a router does with a side.
#[derive(Clone, Copy, PartialEq, Eq)]
enum Port {
    In,
    Out,
}

/// The ports of `kind`: front, left, right, behind.
fn ports(kind: RouterKind) -> [Port; 4] {
    match kind {
        RouterKind::Splitter | RouterKind::Filter => [Port::Out, Port::Out, Port::Out, Port::In],
        RouterKind::Merger => [Port::Out, Port::In, Port::In, Port::In],
    }
}

/// The router's model at camera-relative `rel` (its cell's centre).
pub fn draw(r: &Router, out: &mut Vec<f32>, rel: Vec3, time: f64) {
    draw_static(r, out, rel);
    draw_dynamic(r, out, rel, time);
}

/// Static gatehouse of router `r` at offset-relative `rel`: corner posts, roof, port colour bands, headers and hoods.
pub fn draw_static(r: &Router, out: &mut Vec<f32>, rel: Vec3) {
    let [front, left, right] = r.out_dirs();
    let sides = [front, left, right, (front + 2) % 4];
    let body = f32::from(r.dir) * FRAC_PI_2;
    let up = |h: f32| rel + Vec3::new(0.0, f64::from(h - 0.5), 0.0);
    let mesh = super::sculta::body(r.kind.block(), 0).expect("authored routing body");
    let [x, y, z] = mesh.centre;
    let (s, c) = [(0.0, 1.0), (1.0, 0.0), (0.0, -1.0), (-1.0, 0.0)][r.dir as usize];
    let at = rel + Vec3::new(c * x - s * z, y, s * x + c * z);
    push_mesh(out, at, body, 0.0, mesh.size, mesh.id, tex::MAT_METAL, 0);
    for (&side, port) in sides.iter().zip(ports(r.kind)) {
        let away = DIRS[side as usize].as_vec3();
        let (height, size) = if r.kind == RouterKind::Filter {
            (FILTER_CANOPY_TOP - 0.03, FILTER_BAND)
        } else {
            (ROOF_FOOT + ROOF[1] / 2.0, BAND)
        };
        let band = up(height) + away * f64::from(BAND_OUT);
        push_box(out, band, yaw(side), size, 0.0, [tex::FRAME; 3], false);
        mark_beacon_tinted(out, arrow_look(if port == Port::In { Flow::In } else { Flow::Out }));
    }
}

/// Near-camera and animated parts of router `r` at camera-relative `rel`: floor plate, held item, served chevron,
/// and filter scanner/signs (drawn only within `ITEM_DETAIL_RANGE`).
pub fn draw_dynamic(r: &Router, out: &mut Vec<f32>, rel: Vec3, time: f64) {
    if rel.x * rel.x + rel.y * rel.y + rel.z * rel.z > ITEM_DETAIL_RANGE * ITEM_DETAIL_RANGE {
        return;
    }
    let [front, left, right] = r.out_dirs();
    let sides = [front, left, right, (front + 2) % 4];
    let body = f32::from(r.dir) * FRAC_PI_2;
    let up = |h: f32| rel + Vec3::new(0.0, f64::from(h - 0.5), 0.0);
    let served = served_side(r, sides);
    for (k, (&side, port)) in sides.iter().zip(ports(r.kind)).enumerate() {
        let away = DIRS[side as usize].as_vec3();
        match port {
            Port::Out if r.kind == RouterKind::Filter && k < 3 => {
                let display = up(FILTER_DISPLAY_HEIGHT) + away * FILTER_DISPLAY_FACE;
                sign(out, &r.rules, k, display, side, time);
            }
            Port::In if r.kind == RouterKind::Filter => {
                let lamp = up(HEADER_FOOT - 0.03) + away * f64::from(EDGE - 0.04);
                push_box(out, lamp, yaw(side), [0.5, 0.03, 0.05], 0.0, [tex::FRAME; 3], false);
                mark_beacon_tinted(out, SCANNER);
            }
            _ => {}
        }
        if Some(side) == served {
            let (flow, along, tip) = match port {
                Port::In => (Flow::In, (side + 2) % 4, CHEVRON_IN),
                Port::Out => (Flow::Out, side, CHEVRON_OUT),
            };
            let top = if r.kind == RouterKind::Filter { FILTER_CANOPY_TOP } else { ROOF_FOOT + ROOF[1] };
            let at = up(top + 0.025) + away * f64::from(tip);
            chevron(out, at, along, CHEVRON_SCALE, arrow_look(flow));
        }
    }
    if let Some(def) = item::def(r.held).filter(|_| r.held != ItemId::NONE) {
        let unit = ride_unit(r.held);
        let at = up(PLATE[1] + def.size[1] * unit / 2.0);
        if !push_item_model(out, r.held, at, body, f64::from(unit)) {
            push_box(out, at, body, def.size.map(|s| s * unit), 0.0, def.tex, false);
        }
    }
}

/// The router's solid volume for the crosshair: posts to roof, still whatever moves.
pub fn hull(out: &mut Vec<f32>, rel: Vec3) {
    let high = ROOF_FOOT + ROOF[1];
    let size = [ROOF[0], high, ROOF[2]];
    push_box(out, rel + Vec3::new(0.0, f64::from(high / 2.0 - 0.5), 0.0), 0.0, size, 0.0, [tex::FRAME; 3], false);
}

/// The yaw that turns a box's own +z towards `DIRS[side]` (a box's +z looks along (-sin yaw, 0, cos yaw)).
fn yaw(side: u8) -> f32 {
    f32::from((side + 2) % 4) * FRAC_PI_2
}

/// The side the last item went by: an outlet of a splitter or filter, an inlet of a merger.
fn served_side(r: &Router, sides: [u8; 4]) -> Option<u8> {
    if r.last >= 3 {
        return None;
    }
    Some(match r.kind {
        // `ins` is behind, left, right; `sides` is front, left, right, behind.
        RouterKind::Merger => [sides[3], sides[1], sides[2]][r.last as usize % 3],
        _ => sides[r.last as usize % 3],
    })
}

/// What outlet `k` (front, left, right) of a filter takes, on the outer face of its header (centred at `face`, on
/// `side`): its picked items in turn, the wildcard star for everything else, nothing for an outlet that takes nothing.
fn sign(out: &mut Vec<f32>, rules: &FilterRules, k: usize, face: Vec3, side: u8, time: f64) {
    let away = DIRS[side as usize].as_vec3();
    let picks = &rules.picks[k];
    if !picks.is_empty() {
        let item = picks[(time / ICON_SECONDS) as usize % picks.len()];
        let at = face + away * (ICON_UNIT / 2.0 + 0.01);
        if !push_item_model(out, item, at, yaw(side), ICON_UNIT) {
            if let Some(def) = item::def(item) {
                push_box(out, at, yaw(side), def.size.map(|s| s * ICON_UNIT as f32), 0.0, def.tex, false);
            }
        }
    } else if rules.rest & 1 << k != 0 {
        let at = face + away * f64::from(STAR_BAR[2] / 2.0 + 0.005);
        // Each bar's own x looks out of the side, so leaning it about x keeps it on the header's face.
        let turn = yaw(side) + FRAC_PI_2;
        for lean in [0.0, FRAC_PI_3, -FRAC_PI_3] {
            push_shape(
                out,
                Form::Lean(lean),
                at,
                turn,
                [STAR_BAR[2], STAR_BAR[1], STAR_BAR[0]],
                [tex::FRAME; 3],
                false,
            );
            mark_beacon_tinted(out, WILDCARD);
        }
    }
}
