//! What pumps, outlets and pipes can carry: the pump tiers, an outlet's rate and the one limit every water pipe
//! network has (`PIPE_LIMIT`). `pumping.rs` moves the water by these numbers; `process/water.rs` shows them.
//!
//! To add a pump tier: a row in `PUMP_TIERS` (and its item, `tiers.rs`).

/// What a pump tier does, Mk1 first.
pub struct PumpTier {
    /// Source blocks lifted a second at full power and 0 lift (a divisor of 60, so the ticks are whole).
    pub rate: u32,
    /// Units of water it holds for its outlets.
    pub hold: u32,
    /// Base kW at 0 lift (flat or downhill).
    pub power: u32,
    /// Extra kW per block of vertical lift (`peak_y - pump.y`); `7 * rate` ensures `P_pump > P_hydro` at every height.
    pub lift_power: u32,
    /// Maximum vertical lift (in blocks) above the pump before pressure hits zero.
    pub max_head: u32,
}

pub const PUMP_TIERS: [PumpTier; 3] = [
    PumpTier { rate: 2, hold: 2, power: 5, lift_power: 14, max_head: 12 },
    PumpTier { rate: 4, hold: 4, power: 10, lift_power: 28, max_head: 24 },
    PumpTier { rate: 6, hold: 6, power: 20, lift_power: 42, max_head: 40 },
];
/// Source blocks an outlet can pour a second at 100% pressure.
pub const OUTLET_RATE: u32 = 4;
/// Water a pipe network carries a second at most, in thousandths of a unit: what two Mk3 pumps lift. The pumps on a
/// network that could lift more share it, so a bigger works needs a second network.
pub const PIPE_LIMIT: u32 = 12_000;

/// Hydraulic pressure (0..=1000‰) a pump at `pump_y` delivers over a pipe network peaking at `peak_y`:
/// 1000 at 0 lift, linearly down to 250 at `tier.max_head`, and 0 when `lift > tier.max_head`.
pub fn pump_pressure(pump_y: i32, peak_y: i32, tier: &PumpTier) -> u16 {
    let lift = (peak_y - pump_y).max(0) as u32;
    if lift > tier.max_head {
        0
    } else {
        (1000 - (lift * 750) / tier.max_head) as u16
    }
}

impl PumpTier {
    /// Thousandths of a unit a second it lifts with `speed` (power share, ‰) at `pressure` (‰).
    pub fn lifts(&self, speed: u32, pressure: u16) -> u32 {
        self.rate * speed * u32::from(pressure) / 1000
    }
}
