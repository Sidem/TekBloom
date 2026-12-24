//! Full-spectrum horticultural LED Grow Light (`LOGIC-CTRL`): a 1×1×1 electric processor (`10 kW`) that illuminates
//! shaded, indoor, or greenhouse farmland within [`GROW_LIGHT_RADIUS`] blocks horizontally (up to
//! [`GROW_LIGHT_DROP`] blocks below) to full daylight (`1000` effective light).
//!
//! Designed to pair with `LOGIC-CTRL` clock + sky-light logic gates or a Power Breaker so players only draw 10 kW
//! when natural sunlight is missing.

use crate::block::GROW_LIGHT;
use crate::farm::Farms;
use crate::world::World;

use super::super::footprint::SINGLE;
use super::super::power::NOT_WIRED;
use super::specs::{Energy, Pick, ProcessSpec, ProcessTier};
use super::{Processor, Status};

/// Electric draw (kW) of one active Grow Light.
pub const GROW_LIGHT_KW: u32 = 10;
/// Horizontal radius (blocks) illuminated by a Grow Light (`13 × 13` area).
pub const GROW_LIGHT_RADIUS: i32 = 6;
/// Maximum vertical drop (blocks below the lamp) that receives full grow light.
pub const GROW_LIGHT_DROP: i32 = 8;

/// 1×1×1 electric Grow Light (`block::GROW_LIGHT`).
pub(super) const GROW_LIGHT_SPEC: ProcessSpec = ProcessSpec {
    block: GROW_LIGHT,
    categories: &[],
    pick: Pick::GrowLight,
    buffers: [0, 0, 0],
    side: 0,
    tiers: &[ProcessTier { energy: Energy::Electric, speed: 1000, fuel: 0, power: GROW_LIGHT_KW }],
    footprint: SINGLE,
    verb: "Lighting",
    products: "grow light",
    waiting: "Wire to power pole or logic breaker",
    map_colour: 0xe87ee0,
    compute: 0,
    parts: &[],
};

impl Processor {
    /// Steps a Grow Light: sets `Status::Working` while powered and applies artificial daylight to nearby fields.
    pub(crate) fn step_grow_light(&mut self, world: &World, farms: &mut Farms, tick: u64) {
        if self.spec.pick != Pick::GrowLight || self.status == Status::Off {
            return;
        }
        if self.speed == 0 {
            self.status = Status::NoPower;
            return;
        }
        self.status = Status::Working;
        farms.apply_grow_light(world, self.pos, GROW_LIGHT_RADIUS, GROW_LIGHT_DROP, tick);
    }

    /// Status line for HUD readout (`None` for other processors).
    pub(super) fn grow_light_text(&self) -> Option<String> {
        if self.spec.pick != Pick::GrowLight {
            return None;
        }
        Some(match self.status {
            Status::Working => {
                format!("Shining full-spectrum light ({GROW_LIGHT_RADIUS}-block radius, {GROW_LIGHT_KW} kW)")
            }
            Status::NoPower => NOT_WIRED.to_string(),
            _ => "Switched off (0 kW)".to_string(),
        })
    }
}
