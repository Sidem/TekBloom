//! Seismic Thumper (`block::THUMPER`, F-SEIS): a powered 2×2×2 geophysical instrument that sounds a 64-block-wide
//! vertical cross-section and 48×48×H 3D subsurface volume down to bedrock (`seismic/`).
//!
//! - Core behaviour: a pure power sink (`Energy::Seismic`) with three tiers (Mk1 40 kW, Mk2 65 kW, Mk3 90 kW); no
//!   buffers, no saved extra state, no save-format bump. Scans are read-only queries (`seismic/`).
//! - Presentation: the body, hammer and lamp of each Mk are `tools/sculta/families/thumper.mjs`; `Look::Thumper` lifts
//!   and drops the hammer and widens a ring over the ground after each blow.
//!
//! To tune power draw or cycle period: adjust `THUMPER_TIERS` and `CYCLE_SECS` here.

use crate::block::{tex, THUMPER};
use crate::math::{hash3, Vec3};

use super::super::footprint::Footprint;
use super::super::power::FULL_SPEED;
use super::super::sculta::variant;
use super::hybrid::tint;
use super::model::{part, Look, Part};
use super::pose::axes;
use super::{Energy, Pick, ProcessSpec, ProcessTier, Processor, Status};

/// Seconds per hydraulic thump stroke at full power.
const CYCLE_SECS: f64 = 2.6;
/// How high the hammer is lifted off the anvil, whose top is at `ANVIL` (both as the recipe has them).
const LIFT_HEIGHT: f64 = 0.48;
const ANVIL: f64 = -0.74;
/// The ring over the ground after a blow: its height, and its radius from first to last.
const RING_Y: f64 = -0.95;
const RING: [f64; 2] = [1.05, 1.75];

/// Mk1 (red, 40 kW), Mk2 (violet kits, 65 kW), Mk3 (gold kits, 90 kW).
pub const THUMPER_TIERS: [ProcessTier; 3] = [
    ProcessTier { energy: Energy::Seismic, speed: 1000, fuel: 0, power: 40 },
    ProcessTier { energy: Energy::Seismic, speed: 1000, fuel: 0, power: 65 },
    ProcessTier { energy: Energy::Seismic, speed: 1000, fuel: 0, power: 90 },
];

pub const THUMPER_SPEC: ProcessSpec = ProcessSpec {
    block: THUMPER,
    categories: &[],
    pick: Pick::ByInput,
    buffers: [0, 0, 0],
    side: 0,
    tiers: &THUMPER_TIERS,
    footprint: Footprint { size: [2, 2, 2], ports: &[] },
    verb: "Sounding",
    products: "readings",
    waiting: "Idle",
    map_colour: 0x38bdf8,
    compute: 0,
    parts: &THUMPER_PARTS,
};

/// The banded plinth every Mk stands on, and what moves on it.
const THUMPER_PARTS: [Part; 2] = [
    part([0.0, -0.92, 0.0], [1.96, 0.16, 1.96], Look::Band(tex::THUMPER_TOP)),
    part([0.0; 3], [0.0; 3], Look::Thumper),
];

impl Processor {
    /// The target-card status line of a Seismic Thumper (`None` for other processors).
    pub(super) fn thumper_text(&self) -> Option<String> {
        if self.energy() != Energy::Seismic {
            return None;
        }
        let axis = if self.dir.is_multiple_of(2) { "N–S" } else { "E–W" };
        Some(match self.status {
            Status::Working if self.speed < FULL_SPEED => {
                format!("Low power ({}%) · noisy 64m {axis} slice · right-click to read", self.speed / 10)
            }
            Status::Working => format!("Seismic array active · 64m {axis} slice · right-click to read"),
            _ => "No power: wire to a power pole to sound the ground".to_string(),
        })
    }
}

/// Snapshot of a placed Seismic Thumper for `seismic/`: anchor, facing `dir`, tier (0..=2), power share (0..=1000),
/// tier power draw in kW, status code (0 = unpowered, 1 = working, 2 = switched off).
#[derive(Clone, Copy, Debug)]
pub struct ThumperInfo {
    pub anchor: crate::math::IVec3,
    pub dir: u8,
    pub tier: u8,
    pub power_share: u32,
    pub kw: u32,
    pub status: u8,
}

impl super::super::Factory {
    /// Returns [`ThumperInfo`] if `cell` belongs to a placed Seismic Thumper (any cell of its 2×2×2 footprint).
    pub fn thumper_at(&self, cell: crate::math::IVec3) -> Option<ThumperInfo> {
        let anchor = self.anchor_of(cell)?;
        let super::super::links::Slot::Process(i) = *self.at.get(&anchor)? else { return None };
        let p = &self.processors[i as usize];
        if p.spec.block != THUMPER {
            return None;
        }
        let status = match p.status {
            Status::Working => 1,
            Status::Off => 2,
            _ => 0,
        };
        Some(ThumperInfo {
            anchor,
            dir: p.dir,
            tier: p.tier,
            power_share: if status == 1 { p.speed } else { 0 },
            kw: p.stats().power,
            status,
        })
    }
}

/// Draws the hammer on its stroke, the lamp and the ring a blow sends out. Pure presentation: the phase comes from `time`
/// and `p.pos` alone.
pub(super) fn draw_dynamic(p: &Processor, out: &mut Vec<f32>, centre: Vec3, time: f64) {
    let working = p.status == Status::Working && p.speed > 0;
    let phase = if working {
        let rate = (f64::from(p.speed) / f64::from(FULL_SPEED)).clamp(0.25, 1.0);
        let offset = f64::from(hash3(0x5E15, p.pos.x, p.pos.y, p.pos.z) & 0xFFFF) / 65536.0;
        (time * rate / CYCLE_SECS + offset).fract()
    } else {
        0.0
    };

    // Lift slowly (0..0.64), hold briefly (0.64..0.76), slam sharply down (0.76..0.84), tiny damped recoil (0.84..1.0).
    let lift = if !working {
        0.0
    } else if phase < 0.64 {
        let u = phase / 0.64;
        u * u * (3.0 - 2.0 * u)
    } else if phase < 0.76 {
        1.0
    } else if phase < 0.84 {
        let u = (phase - 0.76) / 0.08;
        1.0 - u * u
    } else {
        let u = (phase - 0.84) / 0.16;
        (u * std::f64::consts::PI).sin() * (1.0 - u) * 0.10
    };

    let (frame, lit) = (axes(p.dir), tint(p, true));
    let up = |y: f64| centre + Vec3::new(0.0, y, 0.0);
    if let Some(m) = variant(THUMPER, "hammer", p.tier) {
        m.push(out, up(ANVIL + lift * LIFT_HEIGHT), frame, lit);
    }
    if let Some(m) = variant(THUMPER, "lamp", p.tier) {
        m.push(out, centre, frame, lit);
    }
    if working && phase >= 0.84 {
        let u = (phase - 0.84) / 0.16;
        let wide = (RING[0] + (RING[1] - RING[0]) * u) as f32;
        if let Some(m) = variant(THUMPER, "ring", 0) {
            m.scaled([wide, 1.0 - u as f32 * 0.8, wide]).push(out, up(RING_Y), frame, lit);
        }
    }
}
