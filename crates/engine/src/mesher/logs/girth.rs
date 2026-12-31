//! How thick a tree's wood is: a trunk thins with the wood it still carries, a limb with its way from the trunk.
//! Read from the grid within `TreeGrid::REACH`, as `node.rs` is. To give a log block its own thickness: a row in
//! `radii`.

use super::habit::habit;
use super::node::{is_leafy, is_trunk_col, linked, log};
use crate::block::{
    BlockId, ACACIA_LOG, BAMBOO, BAOBAB_LOG, BIRCH_LOG, CHERRY_LOG, EUCALYPTUS_LOG, OAK_TREE_LOG, PALM_LOG, PINE_LOG,
    REDWOOD_LOG, SNAG_LOG,
};
use crate::mesher::tree_grid::TreeGrid;

/// The load (logs above and around, `thickness`) at which a log is as thick as its species' trunk.
const LOAD_FULL: f32 = 5.0;

/// A species' thinnest twig and its trunk's radius, in blocks.
pub fn radii(b: BlockId) -> (f32, f32) {
    match b {
        BIRCH_LOG => (0.09, 0.3),
        OAK_TREE_LOG => (0.07, 0.4),
        SNAG_LOG => (0.12, 0.35),
        BAMBOO => (0.13, 0.13),
        PALM_LOG => (0.25, 0.35),
        EUCALYPTUS_LOG => (0.09, 0.36),
        CHERRY_LOG | ACACIA_LOG => (0.09, 0.38),
        PINE_LOG => (0.08, 0.36),
        REDWOOD_LOG | BAOBAB_LOG => (0.1, 0.42),
        _ => (0.1, 0.4),
    }
}

/// A single log's `(radius, leafy, trunk)`: a trunk tapers upward with the wood load above it; any non-trunk branch
/// (including rising branch elbows) tapers smoothly outward from the nearest trunk column to its species' twig.
/// Wood with no leaves near (bare low trunk, dead tree, player-built logs) keeps its full thickness.
pub fn thickness(g: &TreeGrid, c: [i32; 3], b: BlockId) -> (f32, bool, bool) {
    let (tip, base) = radii(b);
    let trunk = is_trunk_col(g, c);
    let leafy = is_leafy(g, c);
    if !leafy {
        return (base, false, trunk);
    }
    if !trunk {
        let share = habit(b).map_or(LIMB_SHARE, |hb| hb.share);
        let mut r = limb(g, c, tip, base * share);
        // Free living twig tips stay slender so they never look like thick wooden spears.
        let mut degree = 0;
        for i in 0..27 {
            let d = [i % 3 - 1, i / 3 % 3 - 1, i / 9 - 1];
            if d != [0; 3] && log(g, [c[0] + d[0], c[1] + d[1], c[2] + d[2]]) && linked(g, c, d) {
                degree += 1;
                if degree > 1 {
                    break;
                }
            }
        }
        if degree <= 1 {
            r = r.min(tip + (base * share - tip) * 0.25);
        }
        return (r, true, false);
    }
    let mut load = 0.0;
    for dy in 0..=4 {
        for dz in -2..=2i32 {
            for dx in -2..=2i32 {
                if log(g, [c[0] + dx, c[1] + dy, c[2] + dz]) {
                    load += 1.0 / (1 + dx.abs() + dz.abs()) as f32;
                }
            }
        }
    }
    (tip + (base - tip) * (load / LOAD_FULL).min(1.0), true, true)
}

/// How far out a limb thins to a twig, and its thickness where it leaves the trunk as a share of the trunk's.
const LIMB_REACH: f32 = 4.0;
const LIMB_SHARE: f32 = 0.52;

/// A limb log's radius, smoothly tapering by Euclidean horizontal distance from the nearest true trunk column:
/// `base` where it leaves the trunk, `tip` at its end.
fn limb(g: &TreeGrid, c: [i32; 3], tip: f32, base: f32) -> f32 {
    let mut best_d2 = f32::MAX;
    for dy in -2..=2 {
        for dz in -4..=4i32 {
            for dx in -4..=4i32 {
                let d2 = (dx * dx + dz * dz) as f32;
                if d2 < best_d2 && is_trunk_col(g, [c[0] + dx, c[1] + dy, c[2] + dz]) {
                    best_d2 = d2;
                }
            }
        }
    }
    if best_d2 == f32::MAX {
        return tip;
    }
    let dist = (best_d2.sqrt() - 1.0).max(0.0);
    let t = (dist / LIMB_REACH).min(1.0);
    tip + (base - tip) * (1.0 - t)
}
