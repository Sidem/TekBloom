//! Hand recipes of the Mk2 and Mk3 of the processing machines (crusher to chemical plant; `tiers.rs` holds the
//! earlier families and is full). Each takes the tier below and the kits an upgrade takes: purple for Mk2, gold for
//! Mk3 (`factory/tiers.rs`, `first_kit` 3). Listed at the end of `RECIPES` (`mod.rs`), which is append-only.
//!
//! To add one: a `mk!` line here, its row in `RECIPES` and its item (`item/appended.rs`).

use crate::block::*;
use crate::item::*;

use super::{b, Group, Recipe};

/// `$name` makes `$out` from the tier below and `$n` kits.
macro_rules! mk {
    ($name:ident, $out:expr, $from:expr, $kit:expr, $n:literal, $blurb:literal) => {
        pub const $name: Recipe = Recipe {
            output: $out,
            group: Group::Production,
            count: 1,
            inputs: &[($from, 1), ($kit, $n)],
            blurb: $blurb,
        };
    };
}

mk!(
    CRUSHER_MK2_RECIPE,
    CRUSHER_MK2,
    b(CRUSHER),
    VIOLET_KIT,
    4,
    "Crushes twice as fast as a Mk1 and draws 60 kW. Or upgrade a placed crusher with 4 purple kits."
);
mk!(
    CRUSHER_MK3_RECIPE,
    CRUSHER_MK3,
    CRUSHER_MK2,
    GOLD_KIT,
    4,
    "Crushes three times as fast as a Mk1 and draws 90 kW. Or upgrade a placed crusher with 4 gold kits."
);
mk!(
    WASHER_MK2_RECIPE,
    WASHER_MK2,
    b(WASHER),
    VIOLET_KIT,
    4,
    "Washes twice as fast as a Mk1: 120 kW and twice the water. Or upgrade a placed washer with 4 purple kits."
);
mk!(
    WASHER_MK3_RECIPE,
    WASHER_MK3,
    WASHER_MK2,
    GOLD_KIT,
    4,
    "Washes three times as fast as a Mk1: 180 kW and three times the water. Or upgrade a placed washer with 4 gold \
     kits."
);
mk!(
    ARC_FURNACE_MK2_RECIPE,
    ARC_FURNACE_MK2,
    b(ARC_FURNACE),
    VIOLET_KIT,
    8,
    "Makes silicon twice as fast as a Mk1 and draws 240 kW. Or upgrade a placed arc furnace with 8 purple kits."
);
mk!(
    ARC_FURNACE_MK3_RECIPE,
    ARC_FURNACE_MK3,
    ARC_FURNACE_MK2,
    GOLD_KIT,
    8,
    "Makes silicon three times as fast as a Mk1 and draws 360 kW. Or upgrade a placed arc furnace with 8 gold kits."
);
mk!(
    ELECTROLYTIC_CELL_MK2_RECIPE,
    ELECTROLYTIC_CELL_MK2,
    b(ELECTROLYTIC_CELL),
    VIOLET_KIT,
    8,
    "Smelts aluminium twice as fast as a Mk1 (20 ingots a minute) and draws 600 kW. Or upgrade a placed cell with 8 \
     purple kits."
);
mk!(
    ELECTROLYTIC_CELL_MK3_RECIPE,
    ELECTROLYTIC_CELL_MK3,
    ELECTROLYTIC_CELL_MK2,
    GOLD_KIT,
    8,
    "Smelts aluminium three times as fast as a Mk1 (30 ingots a minute) and draws 900 kW. Or upgrade a placed cell \
     with 8 gold kits."
);
mk!(
    REFINERY_MK2_RECIPE,
    REFINERY_MK2,
    b(REFINERY),
    VIOLET_KIT,
    8,
    "Distils twice as fast as a Mk1 and draws 300 kW. Or upgrade a placed refinery with 8 purple kits."
);
mk!(
    REFINERY_MK3_RECIPE,
    REFINERY_MK3,
    REFINERY_MK2,
    GOLD_KIT,
    8,
    "Distils three times as fast as a Mk1 and draws 450 kW. Or upgrade a placed refinery with 8 gold kits."
);
mk!(
    CRACKER_MK2_RECIPE,
    CRACKER_MK2,
    b(CRACKER),
    VIOLET_KIT,
    8,
    "Cracks heavy oil twice as fast as a Mk1 and draws 180 kW. Or upgrade a placed cracker with 8 purple kits."
);
mk!(
    CRACKER_MK3_RECIPE,
    CRACKER_MK3,
    CRACKER_MK2,
    GOLD_KIT,
    8,
    "Cracks heavy oil three times as fast as a Mk1 and draws 270 kW. Or upgrade a placed cracker with 8 gold kits."
);
mk!(
    CHEMICAL_PLANT_MK2_RECIPE,
    CHEMICAL_PLANT_MK2,
    b(CHEMICAL_PLANT),
    VIOLET_KIT,
    8,
    "Works twice as fast as a Mk1 and draws 240 kW. Or upgrade a placed chemical plant with 8 purple kits."
);
mk!(
    CHEMICAL_PLANT_MK3_RECIPE,
    CHEMICAL_PLANT_MK3,
    CHEMICAL_PLANT_MK2,
    GOLD_KIT,
    8,
    "Works three times as fast as a Mk1 and draws 360 kW. Or upgrade a placed chemical plant with 8 gold kits."
);
