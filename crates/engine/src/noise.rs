//! Seeded gradient noise (Perlin's improved noise) with fBm helpers, used by world generation.
//! Output must stay bit-identical for a seed: terrain, caves and trees are derived from it.

use crate::math::{lerp, Rng};

pub struct Perlin {
    perm: [u8; 512],
}

#[inline]
fn fade(t: f64) -> f64 {
    t * t * t * (t * (t * 6.0 - 15.0) + 10.0)
}

#[inline]
fn grad2(h: u8, x: f64, y: f64) -> f64 {
    match h & 7 {
        0 => x + y,
        1 => -x + y,
        2 => x - y,
        3 => -x - y,
        4 => x,
        5 => -x,
        6 => y,
        _ => -y,
    }
}

#[inline]
fn grad3(h: u8, x: f64, y: f64, z: f64) -> f64 {
    let h = h & 15;
    let u = if h < 8 { x } else { y };
    let v = if h < 4 {
        y
    } else if h == 12 || h == 14 {
        x
    } else {
        z
    };
    let su = f64::from_bits(u.to_bits() ^ (u64::from(h & 1) << 63));
    let sv = f64::from_bits(v.to_bits() ^ (u64::from(h & 2) << 62));
    su + sv
}

#[cfg(target_arch = "wasm32")]
#[inline]
fn fade_x2(t: core::arch::wasm32::v128) -> core::arch::wasm32::v128 {
    use core::arch::wasm32::*;
    let t2 = f64x2_mul(t, t);
    let t3 = f64x2_mul(t2, t);
    let inner =
        f64x2_add(f64x2_mul(t, f64x2_sub(f64x2_mul(t, f64x2_splat(6.0)), f64x2_splat(15.0))), f64x2_splat(10.0));
    f64x2_mul(t3, inner)
}

#[cfg(target_arch = "wasm32")]
#[inline]
fn lerp_x2(
    t: core::arch::wasm32::v128,
    a: core::arch::wasm32::v128,
    b: core::arch::wasm32::v128,
) -> core::arch::wasm32::v128 {
    use core::arch::wasm32::*;
    f64x2_add(a, f64x2_mul(t, f64x2_sub(b, a)))
}

impl Perlin {
    pub fn new(seed: u64) -> Self {
        let mut p = [0u8; 256];
        for (i, v) in p.iter_mut().enumerate() {
            *v = i as u8;
        }
        let mut rng = Rng::new(seed);
        for i in (1..256).rev() {
            let j = rng.below(i as u32 + 1) as usize;
            p.swap(i, j);
        }
        let mut perm = [0u8; 512];
        for (i, v) in perm.iter_mut().enumerate() {
            *v = p[i & 255];
        }
        Self { perm }
    }

    #[inline]
    fn p(&self, i: usize) -> usize {
        self.perm[i] as usize
    }

    /// Roughly in [-1, 1].
    pub fn noise2(&self, x: f64, y: f64) -> f64 {
        let (x0, y0) = (x.floor(), y.floor());
        let xi = (x0 as i64 & 255) as usize;
        let yi = (y0 as i64 & 255) as usize;
        let (xf, yf) = (x - x0, y - y0);
        let (u, v) = (fade(xf), fade(yf));
        let a = self.p(xi) + yi;
        let b = self.p(xi + 1) + yi;
        let (aa, ab, ba, bb) = (self.perm[a], self.perm[a + 1], self.perm[b], self.perm[b + 1]);
        lerp(
            v,
            lerp(u, grad2(aa, xf, yf), grad2(ba, xf - 1.0, yf)),
            lerp(u, grad2(ab, xf, yf - 1.0), grad2(bb, xf - 1.0, yf - 1.0)),
        )
    }

    /// Evaluates `noise2` at `(x0, y)` and `(x1, y)` sharing all y work (and `wasm32::f64x2` SIMD when available).
    #[inline]
    pub fn noise2_x2(&self, x0: f64, x1: f64, y: f64) -> [f64; 2] {
        let y0 = y.floor();
        let yi = (y0 as i64 & 255) as usize;
        let yf = y - y0;
        let yf1 = yf - 1.0;
        let v = fade(yf);
        let (fx0, fx1) = (x0.floor(), x1.floor());
        let (xi0, xi1) = ((fx0 as i64 & 255) as usize, (fx1 as i64 & 255) as usize);
        let (xf0, xf1) = (x0 - fx0, x1 - fx1);
        let a0 = self.p(xi0) + yi;
        let b0 = self.p(xi0 + 1) + yi;
        let a1 = self.p(xi1) + yi;
        let b1 = self.p(xi1 + 1) + yi;
        let pm = &self.perm;
        let g00_0 = grad2(pm[a0], xf0, yf);
        let g10_0 = grad2(pm[b0], xf0 - 1.0, yf);
        let g01_0 = grad2(pm[a0 + 1], xf0, yf1);
        let g11_0 = grad2(pm[b0 + 1], xf0 - 1.0, yf1);
        let g00_1 = grad2(pm[a1], xf1, yf);
        let g10_1 = grad2(pm[b1], xf1 - 1.0, yf);
        let g01_1 = grad2(pm[a1 + 1], xf1, yf1);
        let g11_1 = grad2(pm[b1 + 1], xf1 - 1.0, yf1);
        #[cfg(target_arch = "wasm32")]
        {
            use core::arch::wasm32::*;
            let u = fade_x2(f64x2(xf0, xf1));
            let vv = f64x2_splat(v);
            let r0 = lerp_x2(u, f64x2(g00_0, g00_1), f64x2(g10_0, g10_1));
            let r1 = lerp_x2(u, f64x2(g01_0, g01_1), f64x2(g11_0, g11_1));
            let r = lerp_x2(vv, r0, r1);
            [f64x2_extract_lane::<0>(r), f64x2_extract_lane::<1>(r)]
        }
        #[cfg(not(target_arch = "wasm32"))]
        {
            let (u0, u1) = (fade(xf0), fade(xf1));
            [
                lerp(v, lerp(u0, g00_0, g10_0), lerp(u0, g01_0, g11_0)),
                lerp(v, lerp(u1, g00_1, g10_1), lerp(u1, g01_1, g11_1)),
            ]
        }
    }

    /// Roughly in [-1, 1].
    pub fn noise3(&self, x: f64, y: f64, z: f64) -> f64 {
        let (x0, y0, z0) = (x.floor(), y.floor(), z.floor());
        let xi = (x0 as i64 & 255) as usize;
        let yi = (y0 as i64 & 255) as usize;
        let zi = (z0 as i64 & 255) as usize;
        let (xf, yf, zf) = (x - x0, y - y0, z - z0);
        let (u, v, w) = (fade(xf), fade(yf), fade(zf));
        let a = self.p(xi) + yi;
        let aa = self.p(a) + zi;
        let ab = self.p(a + 1) + zi;
        let b = self.p(xi + 1) + yi;
        let ba = self.p(b) + zi;
        let bb = self.p(b + 1) + zi;
        let pm = &self.perm;
        lerp(
            w,
            lerp(
                v,
                lerp(u, grad3(pm[aa], xf, yf, zf), grad3(pm[ba], xf - 1.0, yf, zf)),
                lerp(u, grad3(pm[ab], xf, yf - 1.0, zf), grad3(pm[bb], xf - 1.0, yf - 1.0, zf)),
            ),
            lerp(
                v,
                lerp(u, grad3(pm[aa + 1], xf, yf, zf - 1.0), grad3(pm[ba + 1], xf - 1.0, yf, zf - 1.0)),
                lerp(u, grad3(pm[ab + 1], xf, yf - 1.0, zf - 1.0), grad3(pm[bb + 1], xf - 1.0, yf - 1.0, zf - 1.0)),
            ),
        )
    }

    /// Evaluates `noise3` at `(x0, y, z)` and `(x1, y, z)` sharing `(y, z)` setup and using `f64x2` SIMD on wasm32.
    #[inline]
    pub fn noise3_x2(&self, x0: f64, x1: f64, y: f64, z: f64) -> [f64; 2] {
        let (y0, z0) = (y.floor(), z.floor());
        let (yi, zi) = ((y0 as i64 & 255) as usize, (z0 as i64 & 255) as usize);
        let (yf, zf) = (y - y0, z - z0);
        let (yf1, zf1) = (yf - 1.0, zf - 1.0);
        let (v, w) = (fade(yf), fade(zf));
        let (fx0, fx1) = (x0.floor(), x1.floor());
        let (xi0, xi1) = ((fx0 as i64 & 255) as usize, (fx1 as i64 & 255) as usize);
        let (xf0, xf1) = (x0 - fx0, x1 - fx1);
        let pm = &self.perm;
        let eval_grads = |xi: usize, xf: f64| -> [f64; 8] {
            let a = self.p(xi) + yi;
            let aa = self.p(a) + zi;
            let ab = self.p(a + 1) + zi;
            let b = self.p(xi + 1) + yi;
            let ba = self.p(b) + zi;
            let bb = self.p(b + 1) + zi;
            let xf1 = xf - 1.0;
            [
                grad3(pm[aa], xf, yf, zf),
                grad3(pm[ba], xf1, yf, zf),
                grad3(pm[ab], xf, yf1, zf),
                grad3(pm[bb], xf1, yf1, zf),
                grad3(pm[aa + 1], xf, yf, zf1),
                grad3(pm[ba + 1], xf1, yf, zf1),
                grad3(pm[ab + 1], xf, yf1, zf1),
                grad3(pm[bb + 1], xf1, yf1, zf1),
            ]
        };
        let g0 = eval_grads(xi0, xf0);
        let g1 = eval_grads(xi1, xf1);
        #[cfg(target_arch = "wasm32")]
        {
            use core::arch::wasm32::*;
            let u = fade_x2(f64x2(xf0, xf1));
            let vv = f64x2_splat(v);
            let ww = f64x2_splat(w);
            let l0 = lerp_x2(
                vv,
                lerp_x2(u, f64x2(g0[0], g1[0]), f64x2(g0[1], g1[1])),
                lerp_x2(u, f64x2(g0[2], g1[2]), f64x2(g0[3], g1[3])),
            );
            let l1 = lerp_x2(
                vv,
                lerp_x2(u, f64x2(g0[4], g1[4]), f64x2(g0[5], g1[5])),
                lerp_x2(u, f64x2(g0[6], g1[6]), f64x2(g0[7], g1[7])),
            );
            let r = lerp_x2(ww, l0, l1);
            [f64x2_extract_lane::<0>(r), f64x2_extract_lane::<1>(r)]
        }
        #[cfg(not(target_arch = "wasm32"))]
        {
            let (u0, u1) = (fade(xf0), fade(xf1));
            let finish = |u: f64, g: [f64; 8]| {
                lerp(
                    w,
                    lerp(v, lerp(u, g[0], g[1]), lerp(u, g[2], g[3])),
                    lerp(v, lerp(u, g[4], g[5]), lerp(u, g[6], g[7])),
                )
            };
            [finish(u0, g0), finish(u1, g1)]
        }
    }

    /// Fractal Brownian motion, normalised by total amplitude.
    pub fn fbm2(&self, x: f64, y: f64, octaves: u32) -> f64 {
        let (mut sum, mut amp, mut freq, mut norm) = (0.0, 1.0, 1.0, 0.0);
        for o in 0..octaves {
            // Offset each octave so they don't all share a lattice point at the origin.
            let off = o as f64 * 17.31;
            sum += amp * self.noise2(x * freq + off, y * freq - off);
            norm += amp;
            amp *= 0.5;
            freq *= 2.0;
        }
        sum / norm
    }

    /// Evaluates `fbm2` at `(x0, y)` and `(x1, y)` together, bit-identical to two `fbm2` calls.
    #[inline]
    pub fn fbm2_x2(&self, x0: f64, x1: f64, y: f64, octaves: u32) -> [f64; 2] {
        let (mut sum0, mut sum1, mut amp, mut freq, mut norm) = (0.0, 0.0, 1.0, 1.0, 0.0);
        for o in 0..octaves {
            let off = o as f64 * 17.31;
            let [n0, n1] = self.noise2_x2(x0 * freq + off, x1 * freq + off, y * freq - off);
            sum0 += amp * n0;
            sum1 += amp * n1;
            norm += amp;
            amp *= 0.5;
            freq *= 2.0;
        }
        [sum0 / norm, sum1 / norm]
    }
}

#[cfg(test)]
mod tests;
