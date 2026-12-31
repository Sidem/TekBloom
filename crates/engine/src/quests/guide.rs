//! What the player should do next for any quest (`quests/`): one `Next` with the words, the place and the thing to take in
//! hand, so the HUD card, floating prompt, minimap/world map and Home resume card point at the same action. Also which
//! recipe the build menu makes glow. The first electric grid's steps are in `grid_guide.rs`.
//!
//! Invariants: read-only; words and place are always decided together. Markup in the words: `*highlight*`, `[key]`.
//! To extend: an arm in `quest_next` for a new quest id.

use crate::block::{
    BlockId, BED, COAL_ORE, COPPER_ORE, GENERATOR, IRON_ORE, LAB, LOG, MINER, PLANKS, POLE, QUARRY, SMELTER, STORAGE,
    TORCH,
};
use crate::factory::Kind;
use crate::inventory::{HOTBAR_SLOTS, NO_SLOT};
use crate::item::{self, ItemId, RED_PACK, SCANNER, STICK};
use crate::math::IVec3;
use crate::opening::{PROMPT_BED, PROMPT_COAL, PROMPT_COPPER, PROMPT_IRON, PROMPT_OPEN};

use super::defs::{BED_QUEST_ID, FIRST_GRID_CRAFT_ID, FIRST_GRID_GATHER_ID, TORCH_QUEST_ID};
use super::eval::{can_craft_item, EvalContext};
use super::{grid_guide, ObjectiveSnap, PipelineSnap};

/// How near a place the player is asked to take the thing for it in hand; farther off they are still walking.
const HAND_RANGE: i32 = 12;
/// This near the bed they are told to wait for the dark, not to follow the lights.
const BED_RANGE: i32 = 6;

/// Where a quest sends the player.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub struct Goal {
    pub at: IVec3,
    /// The ore or block there, for the map's flag and the card's bearing.
    pub block: BlockId,
    /// What floats over it (`opening::PROMPT_*`; `PROMPT_NONE` when there is nothing to press).
    pub prompt: u8,
}

impl Goal {
    pub(super) fn open(at: IVec3, block: BlockId) -> Goal {
        Goal { at, block, prompt: PROMPT_OPEN }
    }
}

/// The next action of a quest.
#[derive(Default)]
pub(super) struct Next {
    pub act: String,
    pub hint: String,
    pub goal: Option<Goal>,
    /// What to take in hand before anything else; `ItemId::NONE` for empty hands.
    pub hold: Option<ItemId>,
    /// What to put into the machine at `goal`.
    pub put: Option<ItemId>,
}

impl Next {
    pub(super) fn new(act: &str) -> Next {
        Next { act: act.to_string(), ..Next::default() }
    }

    pub(super) fn at(act: &str, goal: Goal) -> Next {
        Next { goal: Some(goal), ..Next::new(act) }
    }
}

/// "Take it in hand" for `item`, when it is in the pack but not held and `goal` is near (or nowhere in particular).
pub(super) fn take_in_hand(ctx: &EvalContext<'_>, item: ItemId, goal: Option<Goal>) -> Option<Next> {
    if goal.is_some_and(|g| far(ctx, g.at) > HAND_RANGE) {
        return None;
    }
    let inv = ctx.inv;
    if inv.selected != NO_SLOT && inv.selected_stack().count > 0 && inv.selected_stack().item == item {
        return None;
    }
    let slot = inv.open().iter().position(|s| s.count > 0 && s.item == item)?;
    let name = item::name(item);
    let act = if slot < HOTBAR_SLOTS {
        format!("*Take it in hand:* press [{}] to select the *{name}*", slot + 1)
    } else {
        format!("*Your {name} is in the backpack:* press [E] to open it")
    };
    Some(Next { act, goal, hold: Some(item), ..Next::default() })
}

/// How far the player is from `at` over the ground, in blocks.
fn far(ctx: &EvalContext<'_>, at: IVec3) -> i32 {
    let d = at - ctx.player_pos;
    d.x.abs().max(d.z.abs())
}

pub(super) fn being_made(item: ItemId) -> Next {
    Next::new(&format!("*Being made:* your *{}* is ready in a moment", item::name(item)))
}

/// To the box or miner that holds coal, with `words` for why.
pub(super) fn coal_from_box(ctx: &EvalContext<'_>, words: &str) -> Next {
    let coal = ctx.factory.coal_stock_pos();
    Next { goal: coal.map(|at| Goal::open(at, STORAGE)), ..Next::new(words) }
}

/// Which item the Build menu (`[E]`) should glow for quest `id` (extending the opening's glowing-tab guidance to
/// the first generator, poles, and Miner Mk1). Nothing that is being made already.
pub fn guide_craft_for_quest(id: usize, ctx: &EvalContext<'_>) -> Option<ItemId> {
    let f = ctx.factory;
    let inv = ctx.inv;
    let lacks = |item: ItemId| inv.count(item) == 0 && !ctx.crafting.contains(&item);
    match id {
        FIRST_GRID_GATHER_ID | FIRST_GRID_CRAFT_ID => {
            let wanted = [
                (GENERATOR, f.count(Kind::Generator) == 0),
                (POLE, f.count(Kind::Pole) == 0),
                (MINER, f.electric_miners() == 0),
            ];
            let mut items = wanted.into_iter().filter(|w| w.1).map(|w| ItemId::block(w.0));
            items.find(|&item| lacks(item) && can_craft_item(ctx, item))
        }
        10 if f.count(Kind::Lab) == 0 && inv.count(LAB.into()) == 0 && can_craft_item(ctx, LAB.into()) => {
            Some(LAB.into())
        }
        11 if can_craft_item(ctx, RED_PACK) => Some(RED_PACK),
        14 if inv.count(SCANNER) == 0 && can_craft_item(ctx, SCANNER) => Some(SCANNER),
        15 if f.count(Kind::Quarry) == 0 && inv.count(QUARRY.into()) == 0 && can_craft_item(ctx, QUARRY.into()) => {
            Some(QUARRY.into())
        }
        TORCH_QUEST_ID if lacks(TORCH.into()) && can_craft_item(ctx, TORCH.into()) => Some(TORCH.into()),
        _ => None,
    }
}

/// The next action of quest `id`. `pipes` are its own materials, or for `FIRST_GRID_CRAFT_ID` those it is built from.
pub(super) fn quest_next(
    id: usize,
    ctx: &EvalContext<'_>,
    pipes: &[PipelineSnap],
    objs: &[ObjectiveSnap],
    done: bool,
) -> Next {
    if done {
        return Next::new("Completed");
    }
    let mut next = match id {
        FIRST_GRID_GATHER_ID => grid_guide::gather(ctx, pipes),
        FIRST_GRID_CRAFT_ID => grid_guide::build(ctx, pipes),
        4..=6 => electric_miner(id, ctx),
        TORCH_QUEST_ID => torch(ctx, objs),
        BED_QUEST_ID => return bed(ctx),
        _ => other(pipes, objs),
    };
    if next.hint.is_empty() && id != TORCH_QUEST_ID && ctx.factory.backed_up_electric_miner().is_some() {
        next.hint = "Your electric miner's output is filling up — set a box or belt beside it.".to_string();
    }
    next
}

/// Quests 4 to 6: an electric miner on coal, iron and copper.
fn electric_miner(id: usize, ctx: &EvalContext<'_>) -> Next {
    let o = ctx.opening;
    let (ore, name, prompt, patch) = match id {
        4 => (COAL_ORE, "Coal", PROMPT_COAL, o.and_then(|o| o.coal)),
        5 => (IRON_ORE, "Iron", PROMPT_IRON, o.and_then(|o| o.iron)),
        _ => (COPPER_ORE, "Copper", PROMPT_COPPER, ctx.copper_patch),
    };
    let mut hint = String::new();
    let act = if !ctx.factory.has_electric_miner_on(ore) {
        if ore == COAL_ORE {
            hint = "Move the generator, extend poles, or run a belt — full kit breakdown is in [Shift+H].".to_string();
            "Place a Miner Mk1 on Coal (your generator uses coal)".to_string()
        } else {
            format!("Place a Miner Mk1 on the {name} deposit")
        }
    } else if ctx.selected_pole.is_some() {
        format!("Aim at your {name} Miner Mk1 and [Right-click] to wire it to power")
    } else {
        format!("Extend Power Poles and connect your {name} Miner Mk1 to power")
    };
    Next { act, hint, goal: patch.map(|at| Goal { at, block: ore, prompt }), ..Next::default() }
}

/// The first night's torches: craft, set one down, one in the left hand.
fn torch(ctx: &EvalContext<'_>, objs: &[ObjectiveSnap]) -> Next {
    let inv = ctx.inv;
    let done = |i: usize| objs.get(i).is_some_and(|o| o.done);
    if done(0) && inv.count(TORCH.into()) > 0 {
        return take_in_hand(ctx, TORCH.into(), None).unwrap_or_else(|| {
            Next::new(if done(1) {
                "Press [J] to hold the *Torch* in your left hand: it lights your way"
            } else {
                "Place a *Torch* on the ground or a wall: [Right-click]"
            })
        });
    }
    if ctx.crafting.contains(&TORCH.into()) {
        return being_made(TORCH.into());
    }
    if can_craft_item(ctx, TORCH.into()) {
        return Next::new("Press [E] and craft *Torches* (glowing)");
    }
    let wood = inv.count(STICK) + inv.count_like(PLANKS.into()) + inv.count_like(LOG.into());
    let mut next = if wood == 0 {
        Next::new("Chop a tree: hit the *target* on its trunk, it falls twice as fast")
    } else {
        coal_from_box(ctx, "Take a piece of *Coal* from your coal box")
    };
    next.hint = "A stick and coal make 4 torches.".to_string();
    next
}

/// The first night in the hut's bed, which takes nobody before dark (`rest/hands.rs`).
fn bed(ctx: &EvalContext<'_>) -> Next {
    let bunk = ctx.opening.and_then(|o| o.hut).map(|h| h.bunk);
    let goal = bunk.map(|at| Goal { at, block: BED, prompt: PROMPT_BED });
    if ctx.lying {
        return Next { goal, ..Next::new("*Look up* until it is morning") };
    }
    let act = match (ctx.dark, bunk.is_some_and(|at| far(ctx, at) <= BED_RANGE)) {
        (true, _) => "Follow the lights to the *bed* and [Right-click] it",
        (false, true) => {
            // Nothing to press yet.
            let goal = goal.map(|g| Goal { prompt: crate::opening::PROMPT_NONE, ..g });
            let hint = "Or go on building until then: the lights show the way back.".to_string();
            return Next { goal, hint, ..Next::new("*Wait here until it is dark*, then [Right-click] the *bed*") };
        }
        (false, false) => "The sun goes down: follow the lights to the *bed*",
    };
    Next { goal, ..Next::new(act) }
}

/// Any other quest: finished materials to fetch, else its first open objective.
fn other(pipes: &[PipelineSnap], objs: &[ObjectiveSnap]) -> Next {
    if let Some(p) = pipes.iter().find(|p| p.remote_ready > 0 && p.backpack_ready < p.goal) {
        let what = item::name(if p.ingot_item != ItemId::NONE { p.ingot_item } else { p.raw_item });
        let (label, block) = match p.remote_label {
            "" => ("storage", STORAGE),
            "smelter" => ("smelter", SMELTER),
            label => (label, STORAGE),
        };
        let goal = p.remote_pos.map(|at| Goal::open(at, block));
        return Next { goal, ..Next::new(&format!("Collect {what} from the {label}")) };
    }
    objs.iter().find(|o| !o.done).map_or_else(|| Next::new("Completed"), |o| Next::new(o.label))
}
