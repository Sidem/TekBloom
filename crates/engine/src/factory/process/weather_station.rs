//! The Weather Station (ATMOS, tech Meteorology): a 1×1 mast, 3 high, with an instrument screen, a rain gauge, an
//! anemometer and a vane (`tools/sculta/families/weather_station.mjs`). On power (`Energy::Optimizer`, a plain power sink: working while its grid gives any power)
//! it measures the atmosphere (`weather/`) for `RADIUS` blocks around; the host shows those readings on the world map
//! and under the minimap (`api/weather.rs`). It changes nothing in the world; nothing of its own is saved.
//!
//! To change its reach or draw: `RADIUS`, `STATION_KW`.

use crate::block::WEATHER_STATION;
use crate::math::IVec3;

use super::super::footprint::Footprint;
use super::super::Factory;
use super::{Energy, Pick, ProcessSpec, ProcessTier, Processor, Status};

/// Blocks around a working station whose weather it measures.
pub const RADIUS: i32 = 640;
/// What it draws on its power grid, in kW.
pub const STATION_KW: u32 = 20;

pub const WEATHER_STATION_SPEC: ProcessSpec = ProcessSpec {
    block: WEATHER_STATION,
    categories: &[],
    pick: Pick::ByInput,
    buffers: [0, 0, 0],
    side: 0,
    tiers: &[ProcessTier { energy: Energy::Optimizer, speed: 1000, fuel: 0, power: STATION_KW }],
    footprint: Footprint { size: [1, 1, 3], ports: &[] },
    verb: "Measuring",
    products: "weather",
    waiting: "Idle",
    map_colour: 0x7fd4ff,
    compute: 0,
    parts: &[],
};

impl Processor {
    /// The status line of a weather station (`None`: another processor).
    pub(super) fn weather_station_text(&self) -> Option<String> {
        if self.spec.block != WEATHER_STATION {
            return None;
        }
        Some(match self.status {
            Status::Working => format!("Measuring the weather within {RADIUS} blocks: see the map (M)"),
            Status::Off => "Switched off".to_string(),
            _ => "No power: hang it on a power pole".to_string(),
        })
    }
}

impl Factory {
    /// Blocks around a working weather station whose weather it measures.
    pub const WEATHER_RADIUS: i32 = RADIUS;

    /// Whether a working weather station measures column (`x`, `z`).
    pub fn weather_covers(&self, x: i32, z: i32) -> bool {
        let r2 = i64::from(RADIUS).pow(2);
        self.weather_stations().any(|(p, on)| on && i64::from(p.x - x).pow(2) + i64::from(p.z - z).pow(2) <= r2)
    }

    /// Every weather station's anchor, and whether it measures now (powered and not switched off).
    pub fn weather_stations(&self) -> impl Iterator<Item = (IVec3, bool)> + '_ {
        self.kinds.weather.iter().map(|&i| {
            let p = &self.processors[i as usize];
            (p.pos, p.status == Status::Working)
        })
    }
}

#[cfg(test)]
mod tests;
