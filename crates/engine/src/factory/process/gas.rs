//! Natural gas machines (CHEM-GAS): the gas well (`GAS_WELL`), wellhead separator (`WELLHEAD_SEPARATOR`), gas plant
//! (`GAS_PLANT`), gas turbine (`GAS_TURBINE`) and steam reformer (`STEAM_REFORMER`).
//!
//! - `GAS_WELL` and `WELLHEAD_SEPARATOR` are `Pick::Pump` wells (`pump.rs`): the gas well draws raw gas from `GAS_SHALE`
//!   deposits; the wellhead separator sits over `OIL_SAND` and recovers associated raw gas alongside crude oil.
//! - `GAS_PLANT` (`Category::GasProcessing`) sweetens and fractionates raw gas into methane, ethane, LPG and sulfur
//!   (water-cooled, 3 side outputs like the refinery).
//! - `STEAM_REFORMER` (`Category::Reforming`) reforms methane with steam into hydrogen barrels at 100 kW (a fifth of
//!   the electrolyser's draw).
//! - `GAS_TURBINE` (`Energy::Gas`) is a clean 600 kW power source burning methane barrels (`METHANE_KJ`) or LPG barrels
//!   (`LPG_KJ`), returning empty barrels and running before smoky diesel generators in `Power::balance`.

use crate::block::{GAS_PLANT, GAS_TURBINE, GAS_WELL, STEAM_REFORMER, WELLHEAD_SEPARATOR};
use crate::inventory::Stack;
use crate::item::{ItemId, EMPTY_BARREL, LPG_BARREL, METHANE_BARREL};
use crate::recipes::Category;
use crate::TICK_RATE;

use super::super::footprint::{Footprint, Port, Role, Side, Which};
use super::super::power::{Power, NOT_WIRED};
use super::super::power_mix::Source;
use super::parts::maker;
use super::{Energy, Pick, ProcessSpec, ProcessTier, Processor, Status};

#[cfg(test)]
mod tests;

/// Maximum electrical output of a gas turbine, in kW.
pub const GAS_TURBINE_KW: u32 = 600;
/// Energy per methane barrel in kJ: 600 kW for 40 s.
pub const METHANE_KJ: u32 = 24_000;
/// Energy per LPG barrel in kJ: 600 kW for 60 s.
pub const LPG_KJ: u32 = 36_000;
pub const MAX_GAS_CHARGE: u32 = LPG_KJ * TICK_RATE;

const IN_BACK: Port = Port { side: Side::Back, role: Role::In, cell: Which::All };
const OUT_FRONT: Port = Port { side: Side::Front, role: Role::Out, cell: Which::All };
const SIDE_RIGHT: Port = Port { side: Side::Right, role: Role::Side, cell: Which::All };

/// Gas Well (2×2×3, 90 kW): drills straight down to `GAS_SHALE` and fills empty barrels with raw gas.
pub const GAS_WELL_SPEC: ProcessSpec = ProcessSpec {
    block: GAS_WELL,
    categories: &[],
    pick: Pick::Pump,
    buffers: [1, 0, 1],
    side: 0,
    tiers: &[ProcessTier { energy: Energy::Electric, speed: 1000, fuel: 0, power: 90 }],
    footprint: Footprint { size: [2, 2, 3], ports: &[IN_BACK, OUT_FRONT] },
    verb: "Drawing",
    products: "raw gas barrels",
    waiting: "Idle",
    map_colour: 0x38bdf8,
    compute: 0,
    parts: &[],
};

/// Wellhead Separator (2×3×3, 110 kW): drills down to `OIL_SAND`, separating crude oil (front) and associated raw gas
/// (right side) at a deterministic per-deposit gas-oil ratio.
pub const WELLHEAD_SEPARATOR_SPEC: ProcessSpec = ProcessSpec {
    block: WELLHEAD_SEPARATOR,
    categories: &[],
    pick: Pick::Pump,
    buffers: [1, 0, 1],
    side: 1,
    tiers: &[ProcessTier { energy: Energy::Electric, speed: 1000, fuel: 0, power: 110 }],
    footprint: Footprint { size: [2, 3, 3], ports: &[IN_BACK, OUT_FRONT, SIDE_RIGHT] },
    verb: "Separating",
    products: "crude oil barrels",
    waiting: "Idle",
    map_colour: 0x629677,
    compute: 0,
    parts: &[],
};

/// Gas Plant (3×3×4, 140 kW): sweetens and fractionates raw gas into methane (front), ethane, LPG and sulfur (side).
pub const GAS_PLANT_SPEC: ProcessSpec = ProcessSpec {
    block: GAS_PLANT,
    categories: &[Category::GasProcessing],
    pick: Pick::ByInput,
    buffers: [1, 0, 1],
    side: 3,
    tiers: &[ProcessTier { energy: Energy::Electric, speed: 1000, fuel: 0, power: 140 }],
    footprint: Footprint {
        size: [3, 3, 4],
        ports: &[IN_BACK, OUT_FRONT, SIDE_RIGHT, Port { side: Side::Left, role: Role::Water, cell: Which::Nth(1) }],
    },
    verb: "Sweetening",
    products: "methane",
    waiting: "Waiting for raw gas barrels",
    map_colour: 0x4ca6c4,
    compute: 0,
    parts: &maker([3.0, 3.0, 4.0]),
};

/// Gas Turbine (3×2×2, 600 kW): burns methane or LPG barrels for clean grid power and returns empty barrels.
pub const GAS_TURBINE_SPEC: ProcessSpec = ProcessSpec {
    block: GAS_TURBINE,
    categories: &[],
    pick: Pick::ByInput,
    buffers: [2, 0, 1],
    side: 0,
    tiers: &[ProcessTier { energy: Energy::Gas, speed: 1000, fuel: 0, power: 0 }],
    footprint: Footprint { size: [3, 2, 2], ports: &[IN_BACK, OUT_FRONT] },
    verb: "Generating",
    products: "empty barrels",
    waiting: "Waiting for methane or LPG barrels",
    map_colour: 0x38a3d1,
    compute: 0,
    parts: &[],
};

/// Steam Reformer (2×2×3, 100 kW): reacts methane with steam to produce hydrogen barrels at low electrical draw.
pub const STEAM_REFORMER_SPEC: ProcessSpec = ProcessSpec {
    block: STEAM_REFORMER,
    categories: &[Category::Reforming],
    pick: Pick::ByInput,
    buffers: [2, 0, 1],
    side: 0,
    tiers: &[ProcessTier { energy: Energy::Electric, speed: 1000, fuel: 0, power: 100 }],
    footprint: Footprint {
        size: [2, 2, 3],
        ports: &[IN_BACK, OUT_FRONT, Port { side: Side::Left, role: Role::Water, cell: Which::Nth(0) }],
    },
    verb: "Reforming",
    products: "hydrogen",
    waiting: "Waiting for methane and empty barrels",
    map_colour: 0x8f7466,
    compute: 0,
    parts: &maker([2.0, 2.0, 3.0]),
};

/// Energy (in kJ) of a fuel accepted by the gas turbine, or `None` for any other item.
pub fn gas_fuel_kj(item: ItemId) -> Option<u32> {
    match item {
        METHANE_BARREL => Some(METHANE_KJ),
        LPG_BARREL => Some(LPG_KJ),
        _ => None,
    }
}

impl Processor {
    /// The status line of a gas turbine (`None`: another processor).
    pub(super) fn gas_text(&self) -> Option<String> {
        if self.energy() != Energy::Gas {
            return None;
        }
        Some(match self.status {
            Status::Working => {
                format!("Giving {} of {GAS_TURBINE_KW} kW · {} kJ lit", self.store.given, self.store.charge / TICK_RATE)
            }
            Status::NoFuel => "Out of fuel: bring methane or LPG barrels".to_string(),
            Status::OutputFull => "Empty barrels have nowhere to go: put a belt leading away, or take them".to_string(),
            Status::NoPower => NOT_WIRED.to_string(),
            _ => "Standing by: the grid wants no more power".to_string(),
        })
    }
}

/// Picks the next fuel barrel to burn in a gas turbine (methane first, then LPG).
fn next_gas_fuel(p: &Processor) -> Option<(ItemId, u32)> {
    if p.input.count(METHANE_BARREL) > 0 {
        Some((METHANE_BARREL, METHANE_KJ * TICK_RATE))
    } else if p.input.count(LPG_BARREL) > 0 {
        Some((LPG_BARREL, LPG_KJ * TICK_RATE))
    } else {
        None
    }
}

/// One tick of every gas turbine on a grid: supplies up to `GAS_TURBINE_KW`, burning a methane or LPG barrel and
/// returning the empty barrel when more charge is needed. Runs before diesel generators in `Power::balance`.
pub(in crate::factory) fn run(
    power: &mut Power,
    processors: &mut [Processor],
    turbines: &[u32],
    manual_off: &[crate::math::IVec3],
) {
    for &i in turbines {
        let (i, p) = (i as usize, &mut processors[i as usize]);
        p.store.given = 0;
        if super::super::switch::is_listed(manual_off, p.pos) {
            p.status = Status::Off;
            continue;
        }
        let Some(pole) = power.process_pole[i] else {
            p.status = Status::NoPower;
            continue;
        };
        let grid = power.pole_grid[pole as usize] as usize;
        let want = (power.demand[grid] - power.supply[grid].min(power.demand[grid])).min(GAS_TURBINE_KW);
        let mut stuck = false;
        if want > p.store.charge {
            if let Some((fuel, charge)) = next_gas_fuel(p) {
                if p.out.space_for(EMPTY_BARREL) > 0 {
                    p.input.remove(fuel, 1);
                    p.out.add(EMPTY_BARREL, 1);
                    p.used.push(Stack { item: fuel, count: 1 });
                    p.made.push(Stack { item: EMPTY_BARREL, count: 1 });
                    p.store.charge += charge;
                } else {
                    stuck = true;
                }
            }
        }
        let given = want.min(p.store.charge);
        p.store.charge -= given;
        p.store.given = given;
        let fuelled = p.store.charge > 0 || next_gas_fuel(p).is_some();
        power.give(Source::Gas, grid, given, if fuelled { GAS_TURBINE_KW } else { 0 });
        p.status = match () {
            _ if given > 0 => Status::Working,
            _ if stuck => Status::OutputFull,
            _ if fuelled => Status::NoInput,
            _ => Status::NoFuel,
        };
    }
}
