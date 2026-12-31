//! Palm fronds: long arching cards, each one whole painted frond (its outline is the texture's, so the card keeps its
//! width), rooted in the trunk's crown hub, which every frond block finds for itself within `TreeGrid::REACH`, so
//! neighbouring chunks agree. To change how a crown spreads: `palm_fronds`.

use super::{r, unit, Card, Style, SEED};
use crate::block::PALM_LOG;
use crate::math::hash3;
use crate::mesher::shaped::Shaped;
use crate::mesher::tree_grid::TreeGrid;

/// The share of its bend taken off a frond.
const EASE: f32 = 0.3;

impl Card {
    /// Palm fronds for one `PALM_FRONDS` block: when near a palm trunk's crown (`crown`), anchored directly into the
    /// trunk's crown hub and aligned radially along its arching arms with rolled 3D cross-sections; otherwise a
    /// standalone fallback. Also writes single-segment wider fronds into `out.far` for canopies past 64 blocks.
    pub(super) fn palm_fronds(
        &self,
        st: &Style,
        out_dir: [f32; 3],
        crown: Option<[f32; 3]>,
        w: [i32; 3],
        out: &mut Shaped,
    ) {
        let Some(hub) = crown else {
            for k in 0..st.cards {
                let h = hash3(SEED ^ k.wrapping_mul(0x9E37_79B9), w[0], w[1], w[2]);
                let h2 = hash3(h, w[2], w[0], w[1]);
                self.frond_fallback(st, out_dir, h, h2, k == 0, out);
            }
            return;
        };
        let rel = [0.5 - hub[0], 0.5 - hub[1], 0.5 - hub[2]];
        let dist = (rel[0] * rel[0] + rel[2] * rel[2]).sqrt();
        if dist < 0.5 {
            // Crown cap directly atop the trunk: a 6-frond rosette emerging from inside the crown hub in all directions.
            let h0 = hash3(SEED, w[0], w[1], w[2]);
            let az0 = r(h0, 0) * std::f32::consts::PI;
            for k in 0..6u32 {
                let h = hash3(SEED ^ k.wrapping_mul(0x9E37_79B9), w[0], w[1], w[2]);
                let h2 = hash3(h, w[2], w[0], w[1]);
                let yaw = az0 + k as f32 * (std::f32::consts::TAU / 6.0) + r(h, 4) * 0.18;
                let (s, c) = yaw.sin_cos();
                let f = [c, 0.0, s];
                let lift = 0.5 + 0.5 * r(h2, 3).abs();
                let reach = 1.65 + r(h, 3) * 0.22;
                let p0 = [hub[0] - f[0] * 0.22, hub[1] - 0.10, hub[2] - f[2] * 0.22];
                let p1 = [hub[0] + f[0] * (reach * 0.52), hub[1] + 0.65 + lift * 0.20, hub[2] + f[2] * (reach * 0.52)];
                let p2 = [hub[0] + f[0] * reach, hub[1] + 0.25 - lift * 0.22, hub[2] + f[2] * reach];
                let roll = if k % 2 == 0 { 0.38 } else { -0.38 };
                self.emit_frond(f, roll, [p0, p1, p2], [0.55; 3], h2, k % 2 == 0, out);
            }
            return;
        }
        let base_yaw = rel[2].atan2(rel[0]);
        for k in 0..st.cards {
            let h = hash3(SEED ^ k.wrapping_mul(0x9E37_79B9), w[0], w[1], w[2]);
            let h2 = hash3(h, w[2], w[0], w[1]);
            let spread = if k % 2 == 0 { -1.0 } else { 1.0 };
            let lift = st.tilt * (0.5 + 0.5 * r(h2, 3).abs());
            if dist <= 1.85 {
                // Inner frond ring: root directly inside the trunk crown hub and arch smoothly through this block.
                let yaw = base_yaw + spread * 0.13 + r(h, 4) * 0.09;
                let (s, c) = yaw.sin_cos();
                let f = [c, 0.0, s];
                let p0 = [hub[0] - f[0] * 0.15, hub[1] - 0.05, hub[2] - f[2] * 0.15];
                let p1 = [0.5 + f[0] * 0.35, 0.5 + 0.22 + lift * 0.18, 0.5 + f[2] * 0.35];
                let out_len = 1.40 + r(h, 3) * 0.22;
                let p2 = [0.5 + f[0] * out_len, 0.5 - 0.12 - lift * 0.28, 0.5 + f[2] * out_len];
                self.emit_frond(f, spread * 0.42, [p0, p1, p2], [0.6; 3], h2, k == 0, out);
            } else {
                // Outer frond arm: overlap back into the inner frond along the radial vector and droop to a tapered tip.
                let yaw = base_yaw + spread * 0.09 + r(h, 4) * 0.07;
                let (s, c) = yaw.sin_cos();
                let f = [c, 0.0, s];
                let back = (dist - 0.25).min(1.40);
                let p0 = [0.5 - f[0] * back, 0.5 + 0.18, 0.5 - f[2] * back];
                let p1 = [0.5 + r(h, 0) * 0.10, 0.5 + 0.10 + r(h, 1) * 0.08, 0.5 + r(h, 2) * 0.10];
                let out_len = 1.05 + r(h, 3) * 0.18;
                let droop = 0.85 + 0.45 * lift + (dist - 1.85).min(2.0) * 0.20;
                let p2 = [p1[0] + f[0] * out_len, p1[1] - droop, p1[2] + f[2] * out_len];
                self.emit_frond(f, spread * 0.48, [p0, p1, p2], [0.6; 3], h2, k == 0, out);
            }
        }
    }

    /// Fallback arching frond for a `PALM_FRONDS` block without a palm trunk nearby.
    fn frond_fallback(&self, st: &Style, out_dir: [f32; 3], h: u32, h2: u32, far: bool, out: &mut Shaped) {
        let flat = (out_dir[0] * out_dir[0] + out_dir[2] * out_dir[2]).sqrt();
        let yaw =
            if flat < 0.25 { r(h, 4) * std::f32::consts::PI } else { out_dir[2].atan2(out_dir[0]) + r(h, 4) * 0.5 };
        let (s, c) = yaw.sin_cos();
        let f = [c, 0.0, s];
        let len = st.size * 0.85 * (1.0 + r(h, 3) * 0.15);
        let lift = st.tilt * (0.5 + 0.5 * r(h2, 3).abs());
        let centre = [0.5 + r(h, 0) * 0.2, 0.5 + r(h, 1) * 0.1, 0.5 + r(h, 2) * 0.2];
        let p0 = [centre[0] - f[0] * 0.25, centre[1], centre[2] - f[2] * 0.25];
        let p1 = [p0[0] + f[0] * (len * 0.5), p0[1] + len * 0.12 * lift, p0[2] + f[2] * (len * 0.5)];
        let p2 = [p1[0] + f[0] * (len * 0.42), p1[1] - len * 0.45 * (0.4 + lift), p1[2] + f[2] * (len * 0.42)];
        self.emit_frond(f, r(h2, 4) * 0.4, [p0, p1, p2], [len * 0.25; 3], h2, far, out);
    }

    /// Emits a two-segment rolled palm frond card along spine `[p0, p1, p2]` with half-widths `[w0, w1, w2]`, and when
    /// `far` is true also appends a single wider quad spanning `p0..p2` into `out.far`.
    #[allow(clippy::too_many_arguments)]
    fn emit_frond(&self, f: [f32; 3], roll: f32, p: [[f32; 3]; 3], w: [f32; 3], h2: u32, far: bool, out: &mut Shaped) {
        // A card bends at its middle only: taken a little off, so a frond arches instead of breaking there.
        let mid = std::array::from_fn(|k| p[1][k] * (1.0 - EASE) + (p[0][k] + p[2][k]) * 0.5 * EASE);
        let p = [p[0], mid, p[2]];
        let layer = self.layer(h2 >> 28);
        // The stem's foot is held still by the crown; the tip sways.
        let vert = |(u, v, pt): (u32, u32, [f32; 3])| self.vert(pt, u, v, h2 >> 20 & 63, true, 1.0 - v as f32 * 0.5);
        let (sr, cr) = roll.sin_cos();
        let across = [-f[2] * cr, sr, f[0] * cr];
        let wide = |pt: [f32; 3], hw: f32, sgn: f32| std::array::from_fn(|k| pt[k] + across[k] * hw * sgn);
        for (a, b, wa, wb, va, vb) in [(p[0], p[1], w[0], w[1], 2, 1), (p[1], p[2], w[1], w[2], 1, 0)] {
            let q = [
                (0, va, wide(a, wa, -1.0)),
                (1, va, wide(a, wa, 1.0)),
                (1, vb, wide(b, wb, 1.0)),
                (0, vb, wide(b, wb, -1.0)),
            ];
            out.packed(true, q.map(vert), layer);
        }
        if far {
            let (wa, wb) = (w[1] * 1.3, w[2] * 1.3);
            let q = [
                (0, 2, wide(p[0], wa, -1.0)),
                (1, 2, wide(p[0], wa, 1.0)),
                (1, 0, wide(p[2], wb, 1.0)),
                (0, 0, wide(p[2], wb, -1.0)),
            ];
            out.packed_far(q.map(vert), layer);
        }
    }
}

/// The palm trunk's crown hub in `c`-local offset coordinates (where `c`'s centre is `[0.5; 3]`), found by searching
/// `TreeGrid` within 4 blocks horizontally for the nearest top `PALM_LOG` (no `PALM_LOG` in the 3×3 above it).
/// Reads only relative offsets inside `TreeGrid::REACH` (= 5), so neighbouring chunks always agree across a border.
pub(super) fn palm_crown(g: &TreeGrid, c: [i32; 3]) -> Option<[f32; 3]> {
    let mut best: Option<([i32; 3], bool, i32)> = None;
    for dy in -3..=1 {
        for dz in -4..=4 {
            for dx in -4..=4 {
                let p = [c[0] + dx, c[1] + dy, c[2] + dz];
                if g.at(p[0], p[1], p[2]) != PALM_LOG {
                    continue;
                }
                let mut has_above = false;
                for az in -1..=1 {
                    for ax in -1..=1 {
                        if g.at(p[0] + ax, p[1] + 1, p[2] + az) == PALM_LOG {
                            has_above = true;
                        }
                    }
                }
                let is_top = !has_above;
                let d2 = dx * dx + dy * dy + dz * dz;
                let better = match best {
                    None => true,
                    Some((_, b_top, b_d2)) => (is_top && !b_top) || (is_top == b_top && d2 < b_d2),
                };
                if better {
                    best = Some(([dx, dy, dz], is_top, d2));
                }
            }
        }
    }
    let ([dx, dy, dz], _, _) = best?;
    let top = [c[0] + dx, c[1] + dy, c[2] + dz];
    let mut lean = [0.0f32, 1.0, 0.0];
    'below: for bz in -1..=1 {
        for bx in -1..=1 {
            if g.at(top[0] + bx, top[1] - 1, top[2] + bz) == PALM_LOG {
                lean = unit([-bx as f32, 1.0, -bz as f32]);
                break 'below;
            }
        }
    }
    Some([dx as f32 + 0.5 + lean[0] * 0.30, dy as f32 + 0.5 + lean[1] * 0.30, dz as f32 + 0.5 + lean[2] * 0.30])
}
