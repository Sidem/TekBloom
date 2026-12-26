//! Spaghetti caves: tunnels where two noise fields are both near zero, sampled on a 4-block lattice. `generate`
//! asks `is_cave` per block below the surface; version 3 also skips cells near water (`water.rs`). Changing
//! the numbers of a released version changes its worlds: don't.
//!
//! Version 6 made caves rare: they exist only inside *cave zones* (a slow noise on a 192-block scale, wide
//! enough that a zone holds a cave system rather than one tunnel), and the tunnels are thinner. A chunk whose
//! lattice lies wholly outside the zones skips the two tunnel fields, which also makes generation faster.

use super::WorldGen;
use crate::math::IVec3;

/// How near zero both fields must be, squared (versions 1 to 5, and 6's thinner tunnels).
const TUNNEL: f32 = 0.0045;
const TUNNEL_V6: f32 = 0.0018;
/// Version 6: the zone noise must exceed this for caves to exist (about a quarter of the ground).
const ZONE_MIN: f32 = 0.2;

/// Spaghetti caves: tunnels where two independent noise fields are both near zero.
/// Noise is sampled on a 4-block lattice and trilinearly interpolated (~45x fewer noise calls).
pub(super) struct CaveField {
    a: [f32; 729],
    b: [f32; 729],
    /// Version 6: the zone noise at the lattice's columns (x then z), `None` for the older versions.
    zone: Option<[f32; 81]>,
    limit: f32,
}

impl CaveField {
    /// The cave field of the chunk at `base`; `None` when version 6 puts no cave anywhere in it.
    pub fn new(g: &WorldGen, base: IVec3) -> Option<Self> {
        let zone = (g.layers.ground >= 6).then(|| {
            let mut z = [0.0f32; 81];
            for iz in 0..9 {
                let zz = (base.z + iz * 4) as f64 / 192.0;
                for ix in (0..8).step_by(2) {
                    let [v0, v1] = g.cave_zone.noise2_x2(
                        (base.x + ix * 4) as f64 / 192.0,
                        (base.x + (ix + 1) * 4) as f64 / 192.0,
                        zz,
                    );
                    z[(iz * 9 + ix) as usize] = v0 as f32;
                    z[(iz * 9 + ix + 1) as usize] = v1 as f32;
                }
                z[(iz * 9 + 8) as usize] = g.cave_zone.noise2((base.x + 32) as f64 / 192.0, zz) as f32;
            }
            z
        });
        // Per-lattice-column active mask: skip `cave_a`/`cave_b` at lattice columns where every surrounding 4×4 cell
        // has all four `zone` corners below `ZONE_MIN` (bilinear interpolation can never reach `ZONE_MIN` there).
        let mut active = [true; 81];
        if let Some(z) = &zone {
            let mut any_cell = false;
            active = [false; 81];
            for cz in 0..8usize {
                for cx in 0..8usize {
                    let i00 = cz * 9 + cx;
                    if z[i00] >= ZONE_MIN || z[i00 + 1] >= ZONE_MIN || z[i00 + 9] >= ZONE_MIN || z[i00 + 10] >= ZONE_MIN
                    {
                        any_cell = true;
                        active[i00] = true;
                        active[i00 + 1] = true;
                        active[i00 + 9] = true;
                        active[i00 + 10] = true;
                    }
                }
            }
            if !any_cell {
                return None;
            }
        }
        let limit = if g.layers.ground >= 6 { TUNNEL_V6 } else { TUNNEL };
        let mut f = CaveField { a: [0.0; 729], b: [0.0; 729], zone, limit };
        for iy in 0..9 {
            let y = (base.y + iy * 4) as f64 / 30.0;
            for iz in 0..9 {
                let z = (base.z + iz * 4) as f64 / 52.0;
                let row_col = (iz * 9) as usize;
                let row = ((iy * 9 + iz) * 9) as usize;
                let mut ix = 0usize;
                while ix < 9 {
                    if !active[row_col + ix] {
                        ix += 1;
                        continue;
                    }
                    if ix + 1 < 9 && active[row_col + ix + 1] {
                        let x0 = (base.x + ix as i32 * 4) as f64 / 52.0;
                        let x1 = (base.x + (ix as i32 + 1) * 4) as f64 / 52.0;
                        let [a0, a1] = g.cave_a.noise3_x2(x0, x1, y, z);
                        let [b0, b1] = g.cave_b.noise3_x2(x0, x1, y, z);
                        (f.a[row + ix], f.a[row + ix + 1]) = (a0 as f32, a1 as f32);
                        (f.b[row + ix], f.b[row + ix + 1]) = (b0 as f32, b1 as f32);
                        ix += 2;
                    } else {
                        let x = (base.x + ix as i32 * 4) as f64 / 52.0;
                        f.a[row + ix] = g.cave_a.noise3(x, y, z) as f32;
                        f.b[row + ix] = g.cave_b.noise3(x, y, z) as f32;
                        ix += 1;
                    }
                }
            }
        }
        Some(f)
    }

    #[inline]
    pub fn is_cave(&self, x: usize, y: usize, z: usize) -> bool {
        let (ix, iy, iz) = (x >> 2, y >> 2, z >> 2);
        let (tx, ty, tz) = ((x & 3) as f32 * 0.25, (y & 3) as f32 * 0.25, (z & 3) as f32 * 0.25);
        let l = |a: f32, b: f32, t: f32| a + (b - a) * t;
        if let Some(zone) = &self.zone {
            let at = |dx: usize, dz: usize| zone[(iz + dz) * 9 + ix + dx];
            if l(l(at(0, 0), at(1, 0), tx), l(at(0, 1), at(1, 1), tx), tz) < ZONE_MIN {
                return false;
            }
        }
        let s = |f: &[f32; 729]| {
            let at = |dx: usize, dy: usize, dz: usize| f[((iy + dy) * 9 + iz + dz) * 9 + ix + dx];
            let c00 = l(at(0, 0, 0), at(1, 0, 0), tx);
            let c10 = l(at(0, 1, 0), at(1, 1, 0), tx);
            let c01 = l(at(0, 0, 1), at(1, 0, 1), tx);
            let c11 = l(at(0, 1, 1), at(1, 1, 1), tx);
            l(l(c00, c10, ty), l(c01, c11, ty), tz)
        };
        let (a, b) = (s(&self.a), s(&self.b));
        a * a + b * b < self.limit
    }
}

#[cfg(test)]
mod tests;
