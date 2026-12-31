//! The camera shows where to go (`GUIDE-GLANCE`, presentation only, never saved): when the guide sends the player to a new
//! place (`guide_goal`: a starter patch, the bed), the view glides there, rests on it a moment and comes back.
//!
//! - Only the camera moves (`frame.rs` draws from it like the portrait view); the body stands still and keeps its look
//!   (`holds`: `api/input.rs`), so a hand on the mouse or a walk key can't end it unseen. The jump key or a click does.
//! - While it rests there the host names the thing in view (`glance_shows`, `ui/glance-caption.ts`).
//! - Each place once: `seen` remembers them for the session, and a world that is loaded starts with its current goal seen.
//! - It waits until the player stands still on the ground, dry and awake, and the host allows it (`set_glance`: no panel
//!   open, the mouse in the game, not switched off in the comfort settings). A place close by needs no showing.
//!
//! To tune the ride: the constants below. `tour.rs`: the longer flight at the end of the tutorial.

use wasm_bindgen::prelude::*;

use crate::block::BlockId;
use crate::math::{IVec3, Vec3};
use crate::Game;

mod tour;

/// Nearer than this (blocks) a place is in plain sight.
const NEAR: f64 = 9.0;
/// Where the camera rests: this far in front of the place, and this high above it.
const BACK: f64 = 7.0;
const ABOVE: f64 = 5.0;
/// The other sides and heights it tries when leaves or walls hide the place: turns from the player's side (radians), and
/// blocks added to `ABOVE`.
const TURNS: [f64; 9] = [0.0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 1.9, -1.9];
const RISES: [f64; 4] = [0.0, 2.0, -2.0, 5.0];
/// What stands this close to the place (blocks) may hide some of it: the hut around its bed, a trunk beside a patch.
const AROUND: f64 = 3.0;
/// Kept above the ground on the way there.
const OVER_GROUND: f64 = 6.0;
/// Seconds: the shortest and longest ride out, the rest there, the ride back, and the ride back when it is broken off.
const OUT: (f64, f64) = (2.0, 3.4);
const REST: f64 = 2.6;
const HOME: f64 = 1.6;
const CUT: f64 = 0.6;
/// Blocks a second the ride out aims for.
const PACE: f64 = 16.0;
/// Seconds of standing still before it starts, and after which it gives up on a player who keeps going.
const STILL: f64 = 0.6;
const GIVE_UP: f64 = 20.0;
/// Ticks a world must be old for its goal at loading to count as seen.
const OLD_WORLD: u64 = 600;

#[derive(Default)]
pub(crate) struct Glance {
    /// Whether the host lets the camera go now.
    allowed: bool,
    seen: Vec<IVec3>,
    begun: bool,
    /// The place waiting to be shown, how long it waits, and how long the player has stood still.
    next: Option<(IVec3, f64, f64)>,
    ride: Option<Ride>,
    /// The end of the tutorial (`tour.rs`): whether it was finished when last looked, whether its tour is still to come,
    /// the tour, and whether the end screen is due.
    finished: Option<bool>,
    tour_due: bool,
    tour: Option<tour::Tour>,
    ended: bool,
}

struct Ride {
    goal: Vec3,
    shows: BlockId,
    /// Where the camera rests, and how much higher than the straight line the ride goes to clear the ground.
    view: Vec3,
    lift: f64,
    /// Seconds on the way out, and since it began.
    out: f64,
    t: f64,
    /// Broken off: how far out it was (0..1), and seconds since.
    cut: Option<(f64, f64)>,
}

impl Ride {
    /// How far out the camera is, 0 (home) to 1 (there), or None once it is back.
    fn reach(&self) -> Option<f64> {
        if let Some((from, since)) = self.cut {
            return (since < CUT).then(|| from * (1.0 - smooth(since / CUT)));
        }
        let back = self.t - self.out - REST;
        if self.t < self.out {
            Some(smooth(self.t / self.out))
        } else if back < 0.0 {
            Some(1.0)
        } else {
            (back < HOME).then(|| 1.0 - smooth(back / HOME))
        }
    }

    /// The camera at `reach` for an eye at `eye` looking along `look`: position, yaw and pitch.
    fn camera(&self, reach: f64, eye: Vec3, look: Vec3) -> (Vec3, f64, f64) {
        let rise = Vec3::new(0.0, self.lift * (std::f64::consts::PI * reach).sin(), 0.0);
        let at = eye + (self.view - eye) * reach + rise;
        let to = self.goal - at;
        // It turns towards the place early on, so the ride is watched forwards.
        let turn = smooth((reach * 2.5).min(1.0));
        let dir = look * (1.0 - turn) + to * (turn / to.length().max(0.01));
        facing(at, dir)
    }
}

/// The camera at `at` looking along `dir`: position, yaw and pitch.
fn facing(at: Vec3, dir: Vec3) -> (Vec3, f64, f64) {
    let dir = dir * (1.0 / dir.length().max(0.01));
    (at, dir.x.atan2(-dir.z), dir.y.clamp(-1.0, 1.0).asin())
}

fn smooth(x: f64) -> f64 {
    let x = x.clamp(0.0, 1.0);
    x * x * (3.0 - 2.0 * x)
}

#[wasm_bindgen]
impl Game {
    /// Once a frame: whether the camera may show a place now (no panel open, the mouse in the game, the setting on).
    pub fn set_glance(&mut self, allowed: bool) {
        self.glance.allowed = allowed;
    }

    /// Whether the camera is away showing a place.
    pub fn glancing(&self) -> bool {
        self.glance.ride.is_some() || self.glance.tour.as_ref().is_some_and(|t| !t.over)
    }

    /// The item of the ore or thing the camera rests on, for its caption, or -1.
    pub fn glance_shows(&self) -> i32 {
        let ride = self.glance.ride.as_ref().filter(|r| r.cut.is_none() && r.reach().is_some_and(|k| k > 0.8));
        let shown = ride.map(|r| r.shows).or_else(|| self.glance.tour.as_ref()?.shows());
        shown.map_or(-1, |b| i32::from(crate::item::ItemId::block(b).0))
    }
}

impl Game {
    /// Once a frame, after the camera of this frame is known: moves a ride on, or begins one. Returns the camera while it
    /// is away from the player.
    pub(crate) fn glance_camera(&mut self, eye: Vec3, dt: f64) -> Option<(Vec3, f64, f64)> {
        if let Some((at, look)) = self.tour_camera(eye, dt) {
            return Some(facing(at, look - at));
        }
        let body = self.body();
        let i = body.input;
        let busy = i.forward != 0.0 || i.strafe != 0.0 || i.jump || i.crouch || self.mining || self.using;
        let dir = body.look_dir();
        if let Some(ride) = &mut self.glance.ride {
            if ride.cut.is_none() && !self.glance.allowed {
                ride.cut = Some((ride.reach().unwrap_or(0.0), 0.0));
            }
            ride.t += dt;
            if let Some((_, since)) = &mut ride.cut {
                *since += dt;
            }
            let camera = ride.reach().map(|r| ride.camera(r, eye, dir));
            if camera.is_none() {
                self.glance.ride = None;
            }
            return camera;
        }
        self.watch_for_places(busy, dt);
        let (goal, _, still) = self.glance.next?;
        if still < STILL {
            return None;
        }
        self.glance.next = None;
        self.glance.seen.push(goal);
        self.glance.ride = self.ride_to(goal, eye);
        None
    }

    /// Whether the camera is away, so that the body stands still (`api/input.rs`).
    pub(crate) fn view_away(&self) -> bool {
        self.glance.ride.is_some() || self.glance.tour.is_some()
    }

    /// The jump key or a click while the camera is away: it comes back, or the tutorial's end screen opens.
    pub(crate) fn skip_glance(&mut self) {
        if let Some(ride) = self.glance.ride.as_mut().filter(|r| r.cut.is_none()) {
            ride.cut = Some((ride.reach().unwrap_or(0.0), 0.0));
        }
        if let Some(tour) = self.glance.tour.as_mut().filter(|t| !t.over) {
            tour.skip();
            self.glance.ended |= tour.over;
        }
    }

    /// Takes up a new place of the guide's, and counts how long the player stands still.
    fn watch_for_places(&mut self, busy: bool, dt: f64) {
        let goal = self.place_to_show();
        // Past its opening an old world has shown its patches, whichever the guide points at now.
        let over = self.sim.opening.filter(|o| o.progress == crate::opening::Progress::Over);
        let shown = over.map_or([None; 3], |o| [o.coal, o.iron, self.starter_copper_patch()]);
        let g = &mut self.glance;
        if !g.begun {
            g.begun = true;
            if self.sim.tick > OLD_WORLD {
                g.seen.extend(shown.into_iter().flatten().chain(goal));
            }
        }
        let Some(goal) = goal.filter(|p| !g.seen.contains(p)) else {
            g.next = None;
            return;
        };
        let (waited, still) = g.next.filter(|n| n.0 == goal).map_or((0.0, 0.0), |n| (n.1, n.2));
        let body = self.bodies[self.local.0 as usize].as_ref().expect("local body");
        let ready = g.allowed
            && !busy
            && body.on_ground
            && !body.in_water
            && !body.flying
            && self.rest_hands.lying_cell().is_none()
            && !self.strategy.active();
        let waited = if g.allowed { waited + dt } else { waited };
        g.next = Some((goal, waited, if ready { still + dt } else { 0.0 }));
        if waited > GIVE_UP {
            g.seen.push(goal);
            g.next = None;
        }
    }

    /// The guide's goal when it is one of the few places worth a look: a starter patch or the hut's bed.
    fn place_to_show(&self) -> Option<IVec3> {
        let (at, _) = self.guide_goal()?;
        let o = self.sim.opening?;
        let places = [o.coal, o.iron, self.starter_copper_patch(), o.hut.map(|h| h.bunk)];
        places.contains(&Some(at)).then_some(at)
    }

    /// Where the camera sees `goal` best from `BACK` away, nearest to the side `from` (a level direction) lies on. None
    /// when something stands in the way from everywhere.
    fn clear_view(&self, goal: Vec3, from: Vec3) -> Option<Vec3> {
        let clear = |p: Vec3| self.sim.world.get_block(p.floor()).is_none_or(|b| b == crate::block::AIR);
        let roomy = |p: Vec3| {
            // Leaves reach out of their cell, so the cells beside it are free too.
            [(0, 0, 0), (0, 1, 0), (0, -1, 0), (1, 0, 0), (-1, 0, 0), (0, 0, 1), (0, 0, -1)]
                .iter()
                .all(|&(x, y, z)| clear(p + Vec3::new(f64::from(x), f64::from(y), f64::from(z))))
        };
        let top = goal + Vec3::new(0.0, 0.8, 0.0);
        let mut best: Option<(u32, Vec3)> = None;
        for turn in TURNS {
            let (sin, cos) = turn.sin_cos();
            let side = Vec3::new(from.x * cos - from.z * sin, 0.0, from.x * sin + from.z * cos);
            for rise in RISES {
                let view = goal + side * BACK + Vec3::new(0.0, ABOVE + rise, 0.0);
                let line = top - view;
                let steps = (line.length() * 5.0) as i32;
                let far = 1.0 - AROUND / line.length();
                let at = |k: i32| f64::from(k) / f64::from(steps);
                let hidden = |k: &i32| !clear(view + line * at(*k));
                if !roomy(view) || (0..steps).any(|k| at(k) < far && hidden(&k)) {
                    continue;
                }
                let covered = (0..steps).filter(hidden).count() as u32;
                if best.is_none_or(|(least, _)| covered < least) {
                    best = Some((covered, view));
                }
            }
        }
        best.map(|(_, view)| view)
    }

    /// The ride to `goal` from `eye`; None when it is near enough to see, not loaded yet or hidden from every side.
    fn ride_to(&mut self, goal: IVec3, eye: Vec3) -> Option<Ride> {
        let shows = self.sim.world.get_block(goal)?;
        let goal = goal.as_vec3() + Vec3::new(0.5, 0.5, 0.5);
        let away = Vec3::new(eye.x - goal.x, 0.0, eye.z - goal.z);
        let far = away.length();
        if far < NEAR {
            return None;
        }
        let view = self.clear_view(goal, away * (1.0 / far))?;
        let out = (far / PACE).clamp(OUT.0, OUT.1);
        Some(Ride { goal, shows, view, lift: self.rise_over(eye, view), out, t: 0.0, cut: None })
    }

    /// How much the straight line from `eye` to `view` must rise in its middle to keep over the hills between.
    fn rise_over(&self, eye: Vec3, view: Vec3) -> f64 {
        let world = &self.sim.world;
        let steps = ((view - eye).length() / 4.0).ceil() as i32;
        let lift = (1..steps).fold(0.0f64, |lift, k| {
            let s = f64::from(k) / f64::from(steps);
            let p = eye + (view - eye) * s;
            let ground = f64::from(world.generator().height_at(p.x.floor() as i32, p.z.floor() as i32));
            lift.max(
                (ground + OVER_GROUND * (s * 4.0).min(1.0).min((1.0 - s) * 4.0) - p.y)
                    / (std::f64::consts::PI * s).sin(),
            )
        });
        lift.min(40.0)
    }
}

#[cfg(test)]
mod tests;
