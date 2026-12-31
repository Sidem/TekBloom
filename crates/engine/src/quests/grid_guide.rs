//! The way to the first electric grid, step by step (quests `FIRST_GRID_GATHER_ID` and `FIRST_GRID_CRAFT_ID`): what to do
//! next, where, and what to take in hand for it, always as one `Next`, so the card, the marker and the map can't disagree.
//!
//! Invariants: read-only. A step only asks for what the player can do now: ore still in a miner is "collect", not
//! "smelt"; what has to be waited for (digging, melting, a craft under way) is said last, when nothing else is left to do.
//! To change a step: its arm in `gather` or `build`.

use crate::block::{
    BlockId, COAL_MINER, COAL_ORE, COPPER_ORE, GENERATOR, IRON_ORE, LOG, MINER, POLE, SMELTER, STONE, STORAGE,
};
use crate::factory::{CoalMinerView, Kind};
use crate::item::{self, ItemId};
use crate::math::IVec3;
use crate::opening::{PROMPT_COPPER, PROMPT_HOLD_LEFT, PROMPT_IRON, PROMPT_NONE, PROMPT_WIRE};

use super::eval::{can_craft_item, EvalContext};
use super::guide::{being_made, coal_from_box, take_in_hand, Goal, Next};
use super::PipelineSnap;

/// A smelter this near is worth a stop with whatever ore is in the pack.
const BESIDE: i32 = 10;

/// One metal of the grid: how far its ore got.
struct Metal {
    ore: BlockId,
    name: &'static str,
    prompt: u8,
    patch: Option<IVec3>,
    /// Ingots still missing, counting no ore.
    short: u32,
    /// Ore in the pack, in smelters, and in miners, boxes and on belts.
    pack: u32,
    melting: u32,
    waiting: u32,
}

impl Metal {
    fn new(ctx: &EvalContext<'_>, pipe: Option<&PipelineSnap>, ore: BlockId) -> Metal {
        let item = ItemId::block(ore);
        let melting = ctx.factory.in_smelters(item);
        let (name, prompt, patch) = if ore == IRON_ORE {
            ("Iron", PROMPT_IRON, ctx.opening.and_then(|o| o.iron))
        } else {
            ("Copper", PROMPT_COPPER, ctx.copper_patch)
        };
        Metal {
            ore,
            name,
            prompt,
            patch,
            short: pipe.map_or(0, |p| p.goal.saturating_sub(p.ready_to_craft())),
            pack: ctx.inv.count(item),
            melting,
            waiting: ctx.remote(item).saturating_sub(melting),
        }
    }

    /// Ore still to be brought from somewhere.
    fn to_fetch(&self) -> u32 {
        self.short.saturating_sub(self.pack + self.melting)
    }

    /// Ore nothing holds yet: it is still in the ground.
    fn to_dig(&self) -> u32 {
        self.to_fetch().saturating_sub(self.waiting)
    }

    /// The burner miner on this ore, one that burns first.
    fn miner(&self, ctx: &EvalContext<'_>) -> Option<CoalMinerView> {
        ctx.factory.coal_miners().filter(|m| m.ore == ItemId::block(self.ore)).max_by_key(|m| m.burns)
    }
}

/// Quest `FIRST_GRID_GATHER_ID`, and whatever `build` still lacks: ore, ingots, stone and wood into the pack.
pub(super) fn gather(ctx: &EvalContext<'_>, pipes: &[PipelineSnap]) -> Next {
    let f = ctx.factory;
    if let Some(at) = f.smelter_needing_fuel() {
        return if ctx.inv.count(COAL_ORE.into()) > 0 {
            Next::at("Refuel the *Smelter* with coal so your ore keeps melting", Goal::open(at, SMELTER))
        } else {
            coal_from_box(ctx, "The *Smelter* is out of fuel: take *Coal* from your coal box")
        };
    }
    let (iron, copper) = (Metal::new(ctx, pipes.first(), IRON_ORE), Metal::new(ctx, pipes.get(1), COPPER_ORE));
    let metals = [&iron, &copper];
    if let Some(next) = metals.iter().find_map(|m| bring(ctx, m)) {
        return next;
    }
    if let Some(next) = dig(ctx, &iron, &copper).or_else(|| dig(ctx, &copper, &iron)) {
        return next;
    }
    let missing = |i: usize| pipes.get(i).map_or(0, |p| p.goal.saturating_sub(p.total()));
    if missing(2) > 0 {
        let pit = ctx.opening.zip(ctx.world).and_then(|(o, w)| o.pit_stone(w));
        return Next {
            act: format!("Mine {} *Stone* for the Coal Generator", missing(2)),
            hint: if pit.is_some() {
                "It lies bare beside the line. Dig where the mark is, and a step stays to walk out on.".to_string()
            } else {
                "Stone lies under the dirt. Dig in steps, so you can walk out again.".to_string()
            },
            goal: pit.map(|at| Goal { at, block: STONE, prompt: PROMPT_HOLD_LEFT }),
            ..Next::default()
        };
    }
    if missing(3) > 0 {
        return Next::new("Chop a tree for wood (it makes the sticks for 2 Power Poles)");
    }
    if let Some(next) = metals.iter().find_map(|m| wait_for(ctx, m)) {
        return next;
    }
    collect(pipes, ctx)
        .unwrap_or_else(|| Next::new("Materials ready in your backpack: press [E] to craft your first grid"))
}

/// Ore on its way to the smelter: from where it waits into the pack, from the pack into the fire.
fn bring(ctx: &EvalContext<'_>, m: &Metal) -> Option<Next> {
    if m.short <= m.melting {
        return None; // enough is on its way: ore left over from the miner is no errand
    }
    let near = |at: &IVec3| (*at - ctx.player_pos).x.abs().max((*at - ctx.player_pos).z.abs()) <= BESIDE;
    if m.pack > 0 && (m.to_fetch() == 0 || ctx.factory.smelter_near(ctx.player_pos).as_ref().is_some_and(near)) {
        return melt(ctx, m);
    }
    if m.to_fetch() == 0 || m.waiting < m.to_fetch() {
        return None;
    }
    let ore = ItemId::block(m.ore);
    let (at, label) = ctx.factory.remote_source_for(ore, ctx.player_pos, ctx.opening.map(|o| o.out))?;
    let (from, block) = source(label);
    let act = format!("Collect the *{}* from your {from}", item::name(ore));
    Some(Next { hint: "Then put it in the Smelter.".to_string(), ..Next::at(&act, Goal::open(at, block)) })
}

fn melt(ctx: &EvalContext<'_>, m: &Metal) -> Option<Next> {
    let at = ctx.factory.smelter_near(ctx.player_pos)?;
    let ore = ItemId::block(m.ore);
    if !ctx.factory.wants(at, ore) {
        // It melts one kind of ore at a time.
        let words = "The *Smelter* is still melting what is in it: wait a moment";
        return Some(Next::at(words, Goal { at, block: SMELTER, prompt: PROMPT_NONE }));
    }
    let act = format!("Put your {} *{}* in the *Smelter*", m.pack, item::name(ore));
    Some(Next { put: Some(ore), ..Next::at(&act, Goal::open(at, SMELTER)) })
}

/// Something has to dig what is still in the ground: a burner miner on the ore, with a fire in it.
fn dig(ctx: &EvalContext<'_>, m: &Metal, other: &Metal) -> Option<Next> {
    let f = ctx.factory;
    if m.to_dig() == 0 || f.has_electric_miner_on(m.ore) {
        return None;
    }
    if let Some(miner) = m.miner(ctx) {
        if miner.burns {
            return None; // it digs; `wait_for` says so once nothing else is left
        }
        return Some(if ctx.inv.count(COAL_ORE.into()) > 0 {
            let act = format!("Your Burner Miner on *{}* has no fuel: [Right-click] it and put coal in", m.name);
            Next::at(&act, Goal::open(miner.pos, COAL_MINER))
        } else {
            coal_from_box(ctx, &format!("Your Burner Miner on {} has no fuel: take *Coal* from your coal box", m.name))
        });
    }
    let patch = m.patch.map(|at| Goal { at, block: m.ore, prompt: m.prompt });
    if ctx.inv.count(COAL_MINER.into()) > 0 {
        if ctx.inv.count(COAL_ORE.into()) == 0 && f.coal_stock_pos().is_some() {
            return Some(coal_from_box(ctx, "Take *Coal* along for your Burner Miner: it is in your coal box"));
        }
        let act = format!("Set your *Burner Miner* on *{}*: [Right-click] the ore", m.name);
        return Some(place(ctx, COAL_MINER, Next { goal: patch, ..Next::new(&act) }));
    }
    if ctx.crafting.contains(&COAL_MINER.into()) {
        return Some(being_made(COAL_MINER.into()));
    }
    if let Some(busy) = other.miner(ctx) {
        // The only one that could move still digs what the grid needs as well: stone and wood come first.
        if other.to_dig() > 0 {
            return None;
        }
        let act = format!("Move a *Burner Miner* to {}: hold [Left mouse] on the one on {}", m.name, other.name);
        return Some(Next {
            hint: "Or craft another one. Digging by hand wastes most of each ore block.".to_string(),
            ..Next::at(&act, Goal { at: busy.pos, block: COAL_MINER, prompt: PROMPT_HOLD_LEFT })
        });
    }
    let hint = "A *Burner Miner* digs it for you: craft one in [E]. By hand most of each block is lost.".to_string();
    let act = format!("Get {} more *{}*", m.to_dig(), item::name(m.ore.into()));
    Some(Next { act, hint, goal: patch, ..Next::default() })
}

/// Nothing left to do for this metal but to wait, and where.
fn wait_for(ctx: &EvalContext<'_>, m: &Metal) -> Option<Next> {
    if m.short == 0 {
        return None;
    }
    if m.pack > 0 && m.short > m.melting {
        return melt(ctx, m);
    }
    let ore = item::name(m.ore.into());
    if m.to_dig() > 0 {
        let act = format!("Your miner is digging *{ore}*: {} of {}", m.waiting, m.to_fetch());
        let goal = m.miner(ctx).map(|b| Goal { at: b.pos, block: COAL_MINER, prompt: PROMPT_NONE });
        return Some(Next { goal, ..Next::new(&act) });
    }
    let at = ctx.factory.smelter_near(ctx.player_pos)?;
    let act = format!("The *Smelter* is melting your {ore}: {} to go", m.melting.min(m.short));
    Some(Next::at(&act, Goal { at, block: SMELTER, prompt: PROMPT_NONE }))
}

/// Finished materials that lie somewhere else than in the pack.
fn collect(pipes: &[PipelineSnap], ctx: &EvalContext<'_>) -> Option<Next> {
    let p = pipes.iter().find(|p| p.remote_ready > 0 && p.backpack_ready < p.goal)?;
    let what = item::name(if p.ingot_item != ItemId::NONE { p.ingot_item } else { p.raw_item });
    Some(match p.remote_pos {
        Some(at) => {
            let (from, block) = source(p.remote_label);
            Next::at(&format!("Collect the *{what}* from the {from}"), Goal::open(at, block))
        }
        None => Next {
            goal: ctx.opening.map(|o| Goal { at: o.out, block: STORAGE, prompt: PROMPT_NONE }),
            ..Next::new(&format!("Your *{what}* ride the belt to the box"))
        },
    })
}

/// How a card names what `Factory::remote_source_for` found, and the block that stands there.
fn source(label: &'static str) -> (&'static str, BlockId) {
    match label {
        "miner" => ("Burner Miner", COAL_MINER),
        "smelter" => ("Smelter", SMELTER),
        "output box" => ("box at the end of the line", STORAGE),
        _ => ("storage box", STORAGE),
    }
}

/// `next`, or first to take in hand what it sets down once its place is near.
fn place(ctx: &EvalContext<'_>, what: BlockId, next: Next) -> Next {
    take_in_hand(ctx, what.into(), next.goal).unwrap_or(next)
}

/// What the grid still lacks: being made, craftable, or first its materials.
fn make(ctx: &EvalContext<'_>, pipes: &[PipelineSnap], what: BlockId, words: &str) -> Next {
    if ctx.crafting.contains(&what.into()) {
        being_made(what.into())
    } else if can_craft_item(ctx, what.into()) {
        Next::new(words)
    } else {
        gather(ctx, pipes)
    }
}

/// Quest `FIRST_GRID_CRAFT_ID`: generator, coal, pole, wire, miner, wire. `pipes` are those of the materials.
pub(super) fn build(ctx: &EvalContext<'_>, pipes: &[PipelineSnap]) -> Next {
    let (f, inv) = (ctx.factory, ctx.inv);
    let copper = ctx.copper_patch.map(|at| Goal { at, block: COPPER_ORE, prompt: PROMPT_COPPER });
    if f.count(Kind::Generator) == 0 {
        if inv.count(GENERATOR.into()) == 0 {
            return make(ctx, pipes, GENERATOR, "Press [E] and craft a *Coal Generator* (glowing in Power)");
        }
        let next = Next::new("Place your *Coal Generator* on the ground beside the Copper: [Right-click]");
        let hint = "A pole then reaches both the generator and your first electric miner.".to_string();
        return place(ctx, GENERATOR, Next { goal: copper, hint, ..next });
    }
    if !f.any_generator_fueled() {
        if inv.count(COAL_ORE.into()) + inv.count_like(LOG.into()) == 0 {
            return coal_from_box(ctx, "The generator needs fuel: take *Coal* from your coal box");
        }
        let next = Next::new("[Right-click] your *Coal Generator* and add coal (or logs)");
        return Next { goal: f.cold_generator().map(|at| Goal::open(at, GENERATOR)), ..next };
    }
    let generator = f.unwired_generator();
    if f.count(Kind::Pole) == 0 {
        if inv.count(POLE.into()) == 0 {
            return make(ctx, pipes, POLE, "Press [E] and craft 2 *Power Poles* (glowing in Power)");
        }
        let next = Next::new("Place a *Power Pole* within 5 blocks of the Coal Generator: [Right-click] the ground");
        let goal = generator.map(|at| Goal { at, block: GENERATOR, prompt: PROMPT_NONE });
        return place(ctx, POLE, Next { goal, ..next });
    }
    if !f.any_generator_wired() {
        return wire(ctx, generator, GENERATOR);
    }
    if f.electric_miners() == 0 {
        if inv.count(MINER.into()) == 0 {
            return make(ctx, pipes, MINER, "Press [E] and craft a *Miner Mk1* (glowing in Production)");
        }
        let next = Next::new("Place your *Miner Mk1* on Copper within 5 blocks of a pole: [Right-click] the ore");
        let hint = "Any ore will do. Copper pays for more of the grid.".to_string();
        return place(ctx, MINER, Next { goal: copper, hint, ..next });
    }
    if !f.any_electric_miner_powered() {
        return wire(ctx, f.unwired_miner(), MINER);
    }
    Next::new("First powered grid is running!")
}

/// The two ends of a wire from a pole to the machine at `to`: free hands, the pole, the machine.
fn wire(ctx: &EvalContext<'_>, to: Option<IVec3>, machine: BlockId) -> Next {
    let (f, name) = (ctx.factory, item::name(machine.into()));
    if ctx.hands_full {
        let next = Next::new("*Free your hands first:* press [0]. Wires are pulled with empty hands");
        return Next { hold: Some(ItemId::NONE), ..next };
    }
    let end = |at: IVec3, block| Goal { at, block, prompt: PROMPT_WIRE };
    if ctx.selected_pole.is_some() {
        let hint = "The pole is picked already, no need to click it again.".to_string();
        let next = Next::new(&format!("Aim at the *{name}* and [Right-click] to connect it"));
        return Next { goal: to.map(|at| end(at, machine)), hint, ..next };
    }
    let pole = f.pole_near(to.unwrap_or(ctx.player_pos)).map(|at| end(at, POLE));
    Next { goal: pole, ..Next::new(&format!("[Right-click] your *Power Pole*, then [Right-click] the *{name}*")) }
}
