//! The water budget of a pipe network, as readouts show it: what its machines draw a second against what its pumps
//! can lift, capped by the pipe (`PIPE_LIMIT`). Nothing here is saved or changes the world: `pumping.rs` applies the
//! limit, and `steam::draw_water` shares a short network out.
//!
//! To add a water user: its draw in `Processor::water_draw` (a recipe machine's is read from `recipes::water_use`).

use crate::recipes::{water_use, MACHINE_RECIPES};
use crate::TICK_RATE;

use super::super::describe::{hud_bar, hud_status};
use super::super::pipes::{Flow, Part};
use super::super::pump_tiers::PIPE_LIMIT;
use super::super::Factory;
use super::sprinkler::IRRIGATE_TICKS;
use super::steam::{TURBINE_KW, UNIT_ENERGY};
use super::tower::LOOP_LOSS;
use super::{Energy, Pick, Processor, Status};

/// A unit of coolant lasts a reactor or a datacenter this long at full load.
const COOLANT_SECONDS: u32 = 10;

/// "3.5" for 3,500 thousandths.
fn tenths(milli: u32) -> String {
    let t = (milli + 50) / 100;
    format!("{}.{}", t / 10, t % 10)
}

impl Processor {
    /// Water it draws from its pipes while it works, in thousandths of a unit a second (`me` is its index).
    pub(in crate::factory) fn water_draw(&self, me: usize, f: &Factory) -> u32 {
        if self.status == Status::Off {
            return 0;
        }
        let busy = matches!(self.status, Status::Working | Status::NoWater);
        match self.energy() {
            // Its turbines at full load; a turbine on several boilers draws on each alike.
            Energy::Boiler => (f.processors.iter())
                .filter(|t| t.energy() == Energy::Turbine && t.steam.boilers.contains(&(me as u32)))
                .map(|t| TURBINE_KW * 1000 * TICK_RATE / UNIT_ENERGY / t.steam.boilers.len() as u32)
                .sum(),
            // A datacenter on a cooling tower draws through the tower, not the pipe.
            Energy::Reactor | Energy::Compute if busy && !self.steam.looped => 1000 / COOLANT_SECONDS,
            Energy::Cooling => {
                let served = f.processors.iter().filter(|p| p.steam.tower == Some(me as u32) && p.steam.looped);
                served.count() as u32 * 1000 / COOLANT_SECONDS / LOOP_LOSS
            }
            _ if self.spec.pick == Pick::Irrigate => 1000 * TICK_RATE / IRRIGATE_TICKS,
            _ if busy => {
                let unlocked = f.research.machine_recipes_unlocked();
                let Some(i) = self.batch.or_else(|| self.next(&unlocked).ok()) else { return 0 };
                let speed = f64::from(self.stats().speed) * f64::from(self.boost.max(1)) / 1000.0;
                (f64::from(water_use(i)) * speed / MACHINE_RECIPES[i as usize].seconds) as u32
            }
            _ => 0,
        }
    }
}

impl Factory {
    /// What the water users on network `net` draw, and what its pumps could lift before the pipe's limit, both in
    /// thousandths of a unit a second. A machine piped to several networks counts in equal parts on each.
    pub(in crate::factory) fn water_budget(&self, net: u32) -> (u32, u32) {
        let draw = (self.kinds.water.iter())
            .map(|&i| (i as usize, &self.processors[i as usize]))
            .filter(|(_, p)| p.steam.nets.contains(&net))
            .map(|(i, p)| p.water_draw(i, self) / p.steam.nets.len() as u32)
            .sum();
        let lift = (self.pipework.iter().enumerate())
            .filter(|(_, p)| p.net == net && p.part == Part::Pump && p.flow != Flow::NoWater)
            .map(|(i, p)| {
                let pole = self.power.pipe_pole.get(i).copied().flatten();
                p.pump_stats().lifts(self.power.speed(pole), p.pressure)
            })
            .sum();
        (draw, lift)
    }

    /// The meter every water user and pipe piece shows: what is drawn of what arrives.
    pub(in crate::factory) fn water_bar(&self, net: u32) -> String {
        let (draw, lift) = self.water_budget(net);
        let supply = lift.min(PIPE_LIMIT);
        if supply == 0 {
            return hud_status("err", "No pump is lifting water");
        }
        let right = format!("{} / {} a second", tenths(draw), tenths(supply));
        if draw > supply {
            let right = format!("{right} · {}%", u64::from(supply) * 100 / u64::from(draw));
            hud_bar("Water", supply.into(), draw.into(), &right, "err")
        } else {
            let tone = if draw * 10 >= supply * 9 { "warn" } else { "ok" };
            hud_bar("Water", draw.into(), supply.into(), &right, tone)
        }
    }

    /// The meter of a pipe piece: how much of the pipe's limit the pumps fill.
    pub(in crate::factory) fn pipe_bar(&self, net: u32) -> String {
        let (_, lift) = self.water_budget(net);
        let right = format!("{} / {} a second", tenths(lift.min(PIPE_LIMIT)), tenths(PIPE_LIMIT));
        let tone = if lift > PIPE_LIMIT { "warn" } else { "cyan" };
        let bar = hud_bar("Pipe", lift.min(PIPE_LIMIT).into(), PIPE_LIMIT.into(), &right, tone);
        if lift > PIPE_LIMIT {
            format!("{bar}\n{}", hud_status("warn", "Pipe full: split the network to carry more"))
        } else {
            bar
        }
    }
}

#[cfg(test)]
mod tests;
