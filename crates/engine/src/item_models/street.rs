//! The street lamp's item model (`block::STREET`), so its icon and the lamp in the hand read as a street lamp and not a
//! cube: the placed lamp (`street/model.rs`: its mesh and the glowing glass) at a quarter of its height, wider than to
//! scale so it reads at hotbar size, its arm leaning toward +x (side on to the icon's viewer).
//!
//! Invariant: it stays inside the item cube and stands on its floor.

use std::f32::consts::FRAC_PI_2;
use std::sync::OnceLock;

use super::shapes::frustum;
use super::{Form, Part};
use crate::block::{tex, STREET};
use crate::factory::sculta;
use crate::item::ItemId;
use crate::street::{GLASS, LANTERN_OUT, LANTERN_Y};

const ITEM_STREET: ItemId = ItemId::block(STREET);
/// How much smaller than the placed lamp: upright and across.
const HIGH: f32 = 0.25;
const WIDE: f32 = 0.42;

pub(super) fn parts(item: ItemId) -> &'static [Part] {
    static BUILT: OnceLock<Option<[Part; 2]>> = OnceLock::new();
    match item {
        ITEM_STREET => BUILT.get_or_init(lamp).as_ref().map_or(&[], |a| a),
        _ => &[],
    }
}

fn lamp() -> Option<[Part; 2]> {
    let m = sculta::body(STREET, 0)?;
    // The mesh's own -z (its arm) turned to +x, its bounds centred on the cube.
    let lean = m.centre[2] as f32;
    let body = Part {
        center: [0.0, m.centre[1] as f32 * HIGH, 0.0],
        size: [m.size[0] * WIDE, m.size[1] * HIGH, m.size[2] * WIDE],
        yaw: FRAC_PI_2,
        tex: [tex::MAT_METAL, 0, tex::MAT_METAL],
        form: Form::Mesh(m.id, 0.0),
    };
    let [high, top, foot] = GLASS;
    let at = [(LANTERN_OUT as f32 + lean) * WIDE, LANTERN_Y as f32 * HIGH, 0.0];
    Some([body, frustum(at, foot * WIDE, high * HIGH, top / foot, tex::LAMP)])
}
