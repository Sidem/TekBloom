//! Whether the local player stands in a hole no jump leads out of, for the climbing-out tip (`shaft_rescue_tip`): the cells
//! they can walk, jump and drop to are few and closed in. The width doesn't matter, so a dug-out pit counts like a shaft.
//!
//! Invariants: presentation, reads only the loaded world; looks at `LIMIT` cells at most, and only below the surface.
//! Anything to climb or swim in, or a door, counts as a way out. Tune: `LIMIT`, `DEEP`.

use crate::block::{is_door, AIR, LIQUID, SOLID};
use crate::factory::DIRS;
use crate::math::IVec3;
use crate::player::climbable;
use crate::Game;

/// A walk to this many cells is a way out, or a room too large to be a hole.
const LIMIT: usize = 100;
/// Under a roof only a hole this far below the surface counts, and only a narrow one: mines have rooms.
const DEEP: i32 = 3;
const NARROW: usize = 6;
const UP: IVec3 = IVec3::new(0, 1, 0);

impl Game {
    pub(crate) fn in_a_hole(&self) -> bool {
        let body = self.body();
        if !body.on_ground || body.in_water {
            return false; // mid-jump the feet are elsewhere
        }
        let feet = body.pos.floor();
        let below = self.sim.world.generator().height_at(feet.x, feet.z) - feet.y;
        if below < 1 {
            return false;
        }
        let Some(cells) = self.closed_in(feet) else { return false };
        let open_sky = (2..=below + 8).all(|y| self.passable(feet + IVec3::new(0, y, 0)));
        open_sky || below >= DEEP && cells <= NARROW
    }

    fn passable(&self, c: IVec3) -> bool {
        self.sim.world.get_block(c).is_none_or(|b| !SOLID[b as usize])
    }

    /// How many cells can be reached on foot from `start`; None when that is no hole but a way out.
    fn closed_in(&self, start: IVec3) -> Option<usize> {
        let mut seen = vec![start];
        let mut next = 0;
        while next < seen.len() {
            let at = seen[next];
            next += 1;
            for &d in &DIRS {
                let side = at + d;
                let block = self.sim.world.get_block(side).unwrap_or(AIR);
                if climbable(block) || is_door(block) || LIQUID[block as usize] {
                    return None;
                }
                let to = if self.passable(side) && self.passable(side + UP) {
                    self.landing(side)?
                } else if self.passable(at + UP + UP) && self.passable(side + UP) && self.passable(side + UP + UP) {
                    side + UP
                } else {
                    continue;
                };
                if !seen.contains(&to) {
                    seen.push(to);
                }
                if seen.len() > LIMIT {
                    return None;
                }
            }
        }
        Some(next)
    }

    /// Where a step off into `c` lands; None for a drop too deep to follow, which is a way out of here.
    fn landing(&self, c: IVec3) -> Option<IVec3> {
        (0..16).map(|y| c - IVec3::new(0, y, 0)).find(|&p| !self.passable(p - UP))
    }
}
