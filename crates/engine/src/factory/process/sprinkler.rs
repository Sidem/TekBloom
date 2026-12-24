//! Piped rotary Sprinkler (`FARM-HARVEST`): a compact 1×1×1 processor taking piped water from any horizontal side
//! (`Role::Water`, fed automatically by `steam::draw_water`) and raising moisture on all fields within
//! [`SPRINKLER_RADIUS`] blocks (`13 × 13` coverage). Uses `Processor::progress` for its deterministic pulse timer
//! (zero extra saved state).

use std::f64::consts::TAU;

use crate::block::SPRINKLER;
use crate::farm::Farms;
use crate::math::{anim_angle, Vec3};

use crate::factory::sculta;

use super::super::footprint::{Footprint, Port, Role, Side, Which};
use super::model::{part, Look};
use super::pose::axes;
use super::specs::{Energy, Pick, ProcessSpec, ProcessTier};
use super::{Processor, Status};

/// Horizontal coverage radius (blocks) around a Piped Sprinkler (`13 × 13` area).
pub const SPRINKLER_RADIUS: i32 = 6;
/// Moisture gain (thousandths) applied per irrigation pulse to fields below optimal capacity.
pub const SPRINKLER_GAIN: u16 = 80;
/// Ticks between irrigation pulses (300 ticks = 5 seconds = 4 pulses per game day).
pub const IRRIGATE_TICKS: u32 = 300;

const WATER_FRONT: Port = Port { side: Side::Front, role: Role::Water, cell: Which::Nth(0) };
const WATER_BACK: Port = Port { side: Side::Back, role: Role::Water, cell: Which::Nth(0) };
const WATER_LEFT: Port = Port { side: Side::Left, role: Role::Water, cell: Which::Nth(0) };
const WATER_RIGHT: Port = Port { side: Side::Right, role: Role::Water, cell: Which::Nth(0) };

/// 1×1×1 piped rotary Sprinkler (`block::SPRINKLER`).
pub(super) const SPRINKLER_SPEC: ProcessSpec = ProcessSpec {
    block: SPRINKLER,
    categories: &[],
    pick: Pick::Irrigate,
    buffers: [0, 0, 0],
    side: 0,
    tiers: &[ProcessTier { energy: Energy::Recipe, speed: 1000, fuel: 0, power: 0 }],
    footprint: Footprint { size: [1, 1, 1], ports: &[WATER_FRONT, WATER_BACK, WATER_LEFT, WATER_RIGHT] },
    verb: "Irrigating",
    products: "moisture",
    waiting: "Pipe water from a pump to any side",
    map_colour: 0x3da8e0,
    compute: 0,
    parts: &[part([0.0, ARMS_AT, 0.0], [0.0; 3], Look::Sprinkler)],
};

/// Height of the arms' pivot, their speed (the mesh's `arms` part, `families/sprinkler.mjs`: they turn away from their
/// jets) and how far ahead of its arm a mouth stands.
const ARMS_AT: f32 = 0.315;
const ARMS_RATE: f64 = -4.2;
const MOUTH_AHEAD: f64 = 0.32;

impl Processor {
    /// Steps a Piped Sprinkler by one deterministic tick (no-op for other processors).
    pub(crate) fn step_sprinkler(&mut self, farms: &mut Farms) {
        if self.spec.pick != Pick::Irrigate || self.status == Status::Off {
            return;
        }
        if self.steam.water == 0 {
            self.status = Status::NoWater;
            return;
        }
        self.status = Status::Working;
        self.progress = self.progress.saturating_add(1);
        if self.progress >= IRRIGATE_TICKS {
            self.progress = 0;
            if farms.irrigate_radius(self.pos, SPRINKLER_RADIUS, SPRINKLER_GAIN) > 0 {
                self.steam.water = self.steam.water.saturating_sub(1);
            }
        }
    }

    /// Status readout line for a Piped Sprinkler (`None` for other processors).
    pub(super) fn sprinkler_text(&self) -> Option<String> {
        if self.spec.pick != Pick::Irrigate {
            return None;
        }
        Some(if self.status == Status::NoWater || self.steam.water == 0 {
            "No water: pipe any side to a pump".to_string()
        } else {
            format!("Irrigating {SPRINKLER_RADIUS}-block radius · {} water held", self.steam.water)
        })
    }
}

/// Draws the water flying from the two mouths while it sprays (the arms are the mesh's own part).
pub(super) fn draw_sprinkler(p: &Processor, out: &mut Vec<f32>, pivot: Vec3, time: f64) {
    if p.status != Status::Working || p.steam.water == 0 {
        return;
    }
    let Some(drop) = sculta::variant(SPRINKLER, "drop", p.tier) else { return };
    let angle = f64::from(p.dir) * (TAU * 0.25) + f64::from(anim_angle(time * ARMS_RATE)) + MOUTH_AHEAD;
    for arm in 0..2 {
        for k in 0..7 {
            let phase = ((time * 2.1 + f64::from(k) / 7.0) % 1.0).clamp(0.0, 1.0);
            // A drop left its mouth earlier, when the arm stood further on, and keeps some of its way round.
            let a = angle + f64::from(arm) * (TAU * 0.5) + phase * 0.5;
            let dist = 0.27 + phase * 3.6;
            let arc_y = 0.13 + phase * 0.72 - phase * phase * 1.10;
            let size = (1.0 - phase as f32 * 0.35).max(0.5);
            drop.scaled([size; 3]).push(out, pivot + Vec3::new(a.cos() * dist, arc_y, a.sin() * dist), axes(0), 0);
        }
    }
}
