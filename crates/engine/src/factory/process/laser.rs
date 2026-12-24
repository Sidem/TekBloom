//! The laser blocks (Milestone 11, the Photonics tech): four 1×1×1 processors that carry power or data along a line of
//! sight (`factory/laser.rs` casts the beams and joins the grids). They draw nothing themselves and run no work
//! (`Energy::Beam`); each status says whether a beam links it (`Working`) or not (`NoInput`), set by `aim_beams`.
//!
//! - The emitter shoots out of its front, the side that faces whoever placed it (`factory::laser::emit_dir`).
//! - The receiver takes a beam from any side and joins the power grids of its pole and the emitter's.
//! - The data receiver takes a beam from any side and joins the data grids of the fibre nodes beside it and the emitter.
//! - The mirror turns a beam 90° (`factory::laser::reflect`); its facing picks which diagonal it stands on.
//!
//! To add a longer-range tier: a tier row here and a range per tier in `laser.rs`.

use crate::block::{BlockId, DATA_RECEIVER, LASER_EMITTER, LASER_MIRROR, LASER_RECEIVER};

use super::super::footprint::SINGLE;
use super::{Energy, Pick, ProcessSpec, ProcessTier, Processor, Status};

const fn spec(block: BlockId, verb: &'static str, products: &'static str) -> ProcessSpec {
    ProcessSpec {
        block,
        categories: &[],
        pick: Pick::ByInput,
        buffers: [0, 0, 0],
        side: 0,
        tiers: &[ProcessTier { energy: Energy::Beam, speed: 1000, fuel: 0, power: 0 }],
        footprint: SINGLE,
        verb,
        products,
        waiting: "Idle",
        map_colour: 0xff6a5a,
        compute: 0,
        parts: &[],
    }
}

pub const EMITTER_SPEC: ProcessSpec = spec(LASER_EMITTER, "Beaming", "power");
pub const RECEIVER_SPEC: ProcessSpec = spec(LASER_RECEIVER, "Receiving", "power");
pub const MIRROR_SPEC: ProcessSpec = spec(LASER_MIRROR, "Turning", "beams");
pub const DATA_RECEIVER_SPEC: ProcessSpec = spec(DATA_RECEIVER, "Receiving", "data");

impl Processor {
    /// The status line of a laser block (`None`: another processor).
    pub(super) fn laser_text(&self) -> Option<String> {
        if self.energy() != Energy::Beam {
            return None;
        }
        let on = self.status == Status::Working;
        Some(
            match (self.spec.block, on) {
                (LASER_EMITTER, true) => "Beaming to a receiver",
                (LASER_EMITTER, false) => "No receiver in line",
                (LASER_RECEIVER, true) => "Receiving power from an emitter",
                (DATA_RECEIVER, true) => "Receiving data from an emitter",
                (LASER_MIRROR, true) => "Turning a beam",
                (LASER_MIRROR, false) => "No beam reaches it",
                _ => "No beam",
            }
            .to_string(),
        )
    }
}
