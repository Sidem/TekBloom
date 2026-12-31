//! A new normal world with its opening scene, and the tip, floating prompt and outline that walk the player
//! through it and to the starter patches (`opening.rs`, `opening/miners.rs`); past it, the copper patch for the Go
//! electric tip and the recipe the build menu points at (`first_steps.rs`).

use wasm_bindgen::prelude::*;

use crate::ghost_mode::push_box;
use crate::guide_target::OpenPanel;
use crate::item::ItemId;
use crate::math::{IVec3, Vec3};
use crate::opening::{
    box_spot, miners_on, Panel, Step, PITCH, PROMPT_COAL, PROMPT_COPPER, PROMPT_DRAG, PROMPT_ENTER, PROMPT_IRON,
    PROMPT_NONE, PROMPT_OPEN, PROMPT_RIGHT_CLICK, STEPS,
};
use crate::worldgen::WorldGen;
use crate::Game;

const UP: IVec3 = IVec3::new(0, 1, 0);

/// The gap's outline colour (the cyan of ghosts).
const GAP_CYAN: i32 = 0x4cc9f0;
/// The floating prompt hangs this far above the middle of its cell, and shows within this many blocks.
const PROMPT_LIFT: f64 = 0.35;
const PROMPT_RANGE: f64 = 24.0;
/// A starter patch's prompt shows from farther: the patches lie a walk away (`worldgen/strata.rs`, `STARTERS_V4`).
const PATCH_RANGE: f64 = 160.0;

/// A patch this far off is worth running to.
const RUN_RANGE: f64 = 16.0;

fn is_patch(kind: u8) -> bool {
    kind == PROMPT_COAL || kind == PROMPT_IRON || kind == PROMPT_COPPER
}

#[wasm_bindgen]
impl Game {
    /// A new normal world: the opening scene stands in front of the player, who looks at it.
    pub fn new_normal(seed: u32, view_radius: u32) -> Game {
        let mut game = Game::with_generator(WorldGen::new(seed), view_radius);
        let yaw = game.sim.build_opening();
        if let Some(Some(body)) = game.bodies.get_mut(game.local.0 as usize) {
            (body.yaw, body.pitch) = (yaw, PITCH);
        }
        game
    }

    /// What the opening scene asks of the local player now: 0 nothing (done, or no scene), else a step
    /// for `opening_text`. Cheap enough for every frame.
    pub fn opening_step(&self) -> u32 {
        if let Some(step) = self.tutorial_step() {
            return step;
        }
        let step = self.opening_now();
        STEPS.iter().position(|&s| s == step).map_or(0, |i| i as u32)
    }

    /// The tip for an `opening_step`; adapts `Step::Craft` to live inventory/craft-queue stock and appends live
    /// distance/bearing when walking to a starter patch.
    pub fn opening_text(&self, step: u32) -> String {
        if let Some(text) = self.tutorial_text() {
            return if self.opening_now() == Step::Select { self.select_text() } else { text };
        }
        let Some(&s) = STEPS.get(step as usize) else { return String::new() };
        if s == Step::Select {
            return self.select_text();
        }
        if let Some(panel) = self.panel_kind() {
            if matches!(s, Step::Craft | Step::CraftIron) && self.miner_craft_queued() {
                return "*Watch it being made:* ingots become plates and rods, and those become the Burner Miner. \
                        Then close this with [E]."
                    .to_string();
            }
            if self.short_of_ingots(s) {
                return if panel == Panel::Box && self.open_panel.map(|p| p.at) == self.ingot_box() {
                    "*Press Take all:* these ingots pay for the Burner Miner. Then close the box with [E]."
                } else {
                    "*Not enough iron yet:* close this with [E] and fetch the ingots from the box at the end of the line."
                }
                .to_string();
            }
            return match s.in_panel(panel) {
                Some(text) => text.to_string(),
                None if s == Step::Craft => format!("{} (Close this with [E] first.)", self.craft_opening_text()),
                None => format!("{} (Close this with [E] first.)", s.text()),
            };
        }
        let mut text = match s {
            Step::Craft => self.craft_opening_text(),
            Step::CraftIron => {
                if self.miner_craft_queued() {
                    "*Crafting your second Burner Miner…* Head toward the iron patch once it finishes.".to_string()
                } else if self.short_of_ingots(s) {
                    "*Another Burner Miner, for iron:* fetch the ingots from the box at the end of the line. They pay \
                     for a second one."
                        .to_string()
                } else {
                    s.text().to_string()
                }
            }
            Step::BoxCoal if self.holds_box() => {
                "*Catch the coal:* a miner stops when it is full, so give it a box to \
                 fill. [Right-click] the outline beside the miner with the *Storage Box* in hand."
                    .to_string()
            }
            Step::PlaceCoal => {
                let mut t = s.text().to_string();
                if self.starter_source_empty() {
                    t += " Take the empty starter box (hold [Left mouse]) before you leave to save a trip back.";
                }
                t
            }
            _ => s.text().to_string(),
        };
        if let Some((cell, _)) = self.scene_marker(s).filter(|m| self.is_walk(s, m.0, m.1)) {
            text += &self.bearing(cell);
            if s == Step::PlaceCoal && (cell.as_vec3() - self.body().pos).length() > RUN_RANGE {
                text += " Hold [Shift] to run."; // the first long walk
            }
        }
        text
    }

    /// Whether the opening scene's line runs again (its gap belt is back and faces the line's way), so the
    /// host can cheer the moment it starts.
    pub fn opening_runs(&self) -> bool {
        self.sim.opening.is_some_and(|o| self.sim.factory.placed_as(o.gap).is_some_and(|(dir, _)| dir == o.run()))
    }

    /// The floating prompt over the scene this frame: the camera-relative point it hangs at and what it shows
    /// (`opening::PROMPT_*`), or nothing.
    pub fn opening_marker(&self) -> Vec<f32> {
        self.opening_prompt().map_or_else(Vec::new, |(cell, kind)| self.float_prompt(cell, kind))
    }

    /// The floating prompt for the active quest or main tip, as `opening_marker`.
    pub fn hint_marker(&self) -> Vec<f32> {
        if self.scene_step() == Step::Done {
            if let Some(goal) = self.quest_now().and_then(|q| q.goal) {
                return self.prompt_within(goal.at, goal.prompt, PATCH_RANGE);
            }
        }
        // Without a quest's own place: the copper patch of the Go electric tip.
        self.guide_goal().map_or_else(Vec::new, |(cell, _)| self.float_prompt(cell, PROMPT_COPPER))
    }

    /// The items the build menu makes glow (their tab and tiles) because the guide asks for one of them now.
    pub fn guide_craft(&self) -> Vec<u16> {
        self.guide_craft_items().iter().map(|id| id.0).collect()
    }

    /// Which panel the host has open (a name of `Panel::from_name`, or "" for none) and the box or
    /// machine it shows, so tips and the ring follow it.
    pub fn set_open_panel(&mut self, kind: &str, x: i32, y: i32, z: i32) {
        self.panel_changed(Panel::from_name(kind).map(|kind| OpenPanel { kind, at: IVec3::new(x, y, z) }));
    }

    /// What the host rings on screen now, as the `data-guide` its element carries (`guide_target::TARGET_*`:argument), or
    /// nothing.
    pub fn guide_target(&self) -> String {
        self.guide_target_now().map_or_else(String::new, |(kind, arg)| format!("{kind}:{arg}"))
    }
}

impl Game {
    /// Whether the player already has a box to put beside the first miner, from the line or their own.
    fn holds_box(&self) -> bool {
        self.inventory().count(crate::block::STORAGE.into()) > 0
    }

    /// True if the local player currently has a Burner Miner queued in their hand-craft queue.
    pub(crate) fn miner_craft_queued(&self) -> bool {
        self.sim
            .player(self.local)
            .is_some_and(|p| p.crafts.orders.iter().any(|o| o.output() == crate::block::COAL_MINER.into()))
    }

    /// True if the opening line's source box still stands and has emptied its ore down the belt.
    fn starter_source_empty(&self) -> bool {
        let Some(o) = self.sim.opening else { return false };
        self.sim.factory.box_slots(o.source).is_some_and(|slots| slots.iter().all(|s| s.is_empty()))
    }

    /// How many of `item` the pack pays for by hand, parts included.
    pub(crate) fn affordable(&self, item: ItemId) -> u32 {
        let recipe = crate::recipes::RECIPES.iter().position(|r| r.output == item);
        recipe.map_or(0, |r| {
            let half = self.sim.settlements.gear_works();
            crate::crafting::max_times(self.inventory(), &self.sim.factory.research, half, r as u16)
        })
    }

    /// Whether `step` asks for a Burner Miner the pack can't pay for: first back to the line's box for ingots.
    pub(crate) fn short_of_ingots(&self, step: Step) -> bool {
        matches!(step, Step::Craft | Step::CraftIron)
            && !self.miner_craft_queued()
            && self.affordable(crate::block::COAL_MINER.into()) == 0
    }

    /// The line's last box, while it holds ingots to fetch.
    fn ingot_box(&self) -> Option<IVec3> {
        let out = self.sim.opening?.out;
        (self.sim.factory.box_count(out, crate::item::IRON_INGOT) > 0).then_some(out)
    }

    /// Live wording for `Step::Craft`: updates immediately once queued, and distinguishes enough for 1 vs. 2 miners.
    pub(crate) fn craft_opening_text(&self) -> String {
        if self.miner_craft_queued() {
            return if self.starter_source_empty() {
                "*Crafting Burner Miner…* Grab the empty starter box (hold [Left mouse]) while it finishes, then \
                 head to the coal patch."
                    .to_string()
            } else {
                "*Crafting Burner Miner…* Once it finishes, walk to the coal patch and set it on a coal block."
                    .to_string()
            };
        }
        let times = self.affordable(crate::block::COAL_MINER.into());
        if times >= 2 {
            Step::Craft.text().to_string()
        } else if times == 1 {
            "*Build a Burner Miner:* press [E], open the glowing *Production* tab and click *Burner Miner* (runs on \
             fuel · mines any ore). Build one now. The line is making iron for the second."
                .to_string()
        } else {
            "*Build a Burner Miner:* take the iron ingots and stone from the furnace's box, then press [E] and craft \
             a *Burner Miner* in the glowing *Production* tab."
                .to_string()
        }
    }

    /// The gap's outline while the belt is still to be put back, the patch's top block while a coal miner is to
    /// be set on it, and the cell beside the coal miner its box goes in (`placement_box`).
    pub(crate) fn opening_boxes(&self) -> Vec<i32> {
        if let Some(boxes) = self.tutorial_boxes() {
            return boxes;
        }
        let mut out = Vec::new();
        let Some(o) = self.sim.opening else { return out };
        match (self.scene_step(), self.opening_prompt()) {
            (Step::Pick | Step::Collect | Step::Place, _) => push_box(&mut out, &[o.gap], GAP_CYAN),
            (Step::PlaceCoal | Step::PlaceIron, Some((cell, _))) => push_box(&mut out, &[cell], GAP_CYAN),
            (Step::BoxCoal, Some((ground, PROMPT_RIGHT_CLICK))) => push_box(&mut out, &[ground + UP], GAP_CYAN),
            _ => {}
        }
        out
    }

    /// `Opening::marker` for this player: with a box in the pack nobody needs to fetch the line's first.
    pub(crate) fn scene_marker(&self, step: Step) -> Option<(IVec3, u8)> {
        if step == Step::BoxCoal && self.holds_box() {
            return miners_on(&self.sim.factory, crate::block::COAL_ORE).map(|m| (m.pos, PROMPT_RIGHT_CLICK));
        }
        if self.short_of_ingots(step) {
            return self.ingot_box().map(|out| (out, PROMPT_OPEN));
        }
        self.sim.opening?.marker(step, &self.sim.factory)
    }

    /// Whether the way to `cell` is worth a bearing in the words: the box for the coal miner only from some way off.
    fn is_walk(&self, step: Step, cell: IVec3, kind: u8) -> bool {
        let near = (cell.as_vec3() - self.body().pos).length() < RUN_RANGE / 2.0;
        self.lies_far(cell, kind) && !(step == Step::BoxCoal && near)
    }

    /// Whether a prompt over `cell` shows from afar: a patch, a box of the line to walk back to, or the way back to the
    /// coal miner with it.
    fn lies_far(&self, cell: IVec3, kind: u8) -> bool {
        let line = |o: crate::opening::Opening| {
            let back = self.scene_step() == Step::BoxCoal;
            back || cell == o.source || cell == o.out && matches!(self.scene_step(), Step::Craft | Step::CraftIron)
        };
        is_patch(kind) || kind == PROMPT_ENTER || !self.is_tutorial() && self.sim.opening.is_some_and(line)
    }

    /// The opening's prompt: `scene_marker`, but the box for the coal miner is set on the ground beside it.
    pub(crate) fn opening_prompt(&self) -> Option<(IVec3, u8)> {
        if self.is_tutorial() {
            let places = |kind| matches!(kind, PROMPT_RIGHT_CLICK | PROMPT_DRAG);
            return self.tutorial_prompt().filter(|p| !places(p.1) || self.opening_now() != Step::Select);
        }
        let step = self.scene_step();
        let (cell, kind) = self.scene_marker(step)?;
        if kind == PROMPT_RIGHT_CLICK && self.opening_now() == Step::Select {
            return None; // nothing in hand to place yet
        }
        if step == Step::BoxCoal && kind == PROMPT_RIGHT_CLICK {
            return box_spot(&self.sim.world, cell).map(|c| (c - UP, kind));
        }
        Some((cell, kind))
    }

    /// A floating prompt over `cell`: the camera-relative point and the kind, or nothing when it is too far to show.
    fn float_prompt(&self, cell: IVec3, kind: u8) -> Vec<f32> {
        self.prompt_within(cell, kind, if self.lies_far(cell, kind) { PATCH_RANGE } else { PROMPT_RANGE })
    }

    fn prompt_within(&self, cell: IVec3, kind: u8, range: f64) -> Vec<f32> {
        let at = cell.as_vec3() + Vec3::new(0.5, 0.5 + PROMPT_LIFT, 0.5) - self.render_eye;
        if at.length() > range || kind == PROMPT_NONE {
            return Vec::new();
        }
        vec![at.x as f32, at.y as f32, at.z as f32, kind as f32]
    }
}
