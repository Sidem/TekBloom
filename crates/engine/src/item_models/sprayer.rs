//! Item model of the handheld Paint Sprayer (`PAINT_SPRAYER`, L-COLOUR).

use crate::block::tex;
use crate::item::{ItemId, PAINT_SPRAYER};

use super::shapes::{bar_x, cylinder, Build};
use super::{part, Part};

pub(super) fn parts(item: ItemId) -> &'static [Part] {
    match item {
        PAINT_SPRAYER => &PAINT_SPRAYER_MODEL,
        _ => &[],
    }
}

/// Handheld HVLP paint spray gun pointing along +x, resting on -0.22 (matches `PAINT_SPRAYER` `size[1] = 0.44`):
/// dark rubber pistol grip, brushed steel air body, brass air cap & spray nozzle, and a cylindrical underslung
/// paint canister cup with brass collar.
const PAINT_SPRAYER_MODEL: [Part; 10] = Build::new()
    // Pistol grip resting on y = -0.22 (-0.22 .. +0.06).
    .with(part([-0.24, -0.08, 0.0], [0.12, 0.28, 0.10], tex::MAT_RUBBER))
    // Trigger lever in front of grip.
    .with(part([-0.14, 0.01, 0.0], [0.04, 0.12, 0.04], tex::MAT_BRASS))
    // Lower air-hose fitting under grip.
    .with(cylinder([-0.24, -0.20, 0.0], 0.07, 0.04, tex::MAT_BRASS))
    // Main gun body barrel along +x (y = 0.06 .. 0.19).
    .with(part([-0.04, 0.125, 0.0], [0.46, 0.13, 0.11], tex::MAT_METAL))
    // Rear pressure regulator dial.
    .with(bar_x([-0.29, 0.125, 0.0], 0.05, 0.09, tex::MAT_GUNMETAL))
    // Underslung cylindrical paint canister cup (bottom at -0.21, top at +0.04).
    .with(cylinder([0.08, -0.085, 0.0], 0.22, 0.25, tex::MAT_AETHER))
    // Brass lid & siphon neck joining canister to gun body.
    .with(cylinder([0.08, 0.055, 0.0], 0.23, 0.035, tex::MAT_BRASS))
    .with(cylinder([0.08, 0.08, 0.0], 0.07, 0.04, tex::MAT_GUNMETAL))
    // Front brass air cap & precision spray nozzle tip.
    .with(bar_x([0.23, 0.125, 0.0], 0.09, 0.11, tex::MAT_BRASS))
    .with(bar_x([0.30, 0.125, 0.0], 0.06, 0.055, tex::MAT_GUNMETAL))
    .done();
