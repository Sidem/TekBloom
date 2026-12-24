//! Icons and loose models of machines drawn from their placed model: each machine in `PLACED` is put in a scratch
//! factory and what it draws there becomes its parts (`factory::shape_of`), so its icon is the machine as the player
//! sees it standing in the world and can never drift from it. A row picks the facing that turns the machine's face to
//! the icon's viewer (who looks from +x and +z, above) and the neighbours a joining piece is shown with (a pipe between
//! two pipes is a straight length), keeping only what stands in its own cell then. A model bigger than a
//! block is scaled down to fit the item cube; every model stands on the cube's floor, centred on its bounds.
//! Built once, on first use. Add a row to give another machine its placed look; a machine whose placed model does not
//! read at hotbar size gets a hand-built icon in `machines.rs` instead.

use std::cell::Cell;
use std::sync::OnceLock;

use super::icon_frame::outline_points;
use super::{Form, Part};
use crate::block::{self, tex, BlockId};
use crate::factory::{sculta, shape_of, tiers, Factory, FACES, INSTANCE_FLOATS};
use crate::item::ItemId;
use crate::math::{IVec3, Vec3};
use crate::world::World;
use crate::worldgen::WorldGen;

/// A machine whose icon is its placed model: the block, the placing facing (a `DIRS` index), and the faces (`FACES`
/// bits) a piece of the same block stands on while it is drawn.
struct Placed {
    block: BlockId,
    facing: u8,
    joined: u8,
}

/// Faces of `FACES` along x (a straight run east to west).
const ALONG_X: u8 = 0b11;

const PLACED: &[Placed] = &[
    Placed { block: block::CRUSHER, facing: 0, joined: 0 },
    Placed { block: block::TOWN_DEPOT, facing: 0, joined: 0 },
    Placed { block: block::CHIP_FAB, facing: 0, joined: 0 },
    Placed { block: block::DATACENTER, facing: 0, joined: 0 },
    Placed { block: block::AI_LAB, facing: 0, joined: 0 },
    Placed { block: block::WEATHER_STATION, facing: 0, joined: 0 },
    Placed { block: block::ACCUMULATOR, facing: 0, joined: 0 },
    Placed { block: block::CRACKER, facing: 0, joined: 0 },
    Placed { block: block::RESEARCH_CENTER, facing: 0, joined: 0 },
    Placed { block: block::ASSEMBLER, facing: 0, joined: 0 },
    Placed { block: block::STORAGE, facing: 0, joined: 0 },
    Placed { block: block::SMELTER, facing: 2, joined: 0 },
    Placed { block: block::QUARRY, facing: 0, joined: 0 },
    Placed { block: block::PIPE, facing: 1, joined: ALONG_X },
    Placed { block: block::OUTLET, facing: 2, joined: 0 },
    Placed { block: block::SENSOR, facing: 0, joined: 0 },
    Placed { block: block::RAIL, facing: 0, joined: 0 },
    Placed { block: block::FIBRE_NODE, facing: 0, joined: 0 },
    Placed { block: block::ELEVATOR_ANCHOR, facing: 0, joined: 0 },
    Placed { block: block::MILL, facing: 0, joined: 0 },
    Placed { block: block::GRAIN_SILO, facing: 0, joined: 0 },
    Placed { block: block::DAIRY, facing: 0, joined: 0 },
    Placed { block: block::ABATTOIR, facing: 0, joined: 0 },
    Placed { block: block::FISH_HOUSE, facing: 0, joined: 0 },
    Placed { block: block::POWER_BREAKER, facing: 0, joined: 0 },
    Placed { block: block::FISHING_PLATFORM, facing: 0, joined: 0 },
    Placed { block: block::STOVE, facing: 0, joined: 0 },
];

thread_local! {
    /// Set while the models are built, so a machine drawing an item's model then (a product display) finds none
    /// instead of waiting on itself.
    static BUILDING: Cell<bool> = const { Cell::new(false) };
}

/// True while `PLACED` models are being built on first use (so `item_models::parts` avoids re-entering its cache).
pub(super) fn is_building() -> bool {
    BUILDING.get()
}

/// Authored factory machine models keep their exact tier, even when a legacy model would share Mk1's icon.
pub(super) fn authored(item: ItemId) -> Option<(BlockId, u8)> {
    let (block, tier) = tiers::placed_by(item).or_else(|| item.places().map(|b| (b, 0)))?;
    crate::factory::machine(block)?;
    sculta::body(block, tier)?;
    Some((block, tier))
}

/// The parts of a placed machine, authored or legacy, else none.
pub(super) fn parts(item: ItemId) -> &'static [Part] {
    static BUILT: OnceLock<Vec<(ItemId, Vec<Part>)>> = OnceLock::new();
    let Some(block) = item.places() else { return &[] };
    let authored_model = authored(item);
    if BUILDING.get() || (authored_model.is_none() && !PLACED.iter().any(|p| p.block == block)) {
        return &[];
    }
    let built = BUILT.get_or_init(|| {
        BUILDING.set(true);
        let world = &mut World::with_generator(WorldGen::new(0), 2);
        let mut all: Vec<_> = PLACED
            .iter()
            .filter(|p| sculta::body(p.block, 0).is_none())
            .map(|p| (ItemId::block(p.block), model(world, p, 0)))
            .collect();
        for id in 0..crate::item::ITEM_COUNT as u16 {
            let item = ItemId(id);
            let Some((block, tier)) = authored(item) else { continue };
            let fallback = Placed { block, facing: 0, joined: 0 };
            let p = PLACED.iter().find(|p| p.block == block).unwrap_or(&fallback);
            all.push((item, model(world, p, tier)));
        }
        BUILDING.set(false);
        all
    });
    let key = if authored_model.is_some() { item } else { ItemId::block(block) };
    built.iter().find(|(i, _)| *i == key).map_or(&[], |(_, parts)| parts.as_slice())
}

/// One machine's parts: placed, drawn from its centre, fitted to the item cube.
fn model(world: &mut World, p: &Placed, tier: u8) -> Vec<Part> {
    let mut f = Factory::default();
    let pos = IVec3::new(0, 64, 0);
    let below = |q: IVec3| q - IVec3::new(0, 1, 0);
    f.place(world, p.block, pos, p.facing, below(pos), tier);
    let around: Vec<IVec3> = (0..6).filter(|&k| p.joined & 1 << k != 0).map(|k| pos + FACES[k]).collect();
    for &q in &around {
        f.place(world, p.block, q, p.facing, below(q), tier);
    }
    f.relink();
    let mut out = Vec::new();
    f.write_instances(&mut out, pos.as_vec3() + Vec3::new(0.5, 0.5, 0.5), 0.0, 64.0);
    // With neighbours, only what stands in the piece's own cell (a joint's flange on its faces included); of a quarry
    // only its station, not the rig over the pit; of a forester its carrier and crane (with its ropes), not the fence.
    let own = |r: &&[f32]| match (p.block, around.is_empty()) {
        (block::QUARRY, _) => r[0].abs() <= 0.45 && r[1] <= 1.0 && r[2].abs() <= 0.45,
        (block::FORESTER, _) => {
            let form = shape_of(r).0;
            matches!(form, Form::Mesh(..)) || r[8] as u16 == tex::WOOL_FLEECE || r[..3].iter().all(|c| c.abs() <= 0.45)
        }
        (_, true) => true,
        _ => r[..3].iter().all(|c| c.abs() <= 0.501),
    };
    let mut parts: Vec<Part> = out
        .chunks_exact(INSTANCE_FLOATS)
        .filter(own)
        .map(|r| {
            let (form, center, yaw, size, tex) = shape_of(r);
            Part { center, size, yaw, tex, form }
        })
        .collect();
    if p.block == block::FORESTER {
        shrink_crane(&mut parts, tier);
    }
    fit(&mut parts);
    back_to_front(parts)
}

/// A forester's crane, several blocks long, shrunk about its pivot until it stands `CRANE_HIGH` over its carrier, so the
/// item shows both.
fn shrink_crane(parts: &mut [Part], tier: u8) {
    const CRANE_HIGH: f32 = 0.75;
    let body = sculta::body(block::FORESTER, tier).map_or(0, |b| b.id);
    // The turret stands on the pivot.
    let Some(turret) = sculta::variant(block::FORESTER, "turret", tier) else { return };
    let Some(at) = parts.iter().find(|p| matches!(p.form, Form::Mesh(id, _) if id == turret.id)) else { return };
    let pivot = [at.center[0], at.center[1] - turret.centre[1] as f32, at.center[2]];
    let high = parts.iter().map(|p| p.center[1]).fold(0.0, f32::max);
    let k = (CRANE_HIGH / high).min(1.0);
    for p in parts.iter_mut() {
        let crane = match p.form {
            Form::Mesh(id, _) => id != body,
            _ => p.tex[0] == tex::WOOL_FLEECE,
        };
        if crane {
            p.center = [0, 1, 2].map(|i| pivot[i] + (p.center[i] - pivot[i]) * k);
            p.size = p.size.map(|s| s * k);
        }
    }
}

/// The parts in the order the icon paints them (it has no depth test): one that lies wholly behind, left of or under
/// another comes before it, seen from +x, +z and above; parts neither way keep the order the machine drew them in.
fn back_to_front(parts: Vec<Part>) -> Vec<Part> {
    const TOUCH: f32 = 1e-3;
    let boxes: Vec<[[f32; 2]; 3]> = parts
        .iter()
        .map(|p| {
            let mut b = [[f32::MAX, f32::MIN]; 3];
            for q in outline_points(p) {
                for k in 0..3 {
                    b[k] = [b[k][0].min(q[k]), b[k][1].max(q[k])];
                }
            }
            b
        })
        .collect();
    let behind = |a: usize, b: usize| (0..3).any(|k| boxes[a][k][1] <= boxes[b][k][0] + TOUCH);
    let before = |a: usize, b: usize| behind(a, b) && !behind(b, a);
    // How many of the parts not yet out each one waits for.
    let n = parts.len();
    let mut waits: Vec<usize> = (0..n).map(|i| (0..n).filter(|&j| before(j, i)).count()).collect();
    let mut left: Vec<usize> = (0..n).collect();
    let mut out = Vec::with_capacity(n);
    while !left.is_empty() {
        // The first that waits for none; in a ring of parts, simply the first.
        let i = left.remove(left.iter().position(|&i| waits[i] == 0).unwrap_or(0));
        left.iter().filter(|&&j| before(i, j)).for_each(|&j| waits[j] = waits[j].saturating_sub(1));
        out.push(parts[i]);
    }
    out
}

/// Scales a model bigger than a block to fit the cube and stands it on the cube's floor, centred across.
fn fit(parts: &mut [Part]) {
    let (mut lo, mut hi) = ([f32::MAX; 3], [f32::MIN; 3]);
    for p in parts.iter() {
        for q in outline_points(p) {
            for k in 0..3 {
                lo[k] = lo[k].min(q[k]);
                hi[k] = hi[k].max(q[k]);
            }
        }
    }
    let span = (0..3).map(|k| hi[k] - lo[k]).fold(1.0f32, f32::max);
    let shift = [-(lo[0] + hi[0]) / 2.0, -0.5 * span - lo[1], -(lo[2] + hi[2]) / 2.0];
    for p in parts.iter_mut() {
        p.center = [0, 1, 2].map(|k| (p.center[k] + shift[k]) / span);
        p.size = p.size.map(|s| s / span);
    }
}
