//! What the bench draws on its Sculta body (`Look::Bench`, `tools/sculta/families/logic_bench.mjs`): the letter on each
//! post that takes or gives a signal, a lamp on its cap (green on, red wrong), the program drum that turns once as a run
//! goes, and the strip of lights along the front that fills with it, red where it stopped. Posts the puzzle does not use
//! show a blank plate.

use std::f64::consts::TAU;

use crate::block::{tex, LOGIC_BENCH};
use crate::factory::sculta::variant;
use crate::math::Vec3;

use super::super::super::render::push_box;
use super::super::model::{local_sc, DIR_SC};
use super::puzzles::INPUTS;
use super::{Processor, Run};

/// Lights of the strip.
const LIGHTS: usize = 16;
/// The top of a post's cap, from the bench's middle, and the middle of the program drum.
const CAP: f64 = 0.309;
const DRUM: [f64; 3] = [0.0, 0.165, -0.30];

pub(in crate::factory::process) fn draw_bench(p: &Processor, out: &mut Vec<f32>, centre: Vec3, yaw: f32) {
    let Some(b) = p.bench() else { return };
    let (s, c) = DIR_SC[p.dir as usize & 3];
    let at = |x: f64, y: f64, z: f64| local_sc(centre, s, c, [x, y, z]);
    let dir = |v: [f64; 3]| local_sc(Vec3::ZERO, s, c, v);
    let puzzle = b.puzzle();
    let lamp = variant(LOGIC_BENCH, "lamp", 0);
    let upright = [dir([1.0, 0.0, 0.0]), dir([0.0, 1.0, 0.0]), dir([0.0, 0.0, 1.0])];
    for post in 0..5u16 {
        let x = f64::from(post) - 2.0;
        let i = usize::from(post);
        let used = if i < INPUTS { i < puzzle.ins.len() } else { i - INPUTS < puzzle.outs.len() };
        let face = if used { tex::POST_FIRST + post } else { tex::STEEL };
        push_box(out, at(x, 0.18, 0.0), yaw, [0.40, 0.20, 0.36], 0.0, [tex::FRAME, face, tex::FRAME], false);
        let on = if i < INPUTS { p.post_on(post as u8) } else { b.got >> (i - INPUTS) & 1 == 1 };
        let wrong = i >= INPUTS && b.run == Run::Wrong && b.wrong >> (i - INPUTS) & 1 == 1;
        // The status lamp's states (`process/hybrid.rs`).
        let state = match (wrong, on) {
            (true, _) => 3,
            (false, true) => 1,
            (false, false) => 0,
        };
        if let Some(m) = lamp {
            m.push(out, at(x, CAP, 0.0), upright, state << 3);
        }
    }
    let progress = b.progress();
    if let Some(m) = variant(LOGIC_BENCH, "drum", 0) {
        let (ts, tc) = (f64::from(progress) / 1000.0 * TAU).sin_cos();
        let axes = [upright[0], dir([0.0, tc, ts]), dir([0.0, -ts, tc])];
        m.push(out, at(DRUM[0], DRUM[1], DRUM[2]), axes, 0);
    }
    let lit = (progress as usize * LIGHTS).div_ceil(1000);
    for k in 0..LIGHTS {
        let x = (k as f64 + 0.5) / LIGHTS as f64 * 4.4 - 2.2;
        let colour = match b.run {
            Run::Wrong if k + 1 == lit.max(1) => tex::LAMP_RED,
            _ if k < lit => tex::LAMP_GREEN,
            _ => tex::MAT_RUBBER,
        };
        push_box(out, at(x, -0.11, 0.36), yaw, [0.16, 0.05, 0.04], 0.0, [colour; 3], false);
    }
}
