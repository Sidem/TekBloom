//! What a dragged belt line lacks (part of `belt_line.rs`): lifts and underpasses the pack doesn't hold are made by hand
//! as part of the line, and what can't be made is named. [`Game::plan_crafts`] decides that every frame of a drag, from
//! the pack without the belts the line itself lays; a cell to be made is `LineCell::craft` (amber), one that can't be is
//! `short` (red), and [`Lack`] says what and why for the card. On release the crafts wait in [`Waiting`] until the
//! belts are placed (so they never eat those), and [`Game::place_crafted`] places each piece once it is in the pack.
//!
//! Invariants: local hands only, so the core sees plain `Craft` and placement actions and a save holds the crafts but not
//! the waiting pieces (they end in the pack). A piece is given up after `MAX_TRIES` refusals, or when nothing makes it
//! any more (the player cancelled the craft).
//!
//! To let a line make another kind of piece: `Piece` and `LineCell::item`, then `is_made` here.

use crate::action::Action;
use crate::block::{self, LIFT, UNDERPASS_IN};
use crate::crafting::{self, parts::parts_for, MAX_ORDERS};
use crate::factory::{self, tiers};
use crate::item::{self, ItemId};
use crate::recipes::RECIPES;
use crate::research::{Unlock, TECHS};
use crate::Game;

use super::build::{take_simulated_slot, Build};
use super::{pass, LineCell, Piece, BUILD_PER_TICK};

/// As many lifts as a line can take (`path.rs` caps a column).
const ANY_LIFTS: usize = usize::MAX / 2;
/// Ticks before a piece that was sent but doesn't stand yet is sent again, and how often it is sent.
const RESEND_TICKS: u32 = 30;
const MAX_TRIES: u8 = 3;
/// Ticks a piece waits with nothing making it before it is given up (a co-op craft takes a moment to come back).
const IDLE_TICKS: u32 = 120;

/// What the dragged line needs beyond what the pack holds.
#[derive(Default)]
pub(super) struct Lack {
    /// Pieces made for it (item, how many), and the hand crafts that make them (recipe, times).
    pub made: Vec<(ItemId, u32)>,
    pub orders: Vec<(u16, u32)>,
    /// Pieces it does without, and what making those would still take.
    pub missing: Vec<(ItemId, u32)>,
    pub needs: Vec<(ItemId, u32)>,
}

/// Pieces of built lines that are being made.
#[derive(Default)]
pub(super) struct Waiting {
    pub pieces: Vec<Piecework>,
    /// Crafts to queue once the line's belts are placed.
    pub orders: Vec<(u16, u32)>,
    pause: u32,
    idle: u32,
}

pub(super) struct Piecework {
    pub cell: LineCell,
    pub build: Build,
    pub tries: u8,
}

fn is_made(c: &LineCell) -> bool {
    matches!(c.piece, Piece::Lift | Piece::Entry(_))
}

fn tally(list: &mut Vec<(ItemId, u32)>, item: ItemId, n: u32) {
    match list.iter_mut().find(|e| e.0 == item) {
        Some(e) => e.1 += n,
        None if n > 0 => list.push((item, n)),
        None => {}
    }
}

/// "3 × Belt Lift, 1 × Belt Underpass".
fn names(list: &[(ItemId, u32)]) -> String {
    list.iter().map(|&(i, n)| format!("{n} × {}", item::name(i))).collect::<Vec<_>>().join(", ")
}

impl Game {
    /// How many lifts a line of the held belt may plan with: as many as it takes once the pack holds one or research
    /// lets hands make them, else none (the line then stops at a cliff, or stays level over a drop).
    pub(super) fn lifts_allowed(&self, held: ItemId) -> usize {
        let tier = tiers::placed_by(held).map_or(0, |(_, t)| t);
        let family = tiers::family(LIFT).map_or(&[][..], |f| f.items);
        let carried = family.iter().skip(tier as usize).any(|&it| self.inventory().count(it) > 0);
        let makeable = || tiers::item_of(LIFT, tier).is_some_and(|it| self.can_make(it));
        if carried || (!self.ghost_mode && makeable()) {
            ANY_LIFTS
        } else {
            0
        }
    }

    fn can_make(&self, item: ItemId) -> bool {
        self.sim.factory.research.has(Unlock::Recipe(item)) && RECIPES.iter().any(|r| r.output == item)
    }

    /// Notes how many lifts the line would have used, when it was planned without any (`plan`: the same line with a
    /// given number of lifts).
    pub(super) fn lifts_wanted(cells: &[LineCell], lifts: usize, plan: impl Fn(usize) -> Vec<LineCell>) -> u32 {
        let count = |cells: &[LineCell]| cells.iter().filter(|c| c.piece == Piece::Lift).count() as u32;
        if lifts > 0 || count(cells) > 0 {
            0
        } else {
            count(&plan(ANY_LIFTS))
        }
    }

    /// Decides which of the `short` pieces of the dragged line are made by hand for it, and what the rest lacks.
    pub(super) fn plan_crafts(&mut self) {
        let held = self.inventory().selected_stack().item;
        let mut cells = std::mem::take(&mut self.line.cells);
        let mut lack = Lack::default();
        // Nothing is built past the last belt the pack pays for, so nothing is made for it either.
        let budget = self.line_budget();
        let paid = pass::affordable(&cells, budget);
        let end = cells.iter().zip(&paid).position(|(c, p)| c.piece == Piece::Belt && !p).unwrap_or(cells.len());
        for c in cells[..end].iter().filter(|c| c.short && is_made(c)) {
            tally(&mut lack.missing, c.item(held), 1);
        }
        if !lack.missing.is_empty() && !self.ghost_mode {
            let research = &self.sim.factory.research;
            let half = self.sim.settlements.gear_works();
            let queued = self.sim.player(self.local).map_or(0, |p| p.crafts.orders.len());
            let mut inv = self.inventory().clone();
            let belts = cells.iter().filter(|c| c.piece == Piece::Belt).count().min(budget);
            inv.remove(held, belts as u32);
            for (item, n) in &mut lack.missing {
                let Some(r) = RECIPES.iter().position(|r| r.output == *item) else { continue };
                if queued + lack.orders.len() >= MAX_ORDERS {
                    break;
                }
                let (recipe, each) = (r as u16, RECIPES[r].count);
                let times = crafting::max_times(&inv, research, half, recipe).min(n.div_ceil(each));
                let Some(plan) = crafting::plan(&inv, research, half, recipe, times) else { continue };
                for (leaf, k) in plan.leaves {
                    inv.remove(leaf, k);
                }
                let made = (times * each).min(*n);
                *n -= made;
                lack.orders.push((recipe, times));
                lack.made.push((*item, made));
            }
            lack.missing.retain(|m| m.1 > 0);
            let open: Vec<_> = lack.missing.iter().copied().filter(|m| self.can_make(m.0)).collect();
            lack.needs = parts_for(&inv, research, half, &open, &|_| 0).short;

            let mut left = lack.made.clone();
            for i in 0..end {
                let it = cells[i].item(held);
                let Some(m) = left.iter_mut().find(|m| m.0 == it && m.1 > 0) else { continue };
                if !(cells[i].short && is_made(&cells[i])) {
                    continue;
                }
                m.1 -= 1;
                let ends =
                    if matches!(cells[i].piece, Piece::Entry(_)) { i..(i + 2).min(cells.len()) } else { i..i + 1 };
                for c in &mut cells[ends] {
                    (c.short, c.craft) = (false, true);
                }
            }
        }
        if self.line.lifts_wanted > 0 {
            let tier = tiers::placed_by(held).map_or(0, |(_, t)| t);
            tally(&mut lack.missing, tiers::item_of(LIFT, tier).unwrap_or(LIFT.into()), self.line.lifts_wanted);
        }
        (self.line.cells, self.line.lack) = (cells, lack);
    }

    /// What stops hands from making `item`, when that isn't a lack of materials.
    fn cannot_make(&self, item: ItemId) -> Option<String> {
        let research = &self.sim.factory.research;
        let unlock = Unlock::Recipe(item);
        if self.ghost_mode {
            Some("carry one to plan them".into())
        } else if let Some(t) = research.locked_by(unlock) {
            Some(format!("research {} first", TECHS[t as usize].name))
        } else if !research.has(unlock) {
            Some("not unlocked yet".into())
        } else {
            self.line.lack.needs.is_empty().then(|| "craft queue is full".into())
        }
    }

    /// The card's rows about what the line makes and lacks ("" when the pack holds it all).
    pub(super) fn lack_rows(&self) -> String {
        let lack = &self.line.lack;
        let mut s = String::new();
        if !lack.made.is_empty() {
            s += &format!("\n{}", factory::hud_status("warn", &format!("Crafts {}", names(&lack.made))));
        }
        for &m in &lack.missing {
            let why = self.cannot_make(m.0).map_or(String::new(), |w| format!(": {w}"));
            s += &format!("\n{}", factory::hud_status("err", &format!("{} missing{why}", names(&[m]))));
        }
        if let Some(row) = factory::hud_items("Needs", &lack.needs) {
            s += &format!("\n{row}");
        }
        s
    }

    /// The same in one line, for when the card is gone because the line was let go.
    fn lack_notice(&self) -> String {
        let lack = &self.line.lack;
        let mut parts = Vec::new();
        if !lack.made.is_empty() {
            parts.push(format!("Crafting {} for the belt line", names(&lack.made)));
        }
        for &m in &lack.missing {
            let why = self.cannot_make(m.0).unwrap_or_else(|| format!("needs {}", names(&lack.needs)));
            parts.push(format!("Belt line without {}: {why}", names(&[m])));
        }
        parts.join(" · ")
    }

    /// The line was let go: says what it makes and lacks, and has its crafts follow its belts.
    pub(super) fn settle_lack(&mut self) {
        self.line.notice = self.lack_notice();
        let lack = std::mem::take(&mut self.line.lack);
        self.line.waiting.orders.extend(lack.orders);
    }

    /// Queues the crafts of built lines and places what they made, a few pieces per tick (called every tick, whatever
    /// is in hand).
    pub(crate) fn place_crafted(&mut self) {
        if !self.line.building.is_empty()
            || (self.line.waiting.pieces.is_empty() && self.line.waiting.orders.is_empty())
        {
            return;
        }
        let mut wait = std::mem::take(&mut self.line.waiting);
        for (recipe, times) in wait.orders.drain(..) {
            self.act(Action::Craft { recipe, times });
            wait.idle = 0;
        }
        // What stands is done, and so is a cell something else took.
        wait.pieces.retain(|w| self.sim.world.get_block(w.build.pos).is_none_or(block::replaceable));
        if wait.pause > 0 {
            wait.pause -= 1;
        } else {
            wait.pieces.retain(|w| w.tries < MAX_TRIES);
            self.send_crafted(&mut wait);
            if wait.idle > IDLE_TICKS {
                wait.pieces.clear();
            }
        }
        self.line.waiting = wait;
    }

    fn send_crafted(&mut self, wait: &mut Waiting) {
        let mut inv = self.inventory().clone();
        let makes = |item: ItemId| {
            self.sim.player(self.local).is_some_and(|p| p.crafts.orders.iter().any(|o| o.output() == item))
        };
        let coming = wait.pieces.iter().any(|w| inv.count(w.build.item) > 0 || makes(w.build.item));
        wait.idle = if coming { 0 } else { wait.idle + 1 };
        let mut sent = 0;
        for w in &mut wait.pieces {
            let Build { pos, dir, item, pass, .. } = w.build;
            let placed = if pass.is_some() { UNDERPASS_IN } else { LIFT };
            let in_the_way =
                self.body_blocks(placed, pos) || pass.is_some_and(|(exit, _)| self.body_blocks(placed, exit));
            if sent == BUILD_PER_TICK || in_the_way {
                continue;
            }
            let Some(slot) = take_simulated_slot(&mut inv, item) else { continue };
            self.act(match pass {
                Some((exit, exit_facing)) => {
                    Action::PlacePass(factory::PassPlan { entry: pos, exit, slot, facing: dir, exit_facing })
                }
                None => Action::PlaceBlock { pos, slot, facing: dir, against: pos - super::UP },
            });
            w.tries += 1;
            sent += 1;
        }
        if sent > 0 {
            wait.pause = RESEND_TICKS;
        }
    }
}

#[cfg(test)]
mod tests;
