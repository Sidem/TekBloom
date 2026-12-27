//! The hands at a grown tree (presentation; the core decides what a swing does: `sim/felling.rs`). Held at a tree's
//! trunk near the ground they swing every `SWING_SECONDS`, sending `Action::ChopTree` with where the swing lands and
//! the side the player stands on (the tree falls the other way). The trunk under the crosshair is worked out once
//! per target block (`chop_trunk`), from the loaded blocks; the HUD shows how far the felling has got
//! (`chop_progress`) and where its mark is (`chop_mark`): a target on the bark, there from the first look at a tree in
//! reach (the first swing counts wherever it lands, so until then it faces the player). `ChopHits` keeps how often
//! and when the local player struck it, for the burst and the "aim here" prompt.

use super::aim;
use crate::action::Action;
use crate::block::{self, AIR};
use crate::food::fruit::fruit_tree;
use crate::math::{IVec3, Vec3};
use crate::raycast::RayHit;
use crate::sim::{mark_of, trunk, work_needed, Trunk, LOW, SWING_SECONDS};
use crate::Game;

/// The local player's strikes on marks (never saved).
#[derive(Default)]
pub(crate) struct ChopHits {
    count: u32,
    /// The tick of the latest.
    at: u64,
}

/// A mark on the bark: where, and the way it faces (x, z).
pub(crate) struct ChopMark {
    pub at: Vec3,
    pub out: [f32; 2],
}

/// The prompt over the mark stays until the player has struck it this often.
const LEARNED: u32 = 3;
/// How long a strike shows, in ticks.
const BURST_TICKS: u64 = 24;
/// How high above the ground the mark of a tree not yet swung at sits.
const FIRST_UP: f64 = 1.1;

impl Game {
    /// The trunk of the grown tree the crosshair is on, worked out again when the targeted block changes.
    pub(crate) fn chop_trunk(&mut self) -> Option<&Trunk> {
        let hit = self.target.filter(|h| block::is_tree_wood(h.id))?;
        if self.chop.as_ref().is_none_or(|(at, _)| *at != hit.block) {
            let world = &self.sim.world;
            let found = trunk(|p| world.get_block(p).unwrap_or(AIR), hit.block)?;
            self.chop = Some((hit.block, found));
        }
        self.chop.as_ref().map(|(_, t)| t)
    }

    /// Swings at the tree `hit` while the button is held. A swing up the trunk, out of reach of the cut, does
    /// nothing but sound.
    pub(super) fn update_chopping(&mut self, hit: RayHit, dt: f32) {
        let Some(t) = self.chop_trunk().cloned() else { return };
        self.mine_progress += dt / SWING_SECONDS;
        if self.mine_progress < 1.0 {
            return;
        }
        self.mine_progress = 0.0;
        if hit.block.y >= t.low + LOW {
            self.play(crate::sound::DIG, block::sound::WOOD, hit.block.as_vec3() + Vec3::new(0.5, 0.5, 0.5), 0.3);
            return;
        }
        let (eye, dir) = (self.body().eye(), self.body().look_dir());
        let at = aim::surface(self.third_person.aim_eye(eye, dir), dir, hit, None);
        let feet = self.body().pos;
        let angle = ((feet.z as f32 - t.centre[1]).atan2(feet.x as f32 - t.centre[0])) / std::f32::consts::TAU;
        let from = ((angle * 16.0).round() as i32).rem_euclid(16) as u8;
        self.act(Action::ChopTree { pos: hit.block, at, from });
    }

    /// How far the felling of the tree under the crosshair has got, 0..1 (`None`: no grown tree there).
    pub(crate) fn chop_progress(&mut self) -> Option<f32> {
        let t = self.chop_trunk()?.clone();
        let log = self.target.map_or(AIR, |h| h.id);
        Some((self.sim.felling.work(t.foot) as f32 / work_needed(&t, log).max(1) as f32).min(1.0))
    }

    /// The mark on the tree under the crosshair; none while a fruit tree has fruit to shake down first.
    pub(crate) fn chop_mark(&mut self) -> Option<ChopMark> {
        let t = self.chop_trunk()?.clone();
        let seed = self.sim.world.generator().seed();
        let centre = Vec3::new(t.centre[0] as f64, 0.0, t.centre[1] as f64);
        if let Some(k) = self.sim.felling.marks(t.foot) {
            let at = mark_of(seed, &t, k);
            return Some(ChopMark { at, out: outward(at, centre) });
        }
        if let Some(tree) = fruit_tree(self.target.map_or(AIR, |h| h.id)) {
            let early = crate::opening::hut_tree(self.sim.opening) == Some(t.foot);
            if self.sim.fruit.crop(tree, t.foot, self.sim.cal(), seed, early).hanging > 0 {
                return None;
            }
        }
        let out = outward(self.body().pos, centre);
        let r = t.radius as f64;
        let at = Vec3::new(centre.x + out[0] as f64 * r, t.low as f64 + FIRST_UP, centre.z + out[1] as f64 * r);
        Some(ChopMark { at, out })
    }

    /// The local player struck a mark.
    pub(crate) fn note_chop_hit(&mut self) {
        self.chop_hits.count += 1;
        self.chop_hits.at = self.sim.tick;
    }

    /// How fresh the latest strike is, 1 to 0.
    pub(crate) fn chop_burst(&self) -> f32 {
        let since = self.sim.tick.saturating_sub(self.chop_hits.at);
        if self.chop_hits.count == 0 || since >= BURST_TICKS {
            0.0
        } else {
            1.0 - since as f32 / BURST_TICKS as f32
        }
    }

    /// Whether the player still has to learn what the mark is for.
    pub(crate) fn chop_unlearned(&self) -> bool {
        self.chop_hits.count < LEARNED
    }

    /// Whether the crosshair is on a grown tree too high up its trunk for a swing to count.
    pub(crate) fn chop_too_high(&mut self) -> bool {
        let block = self.target.map_or(IVec3::ZERO, |h| h.block);
        self.chop_trunk().is_some_and(|t| block.y >= t.low + LOW)
    }
}

/// The way from the trunk's middle to `p`, level, of length 1.
fn outward(p: Vec3, centre: Vec3) -> [f32; 2] {
    let (x, z) = ((p.x - centre.x) as f32, (p.z - centre.z) as f32);
    let len = (x * x + z * z).sqrt().max(1e-3);
    [x / len, z / len]
}
