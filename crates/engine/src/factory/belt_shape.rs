//! Belts that climb and cross: the belt [`Shape`]s beyond a flat belt, where items ride on each, and
//! their models. Every shape is a `Belt` (same items, spacing and `belt_step`); only where it hands
//! items on differs, which `relink` (`links.rs`) works out:
//! - Up ramp: takes items at its back at floor level and hands them on one cell ahead and one up.
//!   Down ramp: the reverse; a belt one level up behind it feeds its high end. Ramps aren't placed as
//!   such: [`derive_slopes`] turns a plain belt into one from its neighbours (a belt one step up
//!   ahead, or one step up behind), so a line laid over a terrain step slopes by itself.
//! - Lift: items rise through the cell. A lift above facing the same way takes them on straight up;
//!   the top lift hands them on one ahead and one up, like an up ramp.
//! - Drop: a lift column carrying items down, the same block and cells as a lift with the way reversed: the top
//!   takes items from a belt one behind and one up (as a down ramp's high end is fed), the bottom hands them on
//!   straight ahead at its own level. [`derive_lift_ways`] turns a column into drops by itself when such a belt
//!   feeds its top and nothing stands behind its bottom, so a line laid down a cliff descends by itself.
//! - Underpass entry: hands items to the exit its pair has (`underpass.rs` pairs the pieces up), under
//!   whatever lies between. The exit carries on like a flat belt.
//!
//! Invariants: the shape is core state (saved from version 6), but flat, ramp, lift-or-drop and underpass shapes
//! are rederived at every relink; `lift_below` / `lift_above` are derived. Rederiving twice gives the same shapes
//! (joins resync from a relinked save): lift ways read no ramp shape, ramps read lift ways. To add a shape: a
//! variant (append, it is saved by index), its block in `Shape::of`, its path in `item_at`, its model, and its
//! output in `relink`.

mod model;

use rustc_hash::FxHashMap;

use crate::block::{BlockId, LIFT, POWER_BELT, RAMP_DOWN, RAMP_UP, UNDERPASS_IN, UNDERPASS_OUT};
use crate::math::IVec3;

use super::belt::Belt;
use super::belt_curve::BEND_STRAIGHT;
use super::lift_join::router_sends;
use super::links::Slot;

use super::router::Router;
use super::DIRS;

const UP: IVec3 = IVec3::new(0, 1, 0);

/// Share of a lift's length spent moving on or off it horizontally.
const LIFT_EDGE: f32 = 0.2;

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Shape {
    Flat,
    Up,
    Down,
    Lift,
    Entry,
    Exit,
    Drop,
    Power,
}

const SHAPES: [Shape; 8] =
    [Shape::Flat, Shape::Up, Shape::Down, Shape::Lift, Shape::Entry, Shape::Exit, Shape::Drop, Shape::Power];

impl Shape {
    /// The shape belt block `block` has.
    pub fn of(block: BlockId) -> Shape {
        match block {
            RAMP_UP => Shape::Up,
            RAMP_DOWN => Shape::Down,
            LIFT => Shape::Lift,
            UNDERPASS_IN | UNDERPASS_OUT => Shape::Entry,
            POWER_BELT => Shape::Power,
            _ => Shape::Flat,
        }
    }

    pub fn from_u8(v: u8) -> Option<Shape> {
        SHAPES.get(v as usize).copied()
    }

    /// Hands items on straight ahead at its own level, like a flat belt (a drop: the bottom of its column).
    pub fn flat_out(self) -> bool {
        matches!(self, Shape::Flat | Shape::Down | Shape::Exit | Shape::Drop | Shape::Power)
    }

    /// Takes items from the cell behind it at its own level (belts and machines feed it there).
    pub fn fed_from_back(self) -> bool {
        !matches!(self, Shape::Down | Shape::Exit | Shape::Drop)
    }

    /// A lift either way (the Belt Lift block): stacks into a column with the lifts above and below it.
    pub fn is_lift(self) -> bool {
        matches!(self, Shape::Lift | Shape::Drop)
    }

    /// An underpass piece (an entry or an exit; `underpass.rs` decides which).
    pub fn is_pass(self) -> bool {
        matches!(self, Shape::Entry | Shape::Exit)
    }

    /// A Power Belt piece: carries items straight on and bridges power grids across its belt network (`belt_power/`).
    pub fn is_power(self) -> bool {
        self == Shape::Power
    }

    /// Can carry a bend (`belt_curve.rs`): a flat belt, or an underpass piece (which then is a turned entry or exit).
    pub fn bends(self) -> bool {
        matches!(self, Shape::Flat | Shape::Entry | Shape::Exit)
    }

    /// Flat belts and ramps: placement decides which (`derive_slopes`), not the block.
    pub fn sloped_by_placement(self) -> bool {
        matches!(self, Shape::Flat | Shape::Up | Shape::Down)
    }

    /// Readout words after the heading.
    pub fn words(self) -> &'static str {
        match self {
            Shape::Flat => "",
            Shape::Up => ", climbing one level",
            Shape::Down => ", going down one level",
            Shape::Lift => ", lifting items up",
            Shape::Drop => ", lowering items down",
            Shape::Entry => ", taking items under to its exit ahead",
            Shape::Exit => ", bringing items back up",
            Shape::Power => ", power line tap",
        }
    }
}

/// Gives every flat belt or ramp the shape its neighbours call for: an up ramp when a belt facing the
/// same way waits one cell ahead and one up (and nothing is straight ahead), a down ramp when one
/// facing the same way stands one cell behind and one up (with nothing in front of it or behind this
/// one), otherwise flat; a bent belt keeps its shape. Depends only on positions, directions and bends, so the order
/// doesn't matter.
pub(super) fn derive_slopes(belts: &mut [Belt], at: &FxHashMap<IVec3, Slot>) {
    let shapes: Vec<Shape> = belts
        .iter()
        .map(|b| {
            // A belt the player bent stays flat: a ramp has no side to take items in from.
            if !b.shape.sloped_by_placement() || b.bend != BEND_STRAIGHT {
                return b.shape;
            }
            let d = DIRS[b.dir as usize];
            let belt = |q: IVec3, fits: fn(Shape) -> bool| match at.get(&q) {
                Some(Slot::Belt(j)) => belts[*j as usize].dir == b.dir && fits(belts[*j as usize].shape),
                _ => false,
            };
            let free = |q: IVec3| !at.contains_key(&q);
            if free(b.pos + d) && belt(b.pos + d + UP, |s| s.sloped_by_placement() || s.fed_from_back()) {
                Shape::Up
            } else if free(b.pos + UP)
                && free(b.pos - d)
                && belt(b.pos - d + UP, |s| s.sloped_by_placement() || s.flat_out())
            {
                Shape::Down
            } else {
                Shape::Flat
            }
        })
        .collect();
    for (b, s) in belts.iter_mut().zip(shapes) {
        b.shape = s;
    }
}

/// Turns every lift column the way its neighbours call for: drops ([`Shape::Drop`]) when a belt facing the same
/// way hands items in over its top (one cell behind and one up), or a router sends items into its top
/// (`lift_join.rs`), and nothing stands behind its bottom to feed it there, otherwise lifts. Every piece of a column
/// turns together. Reads only positions, directions, which belts are lifts and the non-lift shapes' kind (never a
/// ramp's slope), so ramps can be derived after it.
pub(super) fn derive_lift_ways(belts: &mut [Belt], at: &FxHashMap<IVec3, Slot>, routers: &[Router]) {
    let ways: Vec<Shape> = belts
        .iter()
        .map(|b| match b.shape.is_lift() {
            true if column_drops(belts, at, routers, b.pos, b.dir) => Shape::Drop,
            true => Shape::Lift,
            false => b.shape,
        })
        .collect();
    for (b, s) in belts.iter_mut().zip(ways) {
        b.shape = s;
    }
}

/// Whether the lift column through `pos` facing `dir` carries items down (`derive_lift_ways`): true when any piece
/// in the column was already placed as a drop (`LIFT_DROP`), or when a belt facing `dir` feeds over its top and
/// nothing stands behind its bottom. A drop column's bottom can feed the top of another below it, so this asks again
/// of the feeding column, always a higher one.
fn column_drops(belts: &[Belt], at: &FxHashMap<IVec3, Slot>, routers: &[Router], pos: IVec3, dir: u8) -> bool {
    let d = DIRS[dir as usize];
    let lift_at = |q: IVec3| match at.get(&q) {
        Some(Slot::Belt(j)) if belts[*j as usize].shape.is_lift() && belts[*j as usize].dir == dir => {
            Some(belts[*j as usize].shape)
        }
        _ => None,
    };
    let (mut top, mut bottom) = (pos, pos);
    let mut explicit_drop = lift_at(pos) == Some(Shape::Drop);
    while let Some(s) = lift_at(top + UP) {
        top = top + UP;
        explicit_drop |= s == Shape::Drop;
    }
    while let Some(s) = lift_at(bottom - UP) {
        bottom = bottom - UP;
        explicit_drop |= s == Shape::Drop;
    }
    if explicit_drop {
        return true;
    }
    let feeder = top - d + UP;
    let fed_over_top = match at.get(&feeder) {
        Some(Slot::Belt(j)) if belts[*j as usize].dir == dir => match belts[*j as usize].shape {
            s if s.is_lift() => lift_at(feeder - UP).is_none() && column_drops(belts, at, routers, feeder, dir),
            s => s.sloped_by_placement() || s.flat_out(),
        },
        _ => false,
    };
    let router_fed =
        router_sends(routers, at, feeder, dir) || (top != bottom && router_sends(routers, at, top - d, dir));
    (fed_over_top || router_fed) && !at.contains_key(&(bottom - d))
}

impl Belt {
    /// Where an item at progress `p` rides: offset from the bottom centre of the cell (x, height, z).
    pub fn item_at(&self, p: f32) -> (f32, f32, f32) {
        let d = DIRS[self.dir as usize];
        let along = |t: f32, y: f32| (d.x as f32 * t, y, d.z as f32 * t);
        match self.shape {
            Shape::Up => along(p - 0.5, p),
            Shape::Down => along(p - 0.5, 1.0 - p),
            Shape::Lift | Shape::Drop => {
                // On along the floor (a drop: over the top from behind), up the middle (down), off over the top ahead.
                let (a, b, from, to) = self.climb_span();
                if p < a {
                    along((p / a - 1.0) * 0.5, from)
                } else if p > b {
                    along((p - b) / (1.0 - b) * 0.5, to)
                } else {
                    along(0.0, from + (to - from) * (p - a) / (b - a))
                }
            }
            Shape::Flat | Shape::Entry | Shape::Exit | Shape::Power => {
                let (x, z) = self.offset(p);
                (x, 0.0, z)
            }
        }
    }

    /// While a lift or drop carries an item at `p` up or down the middle: how high up the cell it rides (0 its floor,
    /// 1 its top) and how far its carrier has swung out of the belt (0 to 1: out of the face at the column's foot,
    /// back into it at the head, out all the way between). `None` on the way on or off, and on any other shape.
    pub fn climb(&self, p: f32) -> Option<(f32, f32)> {
        const SWING: f32 = 0.2; // share of the end piece's climb spent swinging out or folding back
        if !self.shape.is_lift() {
            return None;
        }
        let (a, b, from, to) = self.climb_span();
        if !(a..=b).contains(&p) {
            return None;
        }
        let f = (p - a) / (b - a);
        let mut out: f32 = 1.0;
        if a > 0.0 {
            out = out.min(f / SWING);
        }
        if b < 1.0 {
            out = out.min((1.0 - f) / SWING);
        }
        Some((from + (to - from) * f, out))
    }

    /// A lift's or drop's climb: the progress it starts and ends at (before and after, items come on and go off a
    /// quarter of a cell's length) and the heights it runs from and to. Stacked pieces climb the whole way.
    fn climb_span(&self) -> (f32, f32, f32, f32) {
        let lift = self.shape == Shape::Lift;
        let (on, off) = if lift { (self.lift_below, self.lift_above) } else { (self.lift_above, self.lift_below) };
        let a = if on { 0.0 } else { LIFT_EDGE };
        let b = if off { 1.0 } else { 1.0 - LIFT_EDGE };
        let (from, to) = if lift { (0.0, 1.0) } else { (1.0, 0.0) };
        (a, b, from, to)
    }

    /// Whether an item at `p` is in sight (not under an underpass hood).
    pub fn shows(&self, p: f32) -> bool {
        // Bent mouths are recessed to the underground edge so the swept item
        // clears the gate posts. Hide/reveal at that mouth, not mid-corner.
        let edge = if self.curve_from.is_some() { 0.75 } else { 0.5 };
        match self.shape {
            Shape::Entry => p <= edge,
            Shape::Exit => p >= 1.0 - edge,
            _ => true,
        }
    }
}
