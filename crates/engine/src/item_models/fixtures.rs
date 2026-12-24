//! 3D item models for blocks that are meshed with the terrain but are no cubes: wall ladders, 1×2 flat doors (oak,
//! iron, and all nine other woods), the wood fence, the bed and the sign, and the hoist shaft, whose cube says nothing
//! and which shows the headframe that stands over one.

use std::sync::OnceLock;

use crate::block::{self, tex, BED, HOIST, IRON_DOOR, LADDER, OTHER_WOODS, SIGN, WOOD_DOOR, WOOD_FENCE};
use crate::factory::sculta;
use crate::item::ItemId;

use super::shapes::bar_x;
use super::{part, Form, Part};

/// Flat wooden ladder: two upright side rails and four evenly spaced hardwood rungs.
const LADDER_MODEL: [Part; 6] = [
    part([-0.28, 0.0, 0.0], [0.09, 0.96, 0.08], tex::PLANKS),
    part([0.28, 0.0, 0.0], [0.09, 0.96, 0.08], tex::PLANKS),
    part([0.0, -0.34, 0.0], [0.48, 0.07, 0.06], tex::HANDLE),
    part([0.0, -0.11, 0.0], [0.48, 0.07, 0.06], tex::HANDLE),
    part([0.0, 0.12, 0.0], [0.48, 0.07, 0.06], tex::HANDLE),
    part([0.0, 0.35, 0.0], [0.48, 0.07, 0.06], tex::HANDLE),
];

/// Builds a tall 1×2-proportioned flat wooden door model from `(frame_tex, panel_tex)`.
const fn wood_door_model(frame: u16, panel: u16) -> [Part; 11] {
    [
        // Outer stiles (left & right).
        part([-0.22, 0.0, 0.0], [0.08, 0.96, 0.08], frame),
        part([0.22, 0.0, 0.0], [0.08, 0.96, 0.08], frame),
        // Bottom, middle lock, and top rails.
        part([0.0, -0.43, 0.0], [0.36, 0.10, 0.08], frame),
        part([0.0, -0.02, 0.0], [0.36, 0.10, 0.08], frame),
        part([0.0, 0.43, 0.0], [0.36, 0.10, 0.08], frame),
        // Recessed lower panel + center stile.
        part([0.0, -0.225, 0.0], [0.36, 0.31, 0.045], panel),
        part([0.0, -0.225, 0.0], [0.04, 0.31, 0.065], frame),
        // Upper window mullions (2×2 cross) + iron hinges & brass knob at waist height.
        part([0.0, 0.205, 0.0], [0.04, 0.35, 0.06], frame),
        part([0.0, 0.205, 0.0], [0.36, 0.04, 0.06], frame),
        part([-0.20, 0.26, 0.0], [0.10, 0.05, 0.095], tex::MAT_GUNMETAL),
        part([0.19, -0.02, 0.0], [0.07, 0.07, 0.13], tex::MAT_BRASS),
    ]
}

const OAK_DOOR_MODEL: [Part; 11] = wood_door_model(tex::WOOD_FLOOR, tex::PLANKS);

/// Tall 1×2-proportioned flat iron door with riveted steel panel and barred upper viewport.
const IRON_DOOR_MODEL: [Part; 11] = [
    part([-0.22, 0.0, 0.0], [0.08, 0.96, 0.08], tex::MAT_GUNMETAL),
    part([0.22, 0.0, 0.0], [0.08, 0.96, 0.08], tex::MAT_GUNMETAL),
    part([0.0, -0.43, 0.0], [0.36, 0.10, 0.08], tex::MAT_GUNMETAL),
    part([0.0, 0.0, 0.0], [0.36, 0.14, 0.08], tex::MAT_GUNMETAL),
    part([0.0, 0.43, 0.0], [0.36, 0.10, 0.08], tex::MAT_GUNMETAL),
    part([0.0, -0.225, 0.0], [0.36, 0.31, 0.05], tex::MAT_METAL),
    part([0.0, -0.225, 0.0], [0.36, 0.05, 0.07], tex::MAT_GUNMETAL),
    part([0.0, 0.17, 0.0], [0.36, 0.035, 0.045], tex::MAT_GUNMETAL),
    part([0.0, 0.29, 0.0], [0.36, 0.035, 0.045], tex::MAT_GUNMETAL),
    part([0.0, 0.23, 0.0], [0.04, 0.30, 0.05], tex::MAT_GUNMETAL),
    part([0.19, -0.02, 0.0], [0.07, 0.07, 0.13], tex::MAT_METAL),
];

const OTHER_WOOD_DOORS: [[Part; 11]; OTHER_WOODS] = {
    let mut out = [OAK_DOOR_MODEL; OTHER_WOODS];
    let mut w = 0;
    while w < OTHER_WOODS {
        let p = block::tex::TREE_LAYERS_END + 4 * w as u16;
        out[w] = wood_door_model(p + 1, p);
        w += 1;
    }
    out
};

/// 2×1×1 sculpted timber-and-wool bed model (scaled to fit the item cube, resting on its legs at `y = -0.30`).
const BED_MODEL: [Part; 12] = [
    // 4 dark-wood corner posts (head taller, foot shorter).
    part([-0.20, -0.06, -0.44], [0.055, 0.48, 0.055], tex::TORCH_WOOD),
    part([0.20, -0.06, -0.44], [0.055, 0.48, 0.055], tex::TORCH_WOOD),
    part([-0.20, -0.15, 0.44], [0.055, 0.30, 0.055], tex::TORCH_WOOD),
    part([0.20, -0.15, 0.44], [0.055, 0.30, 0.055], tex::TORCH_WOOD),
    // Bedframe side rails & plank base.
    part([-0.20, -0.19, 0.0], [0.04, 0.08, 0.88], tex::TORCH_WOOD),
    part([0.20, -0.19, 0.0], [0.04, 0.08, 0.88], tex::TORCH_WOOD),
    // Headboard & footboard panels.
    part([0.0, -0.02, -0.44], [0.38, 0.34, 0.04], tex::PLANKS),
    part([0.0, -0.12, 0.44], [0.38, 0.16, 0.04], tex::PLANKS),
    // Plush cream wool mattress.
    part([0.0, -0.12, 0.0], [0.39, 0.11, 0.85], tex::WOOL_FLEECE),
    // Plump linen pillow at the head.
    part([0.0, -0.04, -0.31], [0.32, 0.075, 0.18], tex::LINEN),
    // Warm terracotta quilt blanket & crisp folded linen cuff.
    part([0.0, -0.085, 0.12], [0.42, 0.08, 0.62], tex::TERRACOTTA),
    part([0.0, -0.06, -0.17], [0.43, 0.045, 0.10], tex::LINEN),
];

fn scaled_mesh(block: block::BlockId, span: f32) -> Option<Part> {
    let m = sculta::body(block, 0)?;
    let k = 1.0 / span;
    let size = m.size.map(|s| s * k);
    Some(Part {
        center: [0.0, -0.5 + size[1] * 0.5, 0.0],
        size,
        yaw: 0.0,
        tex: [tex::MAT_METAL, 0, tex::MAT_METAL],
        form: Form::Mesh(m.id, 0.0),
    })
}

/// Split-rail Wood Fence icon (bottom = -0.50): three cedar posts joined by twin horizontal rails.
const WOOD_FENCE_ICON: [Part; 5] = [
    part([-0.36, -0.05, 0.0], [0.12, 0.90, 0.12], tex::LOG_SIDE),
    part([0.0, -0.05, 0.0], [0.12, 0.90, 0.12], tex::LOG_SIDE),
    part([0.36, -0.05, 0.0], [0.12, 0.90, 0.12], tex::LOG_SIDE),
    part([0.0, 0.16, 0.0], [0.86, 0.10, 0.08], tex::PLANKS),
    part([0.0, -0.20, 0.0], [0.86, 0.10, 0.08], tex::PLANKS),
];

/// A box tilted by `pitch` about its own x after `yaw` turns it (`Form::Lean`).
const fn lean(c: [f32; 3], size: [f32; 3], yaw: f32, pitch: f32, layer: u16) -> Part {
    Part { center: c, size, yaw, tex: [layer; 3], form: Form::Lean(pitch) }
}

/// A mine headframe: four legs leaning in to a platform, the sheave wheel on top, its rope down into the shaft.
const HEADFRAME: [Part; 13] = {
    // A leg from a corner of the collar up to the platform: yaw aims its lean at the middle (`lean`).
    const L: [f32; 3] = [0.05, 0.78, 0.05];
    const P: f32 = 0.333;
    const Q: f32 = std::f32::consts::FRAC_PI_4;
    [
        part([0.0, -0.47, 0.0], [0.8, 0.06, 0.8], tex::CONCRETE),
        part([0.0, -0.435, 0.0], [0.36, 0.01, 0.36], tex::SOOT),
        lean([-0.21, -0.07, -0.21], L, -Q, P, tex::FRAME),
        part([0.0, 0.0, -0.193], [0.39, 0.03, 0.03], tex::FRAME),
        part([-0.193, 0.0, 0.0], [0.03, 0.03, 0.39], tex::FRAME),
        lean([0.21, -0.07, -0.21], L, Q, P, tex::FRAME),
        lean([-0.21, -0.07, 0.21], L, -3.0 * Q, P, tex::FRAME),
        part([0.0, 0.31, 0.0], [0.3, 0.03, 0.3], tex::FRAME),
        Part { tex: [tex::STEEL, tex::MAT_GUNMETAL, tex::STEEL], ..bar_x([0.0, 0.43, 0.0], 0.05, 0.36, 0) },
        bar_x([0.03, 0.43, 0.0], 0.06, 0.08, tex::FRAME),
        part([0.0, 0.0, 0.17], [0.015, 0.85, 0.015], tex::MAT_RUBBER),
        part([0.193, 0.0, 0.0], [0.03, 0.03, 0.39], tex::FRAME),
        lean([0.21, -0.07, 0.21], L, 3.0 * Q, P, tex::FRAME),
    ]
};

pub(super) fn parts(item: ItemId) -> &'static [Part] {
    static BED_SCULTA: OnceLock<Option<[Part; 1]>> = OnceLock::new();
    static SIGN_SCULTA: OnceLock<Option<[Part; 1]>> = OnceLock::new();
    let Some(b) = item.places() else { return &[] };
    match b {
        LADDER => &LADDER_MODEL,
        HOIST => &HEADFRAME,
        WOOD_FENCE => &WOOD_FENCE_ICON,
        BED => BED_SCULTA.get_or_init(|| scaled_mesh(BED, 2.0).map(|p| [p])).as_ref().map_or(&BED_MODEL[..], |a| a),
        SIGN => SIGN_SCULTA.get_or_init(|| scaled_mesh(SIGN, 2.0).map(|p| [p])).as_ref().map_or(&[], |a| a),
        WOOD_DOOR => &OAK_DOOR_MODEL,
        IRON_DOOR => &IRON_DOOR_MODEL,
        _ => match block::wood_block(b) {
            Some((w, 2)) => &OTHER_WOOD_DOORS[w],
            _ => &[],
        },
    }
}
