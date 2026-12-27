//! The way to bed on the first night (`FIRST-NIGHT`, presentation only, never saved): while the bed quest is the goal, a
//! string of soft lights lies along the ground the player can walk, running towards the bed, and the bed glows.
//!
//! - The way is a search over cells a person can stand in (`search`), from the feet to the bed through the loaded world:
//!   steps of one block up, three down, doors open, water only when there is no better way. It is looked for again when
//!   the player has moved on, at most once a `REFRESH`. Out of reach or too far, it leads to the nearest spot it found.
//! - The lights are halos (`halos.rs`), so they are drawn, faded by fog and hidden behind walls like a lamp's.
//!
//! To tune: the constants. To light the way somewhere else: `path_goal`.

use std::cmp::Reverse;
use std::collections::BinaryHeap;

use rustc_hash::FxHashMap;

use crate::block::{is_door, BED, LIQUID, SOLID};
use crate::factory::DIRS;
use crate::halos::HALO_FLOATS;
use crate::math::{IVec3, Vec3};
use crate::quests::BED_QUEST_ID;
use crate::world::World;
use crate::Game;

/// Most cells one search looks at, seconds between searches, and how far the player moves before the next.
const MAX_CELLS: usize = 6000;
const REFRESH: f64 = 1.0;
const MOVED: i32 = 2;
/// Every how many steps of the way a light lies, how many are lit at once, and how high they float.
const SPACING: usize = 2;
const LIGHTS: usize = 32;
const FLOAT: f64 = 0.35;
/// The lights' colour, and the bed's: warm, like a lit window.
const PATH_RGB: [f32; 3] = [1.0, 0.82, 0.45];
const BED_RGB: [f32; 3] = [1.0, 0.72, 0.38];
/// What a step through water costs next to one on land.
const WADE: u32 = 6;

const UP: IVec3 = IVec3::new(0, 1, 0);

#[derive(Default)]
pub(crate) struct NightPath {
    /// The cells of the way, from the player's feet to the goal.
    way: Vec<IVec3>,
    from: Option<IVec3>,
    wait: f64,
}

impl Game {
    /// Where the lights lead now: the bed, while the first night's bed quest is what the player should do.
    fn path_goal(&self) -> Option<IVec3> {
        if self.rest_hands.lying_cell().is_some() || self.active_quest_id() != Some(BED_QUEST_ID) {
            return None;
        }
        let bed = self.sim.opening?.hut?.bunk;
        (self.sim.world.get_block(bed) == Some(BED)).then_some(bed)
    }

    /// Once a frame, after the lamps' halos: the lights along the way and the glow of the bed.
    pub(crate) fn write_night_path(&mut self, eye: Vec3, time: f64, dt: f64) {
        let Some(bed) = self.path_goal() else {
            self.night_path.way.clear();
            self.night_path.from = None;
            return;
        };
        let feet = self.body().pos.floor();
        let p = &mut self.night_path;
        p.wait -= dt;
        let moved = p.from.is_none_or(|f| (f.x - feet.x).abs().max((f.z - feet.z).abs()) >= MOVED);
        if moved && p.wait <= 0.0 {
            p.wait = REFRESH;
            p.from = Some(feet);
            p.way = search(&self.sim.world, feet, bed);
        }
        let mut light = |at: Vec3, radius: f32, rgb: [f32; 3], strength: f32| {
            let at = at - eye;
            let halo: [f32; HALO_FLOATS] =
                [at.x as f32, at.y as f32, at.z as f32, radius, rgb[0], rgb[1], rgb[2], strength];
            self.halos.extend_from_slice(&halo);
        };
        for (i, c) in self.night_path.way.iter().skip(2).step_by(SPACING).take(LIGHTS).enumerate() {
            // A brighter spot runs along the way, so the lights point where to go.
            let wave = ((time * 5.0 - i as f64) * 0.7).sin().max(0.0) as f32;
            let far = 1.0 - i as f32 / LIGHTS as f32;
            let at = c.as_vec3() + Vec3::new(0.5, FLOAT, 0.5);
            light(at, 0.42 + 0.2 * wave, PATH_RGB, (0.55 + 0.45 * wave) * (0.4 + 0.6 * far));
        }
        let pulse = 0.75 + 0.25 * (time * 2.2).sin() as f32;
        light(bed.as_vec3() + Vec3::new(0.5, 0.8, 0.5), 2.4, BED_RGB, pulse);
    }
}

/// Whether a person's body fits in cell `c` (a cell of unloaded world is no place).
fn open(world: &World, c: IVec3) -> bool {
    world.get_block(c).is_some_and(|b| !SOLID[b as usize] || is_door(b))
}

/// The cell to stand in next to `c` in direction `d`, and what the step costs.
fn step(world: &World, c: IVec3, d: IVec3) -> Option<(IVec3, u32)> {
    let side = c + d;
    for up in [1, 0, -1, -2, -3] {
        let at = side + UP * up;
        if !(open(world, at) && open(world, at + UP)) {
            continue;
        }
        let under = world.get_block(at - UP)? as usize;
        // Going up takes headroom here, going down takes it there.
        let clear = if up > 0 { open(world, c + UP + UP) } else { (up..0).all(|k| open(world, side + UP * (k + 2))) };
        if !clear {
            return None;
        }
        if SOLID[under] && !is_door(under as crate::block::BlockId) {
            return Some((at, 1 + up.unsigned_abs()));
        }
        if LIQUID[under] {
            return Some((at, WADE));
        }
    }
    None
}

/// The way from `from` to beside `to`, both ends included; as near as it gets when there is none.
fn search(world: &World, from: IVec3, to: IVec3) -> Vec<IVec3> {
    let left = |c: IVec3| ((c.x - to.x).abs() + (c.z - to.z).abs()) as u32 + (c.y - to.y).unsigned_abs();
    let mut came: FxHashMap<IVec3, (IVec3, u32)> = FxHashMap::default();
    let mut open_cells = BinaryHeap::new();
    let key = |c: IVec3| (c.x, c.y, c.z);
    came.insert(from, (from, 0));
    open_cells.push(Reverse((left(from), key(from))));
    let mut best = from;
    while let Some(Reverse((_, (x, y, z)))) = open_cells.pop() {
        let c = IVec3::new(x, y, z);
        if left(c) < left(best) {
            best = c;
        }
        if left(c) <= 1 || came.len() > MAX_CELLS {
            break;
        }
        let cost = came[&c].1;
        for d in DIRS {
            let Some((n, add)) = step(world, c, d) else { continue };
            if came.get(&n).is_none_or(|&(_, old)| cost + add < old) {
                came.insert(n, (c, cost + add));
                open_cells.push(Reverse((cost + add + left(n), key(n))));
            }
        }
    }
    let mut way = vec![best];
    while way[way.len() - 1] != from {
        way.push(came[&way[way.len() - 1]].0);
    }
    way.reverse();
    way
}

#[cfg(test)]
mod tests;
