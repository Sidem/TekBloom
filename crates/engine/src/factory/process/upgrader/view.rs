//! The upgrader at work (`Look::Upgrader`, `tools/sculta/families/upgrader.mjs`): a batch is shown as the steps it really
//! takes. The jaws close on the Mk1 item, the revolver swings the head in the colour of the next step's kit over it, the
//! head presses, and the piece on the table is the next Mk; so a Mk4 pole passes three heads and grows three times.
//! The two arms reach in to the jaws while they are screwed tight and at every press. Idle, the last head stays in front.
//! Near the camera all of it is drawn, further off only the revolver, its heads and the lamp. Presentation only: all of
//! it follows the batch's progress, nothing is kept. The constants match the recipe's measures.

use std::f64::consts::{FRAC_PI_2, FRAC_PI_4, PI};

use crate::block::UPGRADER;
use crate::factory::sculta::variant;
use crate::factory::tiers;
use crate::factory::upgrades::KITS;
use crate::item::ItemId;
use crate::math::Vec3;
use crate::recipes::MachineRecipe;

use super::super::display::{draw_item, NEAR};
use super::super::hybrid::tint;
use super::super::model::batch_share;
use super::super::pose::{about_y, axes, point, smooth};
use super::super::Processor;

/// The table the piece stands on, and the slot it fits.
const TABLE: f64 = -0.20;
const PIECE: [f32; 2] = [0.42, 0.30];
/// The revolver's middle, how far out its heads are, how high a head's nozzle waits and how deep it presses.
const TURRET: [f64; 3] = [0.0, 0.56, -0.32];
const REACH: f64 = 0.32;
const TIP: f64 = 0.18;
const STROKE: f64 = 0.08;
const HEADS: usize = 4;
/// The jaws: the slides' top, and how far from the middle they grip and wait.
const SLIDE: f64 = -0.195;
const GRIP: f64 = 0.20;
const OPEN: f64 = 0.12;
/// The right arm's pivot and its headings from the front, at rest (back) and at the jaws; the left one mirrors it.
const ARM: [f64; 3] = [0.66, -0.20, 0.50];
const ARM_REST: f64 = PI;
const ARM_IN: f64 = 4.06;
const LAMP: [f64; 3] = [0.0, 0.853, 0.02];

/// Where a batch stands: the step it is in, how far (0 to 1), and how many steps there are.
#[derive(Clone, Copy)]
struct Stage {
    step: usize,
    share: f64,
    steps: usize,
}

impl Stage {
    fn at(share: f64, steps: usize) -> Stage {
        let along = share.clamp(0.0, 1.0) * steps as f64;
        let step = (along as usize).min(steps - 1);
        Stage { step, share: along - step as f64, steps }
    }

    /// How far the revolver has swung from the last step's head to this one's.
    fn swing(self) -> f64 {
        smooth(self.share / 0.28)
    }

    /// How far down the head is.
    fn press(self) -> f64 {
        smooth((self.share - 0.32) / 0.16) - smooth((self.share - 0.74) / 0.16)
    }

    /// How tight the jaws are: closed from the first step's start to the last one's end.
    fn grip(self) -> f64 {
        let closing = if self.step == 0 { smooth(self.share / 0.14) } else { 1.0 };
        let opening = if self.step + 1 == self.steps { smooth((self.share - 0.90) / 0.10) } else { 0.0 };
        closing - opening
    }

    /// The Mk (from 0) of the piece on the table: a step up once the head has pressed.
    fn tier(self) -> usize {
        self.step + usize::from(self.share >= 0.6)
    }
}

/// The kit colour (1 to 4) of each step of `r`.
fn colours(r: &MachineRecipe) -> impl Iterator<Item = usize> + '_ {
    r.inputs.iter().skip(1).filter_map(|(kit, _)| KITS.iter().position(|k| k == kit))
}

/// The revolver's turn (radians) that brings the head of kit colour `colour` to the front.
fn facing(colour: usize) -> f64 {
    -((colour.max(1) - 1) as f64) * FRAC_PI_2
}

/// From turn `a` to `b` the short way round, `share` of it.
fn between(a: f64, b: f64, share: f64) -> f64 {
    let way = (b - a + PI).rem_euclid(2.0 * PI) - PI;
    a + way * share
}

/// The item at `tier` of the family that `r` upgrades: its first input is the Mk1, its product the last.
fn piece(r: &MachineRecipe, tier: usize) -> Option<ItemId> {
    let first = r.inputs.first()?.0;
    if tier + 1 >= r.inputs.len() {
        return Some(r.main().0);
    }
    let (block, _) = tiers::placed_by(first)?;
    tiers::item_of(block, tier as u8)
}

pub(in crate::factory::process) fn draw_upgrader(p: &Processor, out: &mut Vec<f32>, centre: Vec3, yaw: f32, time: f64) {
    let frame = axes(p.dir);
    let lit = tint(p, true);
    let mesh = |name| variant(UPGRADER, name, 0);
    let recipe = p.batch_recipe().or_else(|| p.chosen());
    let count = recipe.map_or(0, |r| colours(r).count());
    let stage = batch_share(p, time).filter(|_| count > 0).map(|share| Stage::at(share, count));
    let colour = |step: usize| recipe.and_then(|r| colours(r).nth(step)).unwrap_or(1);
    let last = facing(colour(count.saturating_sub(1)));

    // The revolver comes from the step before; the first step's from the last batch's last.
    let turn = stage.map_or(last, |s| {
        let from = if s.step == 0 { last } else { facing(colour(s.step - 1)) };
        between(from, facing(colour(s.step)), s.swing())
    });
    let hub = centre + point(frame, TURRET);
    if let Some(m) = mesh("turret") {
        m.push(out, hub, about_y(frame, turn), lit);
    }
    if let Some(m) = mesh("head") {
        let front = colour(stage.map_or(count.saturating_sub(1), |s| s.step));
        for k in 0..HEADS {
            let turned = about_y(frame, turn + k as f64 * FRAC_PI_2);
            let press = stage.filter(|_| k + 1 == front).map_or(0.0, |s| s.press());
            let at = hub + turned[2] * REACH + frame[1] * (TIP - TURRET[1] - STROKE * press);
            // A head wears its own kit's colour whatever the machine's is.
            m.push(out, at, turned, k as u16 + 1);
        }
    }
    if let Some(m) = mesh("lamp") {
        m.push(out, centre + point(frame, LAMP), frame, lit);
    }
    if centre.length() > NEAR {
        return;
    }

    let grip = stage.map_or(0.0, Stage::grip);
    if let Some(m) = mesh("jaw") {
        for k in 0..4 {
            let turned = about_y(frame, FRAC_PI_4 + f64::from(k) * FRAC_PI_2);
            m.push(out, centre + frame[1] * SLIDE + turned[2] * (GRIP + OPEN * (1.0 - grip)), turned, lit);
        }
    }
    if let Some(m) = mesh("arm") {
        for side in [1.0, -1.0] {
            // One arm a little after the other.
            let lag = if side < 0.0 { 0.05 } else { 0.0 };
            let reach = stage.map_or(0.0, |s| {
                let screwing = if s.step == 0 { pulse(s.share - lag, 0.02, 0.22) } else { 0.0 };
                screwing.max(pulse(s.share - lag, 0.36, 0.76))
            });
            let heading = side * (ARM_REST + (ARM_IN - ARM_REST) * reach);
            let at = centre + point(frame, [side * ARM[0], ARM[1], ARM[2]]);
            m.push(out, at, about_y(frame, heading), lit);
        }
    }
    if let Some((r, s)) = recipe.zip(stage) {
        if let Some(item) = piece(r, s.tier()) {
            draw_item(out, item, centre + frame[1] * TABLE, yaw, PIECE, false);
        }
    }
}

/// 1 between `from` and `to`, easing in after the one and out before the other.
fn pulse(t: f64, from: f64, to: f64) -> f64 {
    smooth((t - from) / 0.10) - smooth((t - to + 0.10) / 0.10)
}

#[cfg(test)]
mod tests;
