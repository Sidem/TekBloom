//! The satellites the sky draws (`satellites.rs`), the launches and deorbits the HUD toasts (`orbit_fx.rs`), and what the
//! world map's satellite list needs: every one that is up, and bringing them down (`Action::Deorbit`).

use wasm_bindgen::prelude::*;

use crate::action::Action;
use crate::satellites::{Deorbit, KINDS, MAX_PER_KIND};
use crate::{Game, TICK};

/// Numbers per satellite in `satellite_list`.
const FIELDS: usize = 9;

#[wasm_bindgen]
impl Game {
    /// The satellites above the horizon for the camera: x, y, z of a unit direction and the kind's index, four floats each
    /// (empty when none are up, so a frame without satellites allocates nothing). Those burning up come first, with 8 and
    /// their heat (0 to 1) for the kind.
    pub fn sky_satellites(&self) -> Vec<f32> {
        let eye = self.render_eye;
        let mut out = self.orbit_fx.streaks(eye, self.sim.tick as f64 * TICK);
        out.extend(self.sim.factory.orbit.sky_directions(eye.x, eye.z, self.sim.tick));
        out
    }

    /// Pops the next satellite launch to toast ("in orbit"): its item, or 0 when there is none (`orbit_fx.rs`).
    pub fn next_launch(&mut self) -> u16 {
        self.orbit_fx.news.pop_front().map_or(0, |item| item.0)
    }

    /// Pops the next satellite brought down to toast ("deorbited"): its item, or 0 when there is none.
    pub fn next_deorbit(&mut self) -> u16 {
        self.orbit_fx.down.pop_front().map_or(0, |item| item.0)
    }

    /// Every satellite in orbit, in launch order, `satellite_fields()` numbers each: kind, the tick it left and the column
    /// (x, z) it left from (the three that name it to `deorbit`), the column (x, z) below it now, on the copy of the sky
    /// nearest the player, whether it covers the player (0 or 1), and the way it flies (x, z; any length).
    pub fn satellite_list(&self) -> Vec<f64> {
        let (eye, tick) = (self.body().pos.floor(), self.sim.tick);
        let mut out = Vec::new();
        for s in self.sim.factory.orbit.list() {
            let [dx, dz] = s.offset(eye.x, eye.z, tick);
            let (vx, vz) = s.velocity();
            let (x, z) = (f64::from(eye.x) + dx as f64 / 1000.0, f64::from(eye.z) + dz as f64 / 1000.0);
            let from = s.from.map(f64::from);
            let over = f64::from(u8::from(s.covers(eye.x, eye.z, tick)));
            out.extend([f64::from(s.kind), s.launched as f64, from[0], from[1], x, z, over, vx as f64, vz as f64]);
        }
        out
    }

    pub fn satellite_fields(&self) -> usize {
        FIELDS
    }

    /// The kinds of satellite, a line each in the order of their indices: name, and the reach of its footprint in blocks.
    pub fn satellite_kinds(&self) -> String {
        KINDS.iter().map(|k| format!("{}\t{}\n", k.name, k.reach)).collect()
    }

    /// The most satellites of one kind that stay up.
    pub fn satellite_limit(&self) -> usize {
        MAX_PER_KIND
    }

    /// Brings one satellite down (see `satellite_list` for what names it).
    pub fn deorbit(&mut self, launched: f64, x: i32, z: i32) {
        self.act(Action::Deorbit(Deorbit::One { launched: launched as u64, from: [x, z] }));
    }

    /// Brings every satellite of kind `kind` down.
    pub fn deorbit_kind(&mut self, kind: u8) {
        self.act(Action::Deorbit(Deorbit::Kind(kind)));
    }
}
