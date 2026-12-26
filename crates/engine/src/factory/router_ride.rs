//! Items seen riding through a splitter, filter or merger (presentation only). For the core a router hands an item on
//! within a tick: it leaves the belt coming in at its end and is at the start of the belt leading away at once. A
//! [`Ride`] on the item remembers the way it came and is drawn catching that block up: from the router's edge to its
//! middle, out by its own side, and on along the first belt, whose end it reaches exactly when the core says so.
//!
//! Invariants: never saved and never read by the core (an item loaded mid-way is simply drawn where it is), so routers
//! run exactly as they would unseen. Written by `Router::pass_on`, read by `Belt::item_place` (`belt_model.rs`).

use super::DIRS;

/// `Ride::from` when nothing says which side the item came in by (a machine right beside the router): it starts in the
/// middle.
pub const FROM_NOWHERE: u8 = 4;
/// How far into the router the middle is, in blocks: where a held item waits.
pub const MIDDLE: f32 = 0.5;
/// An item crosses a router and the first belt after it in the time the core gives it for the belt alone.
pub const HASTE: f32 = 2.0;

/// How an item crossed the router it came onto its belt from.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Ride {
    /// The headings (`DIRS`) it came in and went out by.
    from: u8,
    to: u8,
    /// How far in it already was when it was handed on, in 255ths of a block.
    into: u8,
    /// The router stands a level above the belt (a drop it feeds over the top).
    up: bool,
}

impl Ride {
    pub fn new(from: u8, to: u8, into: f32, up: bool) -> Ride {
        Ride { from, to, into: (into.clamp(0.0, 1.0) * 255.0) as u8, up }
    }

    /// Where along the belt an item at progress `p` is drawn: below 0 it is still in the router (-1: its edge).
    pub fn shown(self, p: f32) -> f32 {
        p - (1.0 - f32::from(self.into) / 255.0) * (1.0 - p).max(0.0)
    }

    /// The offset from the belt's bottom centre of an item drawn at `s` below 0; `start` is the height of the belt's own
    /// start.
    pub fn at(self, s: f32, start: f32) -> (f32, f32, f32) {
        let (out, floor) = (DIRS[self.to as usize], f32::from(u8::from(self.up)));
        let (x, z) = crossing(self.from, self.to, s + 1.0);
        let climb = ((s + MIDDLE) / MIDDLE).clamp(0.0, 1.0);
        (x - out.x as f32, floor + (start - floor) * climb, z - out.z as f32)
    }
}

/// Where an item `t` blocks into a router is, from the router's centre: straight in to the middle, then straight out.
pub fn crossing(from: u8, to: u8, t: f32) -> (f32, f32) {
    let way = if t < MIDDLE && from < FROM_NOWHERE { from } else { to };
    let along = if from < FROM_NOWHERE { t - MIDDLE } else { (t - MIDDLE).max(0.0) };
    let d = DIRS[way as usize];
    (d.x as f32 * along, d.z as f32 * along)
}

#[cfg(test)]
mod tests;
