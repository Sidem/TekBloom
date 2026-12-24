//! Drawing the elevator's tether (presentation only; the climb is core state: `mod.rs`): the attachments of the anchor's
//! Sculta recipe stacked over it, appended to the frame's instances: the `tether` stretched over the sections built, a
//! `collar` of red lamps at each section's top (they glow, so the tower stands lit at night), and, while a section climbs,
//! a `scaffold` growing with its order and the `climber` car riding on top of it. Lit as open sky, since most of it stands
//! above every loaded cell. To change the look: `tools/sculta/families/elevator_anchor.mjs`.

use crate::block::ELEVATOR_ANCHOR;
use crate::factory::{light_boxes, sculta};
use crate::math::Vec3;
use crate::settlements::{KINDS, STAGE_NAMES};
use crate::world::DAYLIGHT;
use crate::Game;

use super::{Unfit, SECTION_HEIGHT};

/// The anchor's height: the tether starts on its top.
const ANCHOR_TOP: f64 = 2.0;
/// The tether's frame: it always stands the same way, its front to the south.
const AXES: [Vec3; 3] = [Vec3::new(1.0, 0.0, 0.0), Vec3::new(0.0, 1.0, 0.0), Vec3::new(0.0, 0.0, 1.0)];

impl Game {
    /// Where the held anchor is aimed: the town it would stand by, or why it can't stand there; `None` when no anchor
    /// is held and aimed. The core asks `elevator_site` again when it is placed.
    pub(crate) fn anchor_site(&self) -> Option<Result<u16, Unfit>> {
        let (block, anchor, _, _) = self.footprint_ghost()?;
        (block == ELEVATOR_ANCHOR).then(|| self.sim.elevator_site(anchor))
    }

    /// The placement label's line for the held anchor: "Stands by your basalt forge (a city)", or why it can't.
    pub(crate) fn anchor_line(&self) -> Option<(String, bool)> {
        Some(match self.anchor_site()? {
            Ok(i) => {
                let t = &self.sim.settlements.towns[i as usize];
                let kind = KINDS[t.kind as usize].name.to_lowercase();
                (format!("Stands by your {kind} (a {})", STAGE_NAMES[t.built as usize]), true)
            }
            Err(why) => (why.text().to_string(), false),
        })
    }

    /// Appends the tether over the elevator's anchor to the box instances (after they are lit: it lights itself).
    pub(crate) fn write_elevator(&mut self, eye: Vec3) {
        let Some(e) = &self.sim.elevator else { return };
        let from = self.instances.len();
        let base = self.sim.factory.base_middle(e.pos) + Vec3::new(0.0, ANCHOR_TOP, 0.0) - eye;
        let out = &mut self.instances;
        let mut put = |name, up: f64, high: f64| {
            let Some(mesh) = sculta::variant(ELEVATOR_ANCHOR, name, 0) else { return };
            mesh.scaled([1.0, high as f32, 1.0]).push(out, base + Vec3::new(0.0, up, 0.0), AXES, 0);
        };
        let section = f64::from(SECTION_HEIGHT);
        let built = f64::from(e.built) * section;
        if built > 0.0 {
            put("tether", 0.0, built);
            for s in 1..=e.built {
                put("collar", f64::from(s) * section, 1.0);
            }
        }
        if !e.done() && e.progress() > 0.0 {
            let rise = f64::from(e.progress()) * section;
            put("scaffold", built, rise);
            put("climber", built + rise, 1.0);
        }
        light_boxes(&mut self.instances[from..], eye, |_| DAYLIGHT);
    }
}
