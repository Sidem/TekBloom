//! Item model of the slim handheld `TORCH`: wooden shaft, dark collar and glowing flame tip.
//! Built from real cylinders, frustums, bars and boxes; bottoms rest at `-size[1] / 2` inside [-0.5, 0.5].

use std::sync::OnceLock;

use super::shapes::{cylinder, frustum, Build};
use super::{part, Form, Part};
use crate::block::{self, tex};
use crate::factory::sculta;
use crate::item::ItemId;

const ITEM_TORCH: ItemId = ItemId::block(block::TORCH);

pub(super) fn parts(item: ItemId) -> &'static [Part] {
    match item {
        ITEM_TORCH => authored_torch().unwrap_or(&TORCH_MODEL),
        _ => &[],
    }
}

/// Authored Sculta torch shaft & brazier paired with the two glowing ember crown parts that anchor live hand flames.
fn authored_torch() -> Option<&'static [Part]> {
    static BUILT: OnceLock<Option<[Part; 3]>> = OnceLock::new();
    BUILT
        .get_or_init(|| {
            let m = sculta::body(block::TORCH, 0)?;
            Some([
                Part {
                    center: m.centre.map(|v| v as f32),
                    size: m.size,
                    yaw: 0.0,
                    tex: [tex::MAT_METAL, 0, tex::MAT_METAL],
                    form: Form::Mesh(m.id, 0.0),
                },
                TORCH_MODEL[TORCH_MODEL.len() - 2],
                TORCH_MODEL[TORCH_MODEL.len() - 1],
            ])
        })
        .as_ref()
        .map(|a| a.as_slice())
}

/// A realistic handheld frontier torch: brass pommel, weathered scorched hardwood shaft, cross-laced leather grip
/// between brass binding rings, forged iron drip-guard & flared fire-basket with four cage ribs, and a charred
/// pitch-soaked glowing ember head crowned by a hot coal tip (the last two parts anchor the live moving flame in
/// `avatars/model.rs` and `fire_view/hand_torch.rs`; `icon_frame` keeps its flat sprite icon).
const TORCH_MODEL: [Part; 14] = Build::new()
    // Brass pommel cap & lower weathered hardwood shaft
    .with(frustum([0.0, -0.415, 0.0], 0.092, 0.044, 1.15, tex::MAT_BRASS))
    .with(frustum([0.0, -0.345, 0.0], 0.094, 0.105, 1.06, tex::TORCH_WOOD))
    // Cross-laced oiled leather grip sleeve (hand grip pivot at [0.0, -0.195, 0.0]) & brass binding rings
    .with(cylinder([0.0, -0.295, 0.0], 0.118, 0.022, tex::MAT_BRASS))
    .with(cylinder([0.0, -0.195, 0.0], 0.112, 0.190, tex::TORCH_WRAP))
    .with(cylinder([0.0, -0.095, 0.0], 0.118, 0.022, tex::MAT_BRASS))
    // Flared scorched upper wooden shaft
    .with(frustum([0.0, 0.022, 0.0], 0.104, 0.220, 1.24, tex::TORCH_WOOD))
    // Forged iron drip-guard flange & flared blackened iron sconce fire-cup
    .with(frustum([0.0, 0.142, 0.0], 0.175, 0.034, 1.16, tex::MAT_GUNMETAL))
    .with(frustum([0.0, 0.192, 0.0], 0.148, 0.072, 1.32, tex::SOOT))
    // Four wrought-iron brazier cage ribs cradling the burning pitch head
    .with(part([0.088, 0.242, 0.0], [0.020, 0.108, 0.020], tex::MAT_GUNMETAL))
    .with(part([-0.088, 0.242, 0.0], [0.020, 0.108, 0.020], tex::MAT_GUNMETAL))
    .with(part([0.0, 0.242, 0.088], [0.020, 0.108, 0.020], tex::MAT_GUNMETAL))
    .with(part([0.0, 0.242, -0.088], [0.020, 0.108, 0.020], tex::MAT_GUNMETAL))
    // Charred pitch-soaked ember head & glowing coal crown (last two parts define flame axis and tip)
    .with(frustum([0.0, 0.252, 0.0], 0.166, 0.128, 0.72, tex::TORCH_EMBER))
    .with(frustum([0.0, 0.320, 0.0], 0.114, 0.044, 0.44, tex::TORCH_EMBER))
    .done();
