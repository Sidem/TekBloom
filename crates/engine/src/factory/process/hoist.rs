//! The hoist (Milestone 10): a stack of hoist shaft blocks (`block::HOIST`, climbable like a ladder, no machine) and a
//! winch (a 1×1×1 processor, a power sink) beside the shaft's top cell. A body in a shaft whose winch is powered is
//! carried at `HOIST_SPEED` times the winch's power share (never slower than a ladder); with the winch dark or short
//! of power the shaft is just a ladder. The winch draws `WINCH_KW` whenever it hangs on a pole, used or not.
//!
//! Invariants: the core only holds the winch's grid share (`Processor::speed`, derived); `Factory::hoist_rate` is a
//! query over the world's blocks and that share, called by `authority.rs` each tick to set `Player::hoist` on bodies
//! (bodies are not core). Nothing here is saved.
//!
//! How it looks: the Sculta winding engine (`tools/sculta/families/hoist_winch.mjs`), its drum and depth dial standing
//! where the last rider in its shaft is (`Factory::show_rider`, presentation only), so they move only with a ride.
//!
//! To add a second kind of winch: a spec row like this and its block; the lookup takes any `Energy::Hoist` processor.

use std::f64::consts::{PI, TAU};

use crate::block::{tex, BlockId, HOIST, WINCH};
use crate::math::{IVec3, Vec3};

use super::super::footprint::SINGLE;
use super::super::links::Slot;
use super::super::render::push_mesh;
use super::super::{sculta, Factory};
use super::model::{local_sc, part, Look, Part, DIR_SC};
use super::{Energy, Pick, ProcessSpec, ProcessTier, Processor, Status};

/// Blocks a second at full power (a ladder is 3).
pub const HOIST_SPEED: f64 = 9.0;
/// What a winch draws on its grid, in kW.
pub const WINCH_KW: u32 = 20;
/// Shaft cells searched above a body for the top.
const MAX_SHAFT: i32 = 256;

pub const WINCH_SPEC: ProcessSpec = ProcessSpec {
    block: WINCH,
    categories: &[],
    pick: Pick::ByInput,
    buffers: [0, 0, 0],
    side: 0,
    tiers: &[ProcessTier { energy: Energy::Hoist, speed: 1000, fuel: 0, power: WINCH_KW }],
    footprint: SINGLE,
    verb: "Hoisting",
    products: "riders",
    waiting: "Idle",
    map_colour: 0xe2b428,
    compute: 0,
    parts: &WINCH_PARTS,
};

/// What moves on the authored body: the drum and the dial's hand, and the status lamp on its post.
const WINCH_PARTS: [Part; 2] =
    [part([0.0; 3], [0.0; 3], Look::Winch), part([-0.27, 0.40, 0.40], [0.09, 0.11, 0.09], Look::Lamp)];
/// The drum's axle and the dial's pin in the machine's frame, matching the recipe.
const DRUM: [f64; 3] = [0.0, -0.02, -0.02];
const DIAL: [f64; 3] = [0.27, 0.30, 0.462];
/// How far the drum turns for a block of rope: geared down from its real radius, or its spokes would blur into a
/// standstill at full speed.
const DRUM_TURN: f64 = 1.2;
/// The dial's scale: its hand sweeps from `DIAL_ZERO` (riders level with the winch) over `DIAL_SWEEP` radians for this
/// many blocks of depth, and stays there below.
const DIAL_BLOCKS: f64 = 64.0;
const DIAL_ZERO: f64 = -0.75 * PI;
const DIAL_SWEEP: f64 = 1.5 * PI;

/// The drum and the depth dial's hand, both where the last rider's height puts them.
pub(super) fn draw_winch(p: &Processor, out: &mut Vec<f32>, centre: Vec3, yaw: f32) {
    let (height, _) = p.display_turn.get();
    let (s, c) = DIR_SC[p.dir as usize & 3];
    let dir = |v: [f64; 3]| local_sc(Vec3::ZERO, s, c, v);
    let tint = super::hybrid::tint(p, true);
    if let Some(m) = sculta::variant(WINCH, "drum", 0) {
        let pitch = (height * DRUM_TURN).rem_euclid(TAU) as f32;
        push_mesh(out, centre + dir(DRUM), yaw, pitch, m.size, m.id, tex::MAT_METAL, tint);
    }
    if let Some(m) = sculta::variant(WINCH, "needle", 0) {
        let (s, c) = (DIAL_ZERO + DIAL_SWEEP * (-height / DIAL_BLOCKS).clamp(0.0, 1.0)).sin_cos();
        m.push(out, centre + dir(DIAL), [dir([c, -s, 0.0]), dir([s, c, 0.0]), dir([0.0, 0.0, 1.0])], tint);
    }
}

impl Processor {
    /// The status line of a winch (`None`: another processor).
    pub(super) fn hoist_text(&self) -> Option<String> {
        if self.energy() != Energy::Hoist {
            return None;
        }
        Some(match self.status {
            Status::Working => format!("Shaft running at {} blocks a second", self.speed * HOIST_SPEED as u32 / 1000),
            _ => "No power: the shaft is only a ladder (hang the winch on a pole)".to_string(),
        })
    }
}

impl Factory {
    /// Blocks a second a body with its feet at `feet` is carried by a powered hoist (0: not in a shaft, or the shaft
    /// has no winch beside its top cell, or the winch has no power). `block` reads the world's blocks.
    pub fn hoist_rate(&self, feet: Vec3, block: &mut impl FnMut(i32, i32, i32) -> BlockId) -> f64 {
        self.hoist_winch(feet, block).map_or(0.0, |p| HOIST_SPEED * f64::from(p.speed) / 1000.0)
    }

    /// Turns the winch that carries a body with its feet at `feet`, if any, to where the body is (presentation only).
    pub fn show_rider(&self, feet: Vec3, block: &mut impl FnMut(i32, i32, i32) -> BlockId) {
        if let Some(p) = self.hoist_winch(feet, block).filter(|p| p.speed > 0) {
            p.display_turn.set((feet.y - f64::from(p.pos.y), 0.0));
        }
    }

    /// The winch with the most power beside the top cell of the shaft a body with its feet at `feet` is in.
    fn hoist_winch(&self, feet: Vec3, block: &mut impl FnMut(i32, i32, i32) -> BlockId) -> Option<&Processor> {
        let base = feet.floor();
        let mut cell = [base, base + IVec3::new(0, 1, 0)]
            .into_iter()
            .find(|c| block(c.x, c.y, c.z) == HOIST)
            .unwrap_or(IVec3::new(0, i32::MIN, 0));
        if cell.y == i32::MIN {
            return None;
        }
        for _ in 0..MAX_SHAFT {
            if block(cell.x, cell.y + 1, cell.z) != HOIST {
                break;
            }
            cell.y += 1;
        }
        let around = [(0, 1, 0), (1, 0, 0), (-1, 0, 0), (0, 0, 1), (0, 0, -1)];
        around
            .into_iter()
            .filter_map(|(dx, dy, dz)| match self.at.get(&(cell + IVec3::new(dx, dy, dz))) {
                Some(&Slot::Process(i)) => Some(&self.processors[i as usize]),
                _ => None,
            })
            .filter(|p| p.energy() == Energy::Hoist)
            .max_by_key(|p| p.speed)
    }
}

#[cfg(test)]
mod tests;
