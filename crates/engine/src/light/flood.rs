//! Dial's level-bucketed light flood (`light.rs`): expands cells strictly from highest light level down so no cell is
//! ever re-expanded at a lower level, packs the incoming direction into the top 3 bits of each queue entry to skip the
//! reverse face (5 neighbours instead of 6), and branches once on `has_dims` so dry chunks avoid per-cell water math.
//!
//! Invariants: produces the exact same light field as a plain BFS over edge weights `loss` (normal) and `2 * loss`
//! (`DIMS`), while touching fewer cells and reusing all bucket storage across chunks. Render cache only.

use super::{DIMS, FULL, PASSES};

/// Direction bits packed into bits 29..32 of each queue entry (`0..6` = arrived via that face, `7` = seed).
const DIR_SHIFT: u32 = 29;
const IDX_MASK: u32 = (1 << DIR_SHIFT) - 1;
const SEED_DIR: u32 = 7 << DIR_SHIFT;

/// Reusable level buckets for Dial's algorithm, sized up to the brightest source (`64` in `light::SOURCES`).
pub(super) struct DialBuckets {
    buckets: Vec<Vec<u32>>,
}

impl Default for DialBuckets {
    fn default() -> Self {
        Self { buckets: (0..=64).map(|_| Vec::new()).collect() }
    }
}

/// Floods sky light (`loss = 1`, seeds all at `FULL = 15`) outward from `seeds` in a field `w` cells wide.
pub(super) fn flood_sky(
    class: &[u8],
    light: &mut [u8],
    seeds: &[u32],
    dial: &mut DialBuckets,
    w: usize,
    has_dims: bool,
) {
    if seeds.is_empty() {
        return;
    }
    let ww = w * w;
    let b15 = &mut dial.buckets[FULL as usize];
    b15.clear();
    b15.extend(seeds.iter().map(|&i| i | SEED_DIR));
    if !has_dims {
        let offs = [-(1isize), 1, -(w as isize), w as isize, -(ww as isize), ww as isize];
        for level in (2..=FULL).rev() {
            let to = level - 1;
            let (lo, hi) = dial.buckets.split_at_mut(level as usize);
            let cur = &mut hi[0];
            let next = &mut lo[to as usize];
            for &entry in cur.iter() {
                let i = (entry & IDX_MASK) as usize;
                let skip = (entry >> DIR_SHIFT) ^ 1;
                for (d, &off) in offs.iter().enumerate() {
                    if d as u32 == skip {
                        continue;
                    }
                    let j = (i as isize + off) as usize;
                    if class[j] & PASSES != 0 && light[j] < to {
                        light[j] = to;
                        if to > 1 {
                            next.push((j as u32) | ((d as u32) << DIR_SHIFT));
                        }
                    }
                }
            }
            cur.clear();
        }
    } else {
        let offs = [-(1isize), 1, -(w as isize), w as isize, -(ww as isize), ww as isize];
        for level in (2..=FULL).rev() {
            let (lo, hi) = dial.buckets.split_at_mut(level as usize);
            let cur = &mut hi[0];
            for &entry in cur.iter() {
                let i = (entry & IDX_MASK) as usize;
                if light[i] != level {
                    continue;
                }
                let skip = (entry >> DIR_SHIFT) ^ 1;
                for (d, &off) in offs.iter().enumerate() {
                    if d as u32 == skip {
                        continue;
                    }
                    let j = (i as isize + off) as usize;
                    let c = class[j];
                    if c & PASSES == 0 {
                        continue;
                    }
                    let step = if c & DIMS != 0 { 2 } else { 1 };
                    let to = level.saturating_sub(step);
                    if light[j] < to {
                        light[j] = to;
                        if to > 1 {
                            lo[to as usize].push((j as u32) | ((d as u32) << DIR_SHIFT));
                        }
                    }
                }
            }
            cur.clear();
        }
    }
    dial.buckets[1].clear();
}

/// Floods block light (`loss` = 1 or 2) outward from `seeds`, recording every newly lit cell in `visited` so the
/// caller can zero `light` cell-by-cell without clearing the whole volume.
#[allow(clippy::too_many_arguments)]
pub(super) fn flood_block(
    class: &[u8],
    light: &mut [u8],
    seeds: &[u32],
    visited: &mut Vec<u32>,
    dial: &mut DialBuckets,
    loss: u8,
    w: usize,
    has_dims: bool,
) {
    if seeds.is_empty() {
        return;
    }
    let mut max_l = 0u8;
    for &i in seeds {
        let l = light[i as usize];
        if l > loss {
            dial.buckets[l as usize].push(i | SEED_DIR);
            if l > max_l {
                max_l = l;
            }
        }
    }
    if max_l <= loss {
        return;
    }
    let ww = w * w;
    let offs = [-(1isize), 1, -(w as isize), w as isize, -(ww as isize), ww as isize];
    if !has_dims {
        for level in (loss + 1..=max_l).rev() {
            let to = level - loss;
            let (lo, hi) = dial.buckets.split_at_mut(level as usize);
            let cur = &mut hi[0];
            if cur.is_empty() {
                continue;
            }
            let next = &mut lo[to as usize];
            for &entry in cur.iter() {
                let i = (entry & IDX_MASK) as usize;
                if light[i] != level {
                    continue;
                }
                let skip = (entry >> DIR_SHIFT) ^ 1;
                for (d, &off) in offs.iter().enumerate() {
                    if d as u32 == skip {
                        continue;
                    }
                    let j = (i as isize + off) as usize;
                    if class[j] & PASSES != 0 && light[j] < to {
                        if light[j] == 0 {
                            visited.push(j as u32);
                        }
                        light[j] = to;
                        if to > loss {
                            next.push((j as u32) | ((d as u32) << DIR_SHIFT));
                        }
                    }
                }
            }
            cur.clear();
        }
    } else {
        for level in (loss + 1..=max_l).rev() {
            let (lo, hi) = dial.buckets.split_at_mut(level as usize);
            let cur = &mut hi[0];
            if cur.is_empty() {
                continue;
            }
            for &entry in cur.iter() {
                let i = (entry & IDX_MASK) as usize;
                if light[i] != level {
                    continue;
                }
                let skip = (entry >> DIR_SHIFT) ^ 1;
                for (d, &off) in offs.iter().enumerate() {
                    if d as u32 == skip {
                        continue;
                    }
                    let j = (i as isize + off) as usize;
                    let c = class[j];
                    if c & PASSES == 0 {
                        continue;
                    }
                    let step = if c & DIMS != 0 { loss * 2 } else { loss };
                    let to = level.saturating_sub(step);
                    if light[j] < to {
                        if light[j] == 0 {
                            visited.push(j as u32);
                        }
                        light[j] = to;
                        if to > loss {
                            lo[to as usize].push((j as u32) | ((d as u32) << DIR_SHIFT));
                        }
                    }
                }
            }
            cur.clear();
        }
    }
    for b in &mut dial.buckets[..=loss as usize] {
        b.clear();
    }
}
