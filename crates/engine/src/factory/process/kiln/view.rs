//! The glass kiln at work (`Look::Kiln`, `tools/sculta/families/glass_kiln.mjs`): the fire in its arch, its status lamp and
//! the blowpipe, which turns about itself while glass is melted, the gather on its end growing with the batch. Clay and
//! porcelain are fired without the pipe: it rests bare on its fork. The fire is drawn at any range, the rest near the
//! camera. Presentation only: all of it follows the batch. The constants match the recipe's measures.

use crate::block::GLASS_KILN;
use crate::factory::sculta::{variant, Mesh};
use crate::math::Vec3;
use crate::recipes::Category;

use super::super::display::NEAR;
use super::super::hybrid::tint;
use super::super::model::batch_share;
use super::super::pose::{axes, point};
use super::super::{Processor, Status};

/// The gather's middle before the arch, and the point over the fork the pipe runs through.
const GATHER: [f64; 3] = [0.0, -0.12, 0.435];
const FORK: [f64; 3] = [0.40, 0.055, 0.43];
/// Radians a second a glassblower turns the pipe.
const TURN: f64 = 2.4;
/// The gather's size when a batch starts and ends, as shares of the mesh's.
const SMALL: f64 = 0.45;
const BIG: f64 = 1.0;

pub(in crate::factory::process) fn draw_kiln(p: &Processor, out: &mut Vec<f32>, centre: Vec3, time: f64) {
    let frame = axes(p.dir);
    let lit = tint(p, true);
    if let Some(m) = variant(GLASS_KILN, "glow", 0) {
        m.push(out, centre, frame, lit);
    }
    if centre.length() > NEAR {
        return;
    }
    if let Some(m) = variant(GLASS_KILN, "lamp", 0) {
        m.push(out, centre, frame, lit);
    }
    let melting = p.batch_recipe().is_some_and(|r| r.category == Category::Glassmaking);
    let turn = if melting && p.status == Status::Working { time * TURN } else { 0.0 };
    let gather = centre + point(frame, GATHER);
    if let Some(m) = variant(GLASS_KILN, "pipe", 0) {
        m.push(out, gather, pipe_axes(frame, turn), lit);
    }
    if let Some(m) = variant(GLASS_KILN, "gather", 0).filter(|_| melting) {
        let size = SMALL + (BIG - SMALL) * batch_share(p, time).unwrap_or(0.0);
        let blob = Mesh { centre: m.centre.map(|c| c * size), size: m.size.map(|s| s * size as f32), ..m };
        blob.push(out, gather, frame, lit);
    }
}

/// The pipe's axes: its own y runs from the gather over the fork, turned about itself by `turn`.
fn pipe_axes(frame: [Vec3; 3], turn: f64) -> [Vec3; 3] {
    let run = [0, 1, 2].map(|k| FORK[k] - GATHER[k]);
    let long = run.iter().map(|v| v * v).sum::<f64>().sqrt();
    let along = run.map(|v| v / long);
    // Level, across the pipe; the third completes the frame.
    let flat = along[0].hypot(along[2]);
    let across = [-along[2] / flat, 0.0, along[0] / flat];
    let third = [
        across[1] * along[2] - across[2] * along[1],
        across[2] * along[0] - across[0] * along[2],
        across[0] * along[1] - across[1] * along[0],
    ];
    let [x, y, z] = [across, along, third].map(|v| point(frame, v));
    super::super::pose::about_y([x, y, z], turn)
}

#[cfg(test)]
mod tests;
