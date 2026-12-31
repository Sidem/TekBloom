//! Read-only factory queries for the words and marks of the first electric grid (`quests/grid_guide.rs`): which smelter,
//! generator, pole or miner the player should walk to next, and how much ore is being melted already.
//!
//! Invariants: never mutates `Factory`, never depends on hash-map order (machines in the order they were placed; the
//! nearest one where `near` is given). To extend: one small question per method.

use crate::block::SMELTER;
use crate::item::ItemId;
use crate::math::IVec3;

use super::Factory;

fn dist2(a: IVec3, b: IVec3) -> i32 {
    let d = a - b;
    d.x * d.x + d.y * d.y + d.z * d.z
}

impl Factory {
    /// How many of `ore` lie in smelters, waiting to be melted.
    pub fn in_smelters(&self, ore: ItemId) -> u32 {
        self.processors.iter().filter(|p| p.spec.block == SMELTER).map(|p| p.input.count(ore)).sum()
    }

    /// The smelter nearest to `near`.
    pub fn smelter_near(&self, near: IVec3) -> Option<IVec3> {
        self.processors.iter().filter(|p| p.spec.block == SMELTER).map(|p| p.pos).min_by_key(|&p| dist2(p, near))
    }

    /// A coal generator with nothing to burn.
    pub fn cold_generator(&self) -> Option<IVec3> {
        self.generators.iter().find(|g| g.fuel.total() == 0 && g.energy == 0).map(|g| g.pos)
    }

    /// A coal generator no pole is wired to.
    pub fn unwired_generator(&self) -> Option<IVec3> {
        let wired = |i: usize| self.power.gen_pole.get(i).copied().flatten().is_some();
        self.generators.iter().enumerate().find(|(i, _)| !wired(*i)).map(|(_, g)| g.pos)
    }

    /// An electric miner no pole is wired to.
    pub fn unwired_miner(&self) -> Option<IVec3> {
        let wired = |i: usize| self.power.miner_pole.get(i).copied().flatten().is_some();
        self.miners.iter().enumerate().find(|(i, m)| !m.is_coal() && !wired(*i)).map(|(_, m)| m.pos)
    }

    /// The power pole nearest to `near`.
    pub fn pole_near(&self, near: IVec3) -> Option<IVec3> {
        self.poles.iter().map(|p| p.pos).min_by_key(|&p| dist2(p, near))
    }
}
