//! Prospecting readings for the host (`web/src/ui/prospect.ts`): the latest scan or core sample as
//! flat records (their layout is in `prospect.rs`), where it was taken, deposit names, and what the scan looks like in the
//! world (`prospect/view.rs`, drawn by `web/src/render/scan-pass.ts`).

use wasm_bindgen::prelude::*;

use crate::block::{self, BlockId};
use crate::deposits::Tier;
use crate::prospect::view::{self, BLOCK_FIELDS, SHAPE_FIELDS, WAVE_SPOKES};
use crate::prospect::{is_advanced, scan_range_of, DRILL_FIELDS, READING_DRILL, READING_SCAN, SCANNERS, SCAN_FIELDS};
use crate::tools::{self, ToolKind};
use crate::Game;

#[wasm_bindgen]
impl Game {
    /// Changes whenever a new reading arrives.
    pub fn prospect_seq(&self) -> u32 {
        self.prospect.seq
    }

    /// Changes with every ping of a scanner, also one that finds what the last did (`G` held).
    pub fn scan_pings(&self) -> u32 {
        self.prospect.pings
    }

    /// Whether the latest scan was an advanced scanner's: true shapes, and `scan_blocks`.
    pub fn scan_detailed(&self) -> bool {
        self.prospect.advanced
    }

    /// Seconds the latest scan stays lit in the world.
    pub fn scan_lit_seconds(&self) -> f32 {
        view::lit_seconds(self.prospect.advanced)
    }

    /// How the deposits of `prospect_records` look in the world, in its order, `scan_shape_fields` numbers each
    /// (layout: `prospect/view.rs`). Reads the ground round each: ask once a reading.
    pub fn scan_shapes(&self) -> Vec<f32> {
        let (p, ore) = (&self.prospect, self.scan_filter());
        if p.kind != READING_SCAN {
            return Vec::new();
        }
        self.scan_shapes_of(|nth| ore == 0 || p.records[nth * SCAN_FIELDS] == ore as i32)
    }

    pub fn scan_shape_fields(&self) -> u32 {
        SHAPE_FIELDS as u32
    }

    /// The ground the scan's wave runs over: heights along `scan_wave_spokes` spokes from the origin to the range.
    pub fn scan_wave(&self) -> Vec<f32> {
        self.scan_wave_ground()
    }

    pub fn scan_wave_spokes(&self) -> u32 {
        WAVE_SPOKES as u32
    }

    /// The blocks left in the `nth` deposit of the scan (a record's last number), `scan_block_fields` numbers each: x, y,
    /// z, open sides. Empty for a basic scanner's scan. May generate chunks: ask once a deposit.
    pub fn scan_blocks(&mut self, nth: usize) -> Vec<i32> {
        self.deposit_blocks(nth)
    }

    pub fn scan_block_fields(&self) -> u32 {
        BLOCK_FIELDS as u32
    }

    /// 1 scan, 2 core sample (0 before the first).
    pub fn prospect_kind(&self) -> u8 {
        self.prospect.kind
    }

    /// The latest reading's records, `prospect_fields` numbers each. A scan read with an ore looked for
    /// (`scan_filter`) keeps only that ore's deposits.
    pub fn prospect_records(&self) -> Vec<i32> {
        let p = &self.prospect;
        match Some(self.scan_filter()).filter(|&ore| ore != 0 && p.kind == READING_SCAN) {
            Some(ore) => {
                p.records.chunks_exact(SCAN_FIELDS).filter(|r| r[0] == ore as i32).flatten().copied().collect()
            }
            None => p.records.clone(),
        }
    }

    /// Whether the scanner `G` works (`device_item`) has the advanced readout (the ore filter on the R key, reserves, the way to
    /// far ground).
    pub fn scanner_advanced(&self) -> bool {
        is_advanced(self.device_item())
    }

    /// The ore the scanner looks for (0 for every ore): the one in the right hand, else an advanced scanner's filter.
    pub fn scan_filter(&self) -> BlockId {
        self.right_hand_ore().or(self.prospect.filter.filter(|_| self.scanner_advanced())).unwrap_or(0)
    }

    pub fn prospect_fields(&self) -> u32 {
        (if self.prospect.kind == READING_DRILL { DRILL_FIELDS } else { SCAN_FIELDS }) as u32
    }

    /// Where the latest reading was taken: the player's feet or the drilled block.
    pub fn prospect_origin(&self) -> Vec<i32> {
        let o = self.prospect.origin;
        vec![o.x, o.y, o.z]
    }

    /// The prospecting device `G` works (`device_item`, usually the left hand's): 0 none, 1 scanner, 2 core drill.
    pub fn held_device(&self) -> u8 {
        match tools::device(self.device_item()) {
            Some(ToolKind::Scanner) => READING_SCAN,
            Some(_) => READING_DRILL,
            None => 0,
        }
    }

    /// The range shown for scanning: the latest scan's, or else the held scanner's.
    pub fn scan_range(&self) -> u32 {
        let held = scan_range_of(self.device_item());
        (if self.prospect.kind == READING_SCAN { self.prospect.range } else { held.unwrap_or(SCANNERS[0].1) }) as u32
    }

    /// The nearest ground that can hold `ore`, as seen from where the latest scan was taken: `[x, z, blocks away]`
    /// (0 blocks: the scan itself stood on it), or empty when this world has none (or no biome ores).
    pub fn ore_bearing(&self, ore: BlockId) -> Vec<i32> {
        self.ore_bearing_of(ore).map(|b| vec![b.x, b.z, b.distance]).unwrap_or_default()
    }

    /// An ore's name, e.g. "Iron".
    pub fn ore_name(&self, ore: BlockId) -> String {
        block::ore_label(ore).to_string()
    }

    /// A deposit's name from its ore and tier, e.g. "Iron vein".
    pub fn deposit_label(&self, ore: BlockId, tier: u8) -> String {
        format!("{} {}", block::ore_label(ore), Tier::from_u8(tier).map_or("deposit", Tier::name))
    }
}
