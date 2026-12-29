//! What a dragged belt line shows before it is built (part of `belt_line.rs`): ghost belts, underpasses and lift
//! columns along the planned cells ([`Game::write_line_preview`]), and the host's outline boxes with whether each
//! cell is paid for ([`Game::planned_cells`]). Presentation only: reads the plan and the inventory, changes nothing.

use crate::factory::{self, tiers, upgrades, Shape};
use crate::math::{IVec3, Vec3};
use crate::Game;

use super::{pass, LineCell, Piece, UP};

/// The outline of a piece that is made by hand for the line first (0xRRGGBB).
const CRAFT_COLOUR: i32 = 0xffb43c;

impl Game {
    /// The pieces of built lines still being made (`craft.rs`), an underpass with its exit.
    fn waiting_cells(&self) -> impl Iterator<Item = LineCell> + '_ {
        self.line.waiting.pieces.iter().flat_map(|w| {
            let exit =
                w.build.pass.map(|(pos, dir)| LineCell { pos, dir, shape: Shape::Exit, piece: Piece::Exit, ..w.cell });
            [Some(w.cell), exit].into_iter().flatten()
        })
    }

    /// Ghost belts along the planned line, and the pieces still being made, drawn with the machines; a lift column is
    /// drawn as one.
    pub(crate) fn write_line_preview(&mut self, eye: Vec3, time: f64) {
        let waiting: Vec<_> = self.waiting_cells().collect();
        self.write_line_cells(&waiting, 0, eye, time);
        let held = self.inventory().selected_stack().item;
        if upgrades::kit_tier(held).is_some() {
            return; // upgrades show as coloured outlines only; the belts are already there
        }
        let tier = tiers::placed_by(held).map_or(0, |(_, t)| t);
        let cells = std::mem::take(&mut self.line.cells);
        self.write_line_cells(&cells, tier, eye, time);
        self.line.cells = cells;
    }

    fn write_line_cells(&mut self, cells: &[LineCell], tier: u8, eye: Vec3, time: f64) {
        let lift_at = |p: IVec3| cells.iter().any(|c| c.piece == Piece::Lift && c.pos == p);
        for c in cells {
            let rel = c.pos.as_vec3() + Vec3::new(0.5, 0.5, 0.5) - eye;
            if c.piece == Piece::Lift {
                let stack = (lift_at(c.pos - UP), lift_at(c.pos + UP));
                factory::lift_preview(&mut self.instances, c.pos, c.dir, c.shape, c.tier, stack, rel, time);
                continue;
            }
            let tier = if c.piece == Piece::Belt { tier } else { c.tier };
            factory::belt_preview(&mut self.instances, c.pos, c.dir, c.shape, tier, rel, time);
        }
    }

    /// Cells of the planned line for the host's outlines: x, y, z and 1 if it will be built, or the kit's
    /// tier colour (0xRRGGBB) if it will be upgraded, or amber if it is made first (pieces of built lines still being
    /// made too); 0 (red) past what the held stack pays for, for pieces that are left out, and for what is in the way.
    pub(crate) fn planned_cells(&self) -> Vec<i32> {
        let have = self.line_budget();
        let kit = upgrades::kit_tier(self.inventory().selected_stack().item);
        let colour = kit.map_or(1, |t| self.tier_colour(t) as i32);
        let paid: Vec<bool> = match kit {
            Some(_) => (0..self.line.cells.len()).map(|i| i < have).collect(),
            None => pass::affordable(&self.line.cells, have),
        };
        let cell = |p: IVec3, ok: bool| [p.x, p.y, p.z, if ok { colour } else { 0 }];
        let made = |p: IVec3| [p.x, p.y, p.z, CRAFT_COLOUR];
        let planned =
            self.line.cells.iter().zip(paid).map(|(c, ok)| if c.craft && ok { made(c.pos) } else { cell(c.pos, ok) });
        let waiting = self.waiting_cells().map(|c| made(c.pos));
        let aimed = self.line.aim.belts.iter().enumerate().map(|(i, &p)| cell(p, self.line.cells.len() + i < have));
        let blocked = self.line.blocked.map(|p| cell(p, false));
        planned.chain(aimed).chain(blocked).chain(waiting).flatten().collect()
    }
}
