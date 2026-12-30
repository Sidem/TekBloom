//! The end of the tutorial (`tutorial.rs`): when the last lesson is done the camera rises over the yard and flies from ore
//! to ore, so the player sees what a world of their own holds; the host then shows its end screen (`tutorial-end.ts`).
//!
//! The advanced tutorial has the end screen only.
//!
//! Presentation only, never saved, part of `glance.rs`: a tour is a list of stops, the last of which holds until the
//! player goes back (`end_tour`). It is given only when the tutorial is finished in this session. A press of the jump key
//! or a click brings the end screen at once, while the camera flies on behind it. The night ends at first light, when ore
//! is hard to make out, so the tour shows the sun of a later hour (`tour_sun`); the world's clock knows nothing of it.
//!
//! To tune it: the constants below.

use wasm_bindgen::prelude::*;

use super::smooth;
use crate::block::{self, BlockId};
use crate::deposits::Tier;
use crate::math::{IVec3, Vec3};
use crate::Game;

/// Seconds: the first rise and the rest over the yard, the shortest and longest flight to an ore and the rest there, the
/// last flight, and the way home.
const RISE: f64 = 4.0;
const YARD: f64 = 1.5;
const OUT: (f64, f64) = (2.2, 3.8);
const REST: f64 = 2.4;
const LAST: f64 = 3.5;
const HOME: f64 = 1.8;
/// Blocks a second the flights aim for.
const PACE: f64 = 22.0;
/// How many ores it visits, how many chunk columns around the player it looks for them, and how far off (blocks) the
/// farthest may lie.
const ORES: usize = 5;
const COLUMNS: i32 = 4;
const FARTHEST: f64 = 120.0;
/// So many blocks over an ore must be air: one on a cave's floor can't be seen from above.
const SKY: i32 = 48;
/// Presses this soon after it began (seconds) were meant for something else.
const FRESH: f64 = 0.7;
/// The sun's place in its day (`daytime::sun_time`) the tour is shown at, and the seconds it takes to rise there.
const MORNING: f64 = 0.38;
const SUNUP: f64 = 5.0;

struct Stop {
    /// Where the camera goes and what it looks at.
    view: Vec3,
    look: Vec3,
    /// How much higher than the straight line it flies there.
    lift: f64,
    out: f64,
    rest: f64,
    shows: Option<BlockId>,
}

pub(crate) struct Tour {
    stops: Vec<Stop>,
    at: usize,
    /// Seconds since it left for the stop, and since the tour began.
    t: f64,
    since: f64,
    /// Where it left from and what it looked at there (None: the player).
    from: Option<(Vec3, Vec3)>,
    now: (Vec3, Vec3),
    /// The end screen may show.
    pub over: bool,
    home: bool,
}

/// The sun shown for the sun at `sun`, `k` (0 to 1) of the way up to `MORNING`. A sun as high as that, or one of the
/// second half of the day, stays.
pub(super) fn risen(sun: f64, k: f64) -> f64 {
    sun + (MORNING - sun).max(0.0) * smooth(k.clamp(0.0, 1.0))
}

impl Tour {
    /// Flies on by `dt`; `eye` and `ahead` are the player's eye and a point they look at. None once it is home.
    fn step(&mut self, dt: f64, eye: Vec3, ahead: Vec3) -> Option<(Vec3, Vec3)> {
        (self.t, self.since) = (self.t + dt, self.since + dt);
        let from = self.from.unwrap_or((eye, ahead));
        let stop = &self.stops[self.at];
        let (to, lift, out) =
            if self.home { ((eye, ahead), 0.0, HOME) } else { ((stop.view, stop.look), stop.lift, stop.out) };
        if self.home && self.t >= out {
            return None;
        }
        let k = smooth(self.t / out);
        let rise = Vec3::new(0.0, lift * (std::f64::consts::PI * k).sin(), 0.0);
        self.now = (from.0 + (to.0 - from.0) * k + rise, from.1 + (to.1 - from.1) * k);
        if !self.home && self.t >= stop.out + stop.rest {
            if self.at + 1 < self.stops.len() {
                (self.from, self.t, self.at) = (Some(to), 0.0, self.at + 1);
            } else {
                self.over = true;
            }
        }
        Some(self.now)
    }

    /// The ore in view.
    pub fn shows(&self) -> Option<BlockId> {
        let stop = &self.stops[self.at];
        stop.shows.filter(|_| !self.over && self.t > stop.out * 0.7)
    }

    /// How far the sun shown has risen (0 to 1): up as the tour begins, back down on the way home.
    fn sun(&self) -> f64 {
        let up = (self.since / SUNUP).min(1.0);
        if self.home {
            up * (1.0 - self.t / HOME)
        } else {
            up
        }
    }

    pub fn skip(&mut self) {
        self.over |= self.since > FRESH;
    }
}

#[wasm_bindgen]
impl Game {
    /// Whether the tutorial's end screen is to be opened now: once, when its tour is over or was skipped.
    pub fn take_tour_end(&mut self) -> bool {
        std::mem::take(&mut self.glance.ended)
    }

    /// Leaves the tour out when one is due (camera rides are switched off): the end screen comes at once.
    pub fn skip_tour(&mut self) {
        self.glance.ended |= std::mem::take(&mut self.glance.tour_due);
    }

    /// The end screen closed: the camera goes back to the player.
    pub fn end_tour(&mut self) {
        if let Some(t) = self.glance.tour.as_mut().filter(|t| !t.home) {
            (t.from, t.t, t.home, t.over) = (Some(t.now), 0.0, true, true);
        }
    }
}

impl Game {
    /// Once a frame: notices the end of the tutorial, begins the tour when the player is up and in the game, and returns
    /// where its camera is and what it looks at.
    pub(super) fn tour_camera(&mut self, eye: Vec3, dt: f64) -> Option<(Vec3, Vec3)> {
        if self.is_tutorial() {
            let done = self.tutorial_finished();
            self.glance.tour_due |= done && self.glance.finished == Some(false);
            self.glance.finished = Some(done);
        }
        if self.glance.tour_due && self.glance.allowed && self.rest_hands.lying_cell().is_none() {
            self.glance.tour_due = false;
            if self.is_advanced_tutorial() {
                self.glance.ended = true; // whoever did that one has seen the ores
            } else {
                self.glance.tour = self.plan_tour(eye);
            }
        }
        let ahead = eye + self.body().look_dir() * 20.0;
        let tour = self.glance.tour.as_mut()?;
        let was = tour.over;
        let camera = tour.step(dt, eye, ahead);
        self.glance.ended |= tour.over && !was;
        if camera.is_none() {
            self.glance.tour = None;
        }
        camera
    }

    /// The sun to show for the world's own.
    pub(crate) fn tour_sun(&self, sun: f64) -> f64 {
        self.glance.tour.as_ref().map_or(sun, |t| risen(sun, t.sun()))
    }

    /// Up over the yard, from ore to ore, and up again.
    fn plan_tour(&self, eye: Vec3) -> Option<Tour> {
        let (middle, along, side, half) = self.sim.tutorial?.lie();
        let up = |y: f64| Vec3::new(0.0, y, 0.0);
        let end = middle + along * (half + 14.0) + side * 16.0;
        let stop = |view, look, out, rest| Stop { view, look, lift: 0.0, out, rest, shows: None };
        let mut stops = vec![stop(end + up(30.0), middle, RISE, YARD)];
        for (ore, top) in self.ores_in_sight(eye) {
            let from = stops.last().map_or(eye, |s| s.view);
            let goal = top.as_vec3() + Vec3::new(0.5, 0.5, 0.5);
            let away = Vec3::new(from.x - goal.x, 0.0, from.z - goal.z);
            let Some(view) = self.clear_view(goal, away * (1.0 / away.length().max(1.0))) else { continue };
            let out = ((view - from).length() / PACE).clamp(OUT.0, OUT.1);
            stops.push(Stop { lift: self.rise_over(from, view), shows: Some(ore), ..stop(view, goal, out, REST) });
        }
        stops.push(stop(end + up(48.0), middle, LAST, 0.0));
        let now = (eye, eye + self.body().look_dir() * 20.0);
        Some(Tour { stops, at: 0, t: 0.0, since: 0.0, from: None, now, over: false, home: false })
    }

    /// The nearest patch of each ore that lies open to the sky around `eye`, in the order of the block ids.
    fn ores_in_sight(&self, eye: Vec3) -> Vec<(BlockId, IVec3)> {
        let world = &self.sim.world;
        let (cx, cz) = ((eye.x as i32) >> 5, (eye.z as i32) >> 5);
        let mut seeded = Vec::new();
        for x in cx - COLUMNS..=cx + COLUMNS {
            for z in cz - COLUMNS..=cz + COLUMNS {
                world.generator().seed_deposits(x, z, &mut seeded);
            }
        }
        let mut found: Vec<(BlockId, IVec3, f64)> = Vec::new();
        for d in seeded.iter().filter(|d| d.tier() == Tier::Outcrop) {
            let c = d.center;
            let open = |y: &i32| world.get_block(IVec3::new(c.x, *y, c.z)).is_none_or(|b| b == block::AIR);
            let Some(y) = (c.y - 4..=c.y + 8).rev().find(|y| !open(y)) else { continue };
            let top = IVec3::new(c.x, y, c.z);
            let far = (top.as_vec3() - eye).length();
            let sky = || (y + 1..y + SKY).all(|y| open(&y));
            if world.get_block(top) != Some(d.ore()) || far > FARTHEST || !sky() {
                continue;
            }
            match found.iter_mut().find(|f| f.0 == d.ore()) {
                Some(f) if f.2 > far => (f.1, f.2) = (top, far),
                Some(_) => {}
                None => found.push((d.ore(), top, far)),
            }
        }
        crate::math::sort_small_by_key(&mut found, |f| f.0);
        found.into_iter().take(ORES).map(|f| (f.0, f.1)).collect()
    }
}
