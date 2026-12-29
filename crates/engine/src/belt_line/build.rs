//! Building a belt line that was let go (part of `belt_line.rs`): its cells become placements, each naming the inventory
//! slot that pays for it, sent a few per tick. Slots are picked on a simulated copy of the inventory, so a placement
//! never names a slot that an earlier one of the same tick empties. Pieces still to be made wait in `craft.rs`.
//!
//! To change how fast a line is built: `BUILD_PER_TICK`.

use crate::action::Action;
use crate::factory::{self, upgrades};
use crate::item::ItemId;
use crate::math::IVec3;
use crate::Game;

use super::craft::Piecework;
use super::{pass, LineCell, Piece, BUILD_PER_TICK, UP};

/// One placement (or upgrade) of a line being built: the cell, the way it runs, the item it uses and the
/// inventory slot that item comes from.
#[derive(Clone, Copy)]
pub(super) struct Build {
    pub pos: IVec3,
    pub dir: u8,
    pub item: ItemId,
    pub slot: u8,
    pub pass: Option<(IVec3, u8)>,
}

impl Game {
    /// Queues `cells` to be built, as far as the inventory pays for (`line_budget`): belts placed from the
    /// held stack and then the other stacks (underpasses from their own stacks, left out when there is no
    /// pair; what is made for the line waits for its craft, `craft.rs`), or, with `upgrading`, upgrades paid with kits.
    pub(crate) fn queue_build(&mut self, cells: &[LineCell], upgrading: bool) {
        let item = self.inventory().selected_stack().item;
        let mut queue = Vec::with_capacity(cells.len());
        if upgrading {
            // As far as the kits go, nearest first: an underpass takes more than a belt.
            let (slot, have, budget) =
                (self.inventory().selected as u8, self.inventory().count(item), self.line_budget());
            let mut spent = 0;
            let mut seen = Vec::new();
            for c in cells.iter().take(budget) {
                let key = self.sim.factory.upgrade_key(c.pos);
                if seen.contains(&key) {
                    continue;
                }
                seen.push(key);
                spent += self.sim.factory.upgrade_kits([c.pos]);
                if spent > have {
                    break;
                }
                queue.push(Build { pos: c.pos, dir: c.dir, item, slot, pass: None });
            }
        } else {
            self.settle_lack();
            let mut sim_inv = self.inventory().clone();
            for (i, (c, paid)) in cells.iter().zip(pass::affordable(cells, self.line_budget())).enumerate() {
                if !paid || c.piece == Piece::Exit {
                    continue;
                }
                let pass = pass::exit_for(cells, i);
                if matches!(c.piece, Piece::Entry(_)) && pass.is_none() {
                    continue;
                }
                let it = c.item(item);
                if c.craft {
                    let build = Build { pos: c.pos, dir: c.build_facing(), item: it, slot: 0, pass };
                    self.line.waiting.pieces.push(Piecework { cell: *c, build, tries: 0 });
                } else if let Some(slot) = take_simulated_slot(&mut sim_inv, it) {
                    queue.push(Build { pos: c.pos, dir: c.build_facing(), item: it, slot, pass });
                }
            }
        }
        queue.reverse();
        self.line.upgrading = upgrading;
        self.line.ghosting = false;
        self.line.build_item = item;
        self.line.building = queue;
    }

    /// Sends the next few placements of a line being built. False when there are none. Stops if a slot
    /// no longer holds the belts it was to give (or the kits ran out).
    pub(super) fn send_line_placements(&mut self) -> bool {
        if self.line.building.is_empty() {
            return false;
        }
        // Simulate `consume_slot` (including hotbar auto-refill) across the batch sent this tick so a stack
        // boundary mid-tick never sends two placements to a slot that empties on the first one.
        let mut sim_inv = self.inventory().clone();
        for _ in 0..BUILD_PER_TICK {
            let Some(Build { pos, dir, item, slot, pass }) = self.line.building.last().copied() else { break };
            let live_slot = if self.line.upgrading {
                (sim_inv.count(item) > 0).then_some(slot)
            } else if self.line.ghosting {
                let has = |s: usize| sim_inv.slots[s].item == item && !sim_inv.slots[s].is_empty();
                has(slot as usize)
                    .then_some(slot)
                    .or_else(|| {
                        (sim_inv.selected < crate::inventory::HOTBAR_SLOTS && has(sim_inv.selected))
                            .then_some(sim_inv.selected as u8)
                    })
                    .or_else(|| (0..sim_inv.capacity()).find(|&s| has(s)).map(|s| s as u8))
            } else {
                take_simulated_slot_prefer(&mut sim_inv, item, slot as usize)
            };
            let Some(slot) = live_slot else {
                self.line.building.clear();
                return false;
            };
            self.line.building.pop();
            if self.line.upgrading {
                let Some(tier) = upgrades::kit_tier(item) else { continue };
                self.act(Action::Upgrade { pos, tier });
            } else if let Some((exit, exit_facing)) = pass {
                let plan = factory::PassPlan { entry: pos, exit, slot, facing: dir, exit_facing };
                if self.line.ghosting {
                    self.queue_pass_ghosts(plan);
                } else {
                    self.act(Action::PlacePass(plan));
                }
            } else if self.line.ghosting {
                self.act(Action::PlaceGhost { pos, slot, facing: dir });
            } else {
                self.act(Action::PlaceBlock { pos, slot, facing: dir, against: pos - UP });
            }
        }
        true
    }
}

/// Picks a slot holding `item` (selected first, then slot order) and simulates `consume_slot` (with hotbar
/// auto-refill) so multi-tick line placements target the exact slots the core will see at execution time.
pub(super) fn take_simulated_slot(inv: &mut crate::inventory::Inventory, item: ItemId) -> Option<u8> {
    take_simulated_slot_prefer(inv, item, inv.selected)
}

/// Like [`take_simulated_slot`], preferring `preferred` first, then `inv.selected`, then any matching slot.
fn take_simulated_slot_prefer(inv: &mut crate::inventory::Inventory, item: ItemId, preferred: usize) -> Option<u8> {
    let has = |s: usize| s < inv.capacity() && inv.slots[s].item == item && !inv.slots[s].is_empty();
    let slot = if has(preferred) {
        preferred
    } else if inv.selected < crate::inventory::HOTBAR_SLOTS && has(inv.selected) {
        inv.selected
    } else {
        (0..inv.capacity()).find(|&s| has(s))?
    };
    inv.consume_slot(slot, 1)?;
    Some(slot as u8)
}
