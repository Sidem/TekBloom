//! The food processors (`FOOD-SYM`, `docs/specs/archive/food.md` section 2) and the Grain Silo. One shape for each source:
//! the raw good in at the back, its Carbs, Fat and Protein products out the front, what goes back to the farm out the
//! right side (the recipe's last output, `food::SORTING`):
//! - `MILL_SPEC` (`block::MILL`, 25 kW): any crop into Flour, Vegetable Oil, Vegetable Protein and Bran.
//! - `DAIRY_SPEC` (`block::DAIRY`, 25 kW): Milk into Cheese, Butter and Whey.
//! - `ABATTOIR_SPEC` (`block::ABATTOIR`, 30 kW): any livestock crate into its meat, Animal Fat and Bone Meal.
//! - `FISH_HOUSE_SPEC` (`block::FISH_HOUSE`, 25 kW): any whole fish into Fish Fillet, Fish Oil and Fishmeal.

use crate::block::{ABATTOIR, DAIRY, FISH_HOUSE, GRAIN_SILO, MILL};
use crate::recipes::Category;

use super::super::footprint::{Footprint, Port, Role, Side, Which};
use super::model::{hull, part, Look, Part};
use super::specs::{Energy, Pick, ProcessSpec, ProcessTier};

const IN_BACK: Port = Port { side: Side::Back, role: Role::In, cell: Which::All };
const IN_LEFT: Port = Port { side: Side::Left, role: Role::In, cell: Which::All };
const IN_RIGHT: Port = Port { side: Side::Right, role: Role::In, cell: Which::All };
const OUT_FRONT: Port = Port { side: Side::Front, role: Role::Out, cell: Which::All };
const SIDE_RIGHT: Port = Port { side: Side::Right, role: Role::Side, cell: Which::All };

/// 2×2×2 electric Mill: any crop in at the back, flour, oil and protein out the front, bran out the right side.
pub(super) const MILL_SPEC: ProcessSpec = ProcessSpec {
    block: MILL,
    categories: &[Category::Milling],
    pick: Pick::ByInput,
    // An input slot for each crop, so a part batch of one never blocks the others on a mixed belt.
    buffers: [crate::farm::crops::CROP_COUNT, 0, 3],
    side: 1,
    tiers: &[ProcessTier { energy: Energy::Electric, speed: 1000, fuel: 0, power: 25 }],
    footprint: Footprint { size: [2, 2, 2], ports: &[IN_BACK, OUT_FRONT, SIDE_RIGHT] },
    verb: "Milling",
    products: "flour, vegetable oil, vegetable protein and bran",
    waiting: "Waiting for wheat, soybeans or potatoes",
    map_colour: 0xc9b48a,
    compute: 0,
    parts: &PARTS,
};

/// 2×2×4 galvanized Grain Silo (`TOWN-FOOD`): stores up to 1,000 t (100,000 items) of a single crop, flour, feed or
/// straw. Takes belts on three sides and feeds belts leading away from its front auger chute.
pub(super) const GRAIN_SILO_SPEC: ProcessSpec = ProcessSpec {
    block: GRAIN_SILO,
    categories: &[],
    pick: Pick::Bulk,
    buffers: [0, 0, 0],
    side: 0,
    tiers: &[ProcessTier { energy: Energy::Recipe, speed: 1000, fuel: 0, power: 0 }],
    footprint: Footprint { size: [2, 2, 4], ports: &[IN_BACK, IN_LEFT, IN_RIGHT, OUT_FRONT] },
    verb: "Storing",
    products: "grain",
    waiting: "",
    map_colour: 0xb6bec6,
    compute: 0,
    parts: &[],
};

/// 2×2×2 electric Dairy creamery: milk in at the back, cheese and butter out the front, whey out the right side.
pub(super) const DAIRY_SPEC: ProcessSpec = ProcessSpec {
    block: DAIRY,
    categories: &[Category::Dairy],
    pick: Pick::ByInput,
    buffers: [1, 0, 2],
    side: 1,
    tiers: &[ProcessTier { energy: Energy::Electric, speed: 1000, fuel: 0, power: 25 }],
    footprint: Footprint { size: [2, 2, 2], ports: &[IN_BACK, OUT_FRONT, SIDE_RIGHT] },
    verb: "Churning",
    products: "cheese, butter and whey",
    waiting: "Waiting for milk",
    map_colour: 0xf4e4a4,
    compute: 0,
    parts: &PARTS,
};

/// 2×2×2 electric Abattoir: any livestock crate in at the back, its meat and animal fat out the front, bone meal out
/// the right side.
pub(super) const ABATTOIR_SPEC: ProcessSpec = ProcessSpec {
    block: ABATTOIR,
    categories: &[Category::Abattoir],
    pick: Pick::ByInput,
    // An input slot for each animal, and an output slot for each meat and the fat, so a mixed herd never blocks it.
    buffers: [crate::stock::species::SPECIES_COUNT, 0, 5],
    side: 1,
    tiers: &[ProcessTier { energy: Energy::Electric, speed: 1000, fuel: 0, power: 30 }],
    footprint: Footprint { size: [2, 2, 2], ports: &[IN_BACK, OUT_FRONT, SIDE_RIGHT] },
    verb: "Processing",
    products: "meat, animal fat and bone meal",
    waiting: "Waiting for livestock crates",
    map_colour: 0xc24a48,
    compute: 0,
    parts: &PARTS,
};

/// 2×2×2 electric Fish House: any whole fish in at the back, fillets and fish oil out the front, fishmeal out the right
/// side.
pub(super) const FISH_HOUSE_SPEC: ProcessSpec = ProcessSpec {
    block: FISH_HOUSE,
    categories: &[Category::Filleting],
    pick: Pick::ByInput,
    // An input slot for each fish, so a part batch of one never blocks the other on a mixed belt.
    buffers: [crate::fish::rod::CAUGHT.len(), 0, 2],
    side: 1,
    tiers: &[ProcessTier { energy: Energy::Electric, speed: 1000, fuel: 0, power: 25 }],
    footprint: Footprint { size: [2, 2, 2], ports: &[IN_BACK, OUT_FRONT, SIDE_RIGHT] },
    verb: "Filleting",
    products: "fish fillet, fish oil and fishmeal",
    waiting: "Waiting for whole fish",
    map_colour: 0x6fa8c4,
    compute: 0,
    parts: &PARTS,
};

/// Their looks are Sculta meshes (`tools/sculta/families`), whose anchors place the display.
const PARTS: [Part; 2] = [hull([1.9, 1.8, 1.9], -0.1), part([0.0, 1.02, 0.0], [0.44; 3], Look::Product)];
