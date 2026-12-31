//! How each species' living wood grows in the natural look (`limbs.rs`): a row per log block, data only. A wood without
//! a row is drawn plainly. To bring a species over: its row here, its leaves' row in `foliage/style.rs`
//! and its four twigs in `tools/art/sprigs.py`.

use crate::block::{
    BlockId, ACACIA_LOG, BAOBAB_LOG, BIRCH_LOG, CHERRY_LOG, EUCALYPTUS_LOG, OAK_TREE_LOG, PINE_LOG, REDWOOD_LOG,
};

#[derive(Clone, Copy)]
pub struct Habit {
    /// A limb's thickness where it leaves the trunk, as a share of the trunk's.
    pub share: f32,
    /// How far a limb's log strays from its cell, in blocks: a gnarled tree more, a slender one less.
    pub wander: f32,
    /// How far past its last log a free end reaches, and how much it turns up there (down when negative).
    pub tip: f32,
    pub rise: f32,
    /// Twigs on a limb's log, their mean length in blocks and the most their foot is thick (a radius).
    pub twigs: u32,
    pub twig: f32,
    pub thick: f32,
    /// How much a twig sets off upwards, and how much it then turns up along its way (hangs, when negative).
    pub lift: f32,
    pub turn: f32,
}

pub fn habit(b: BlockId) -> Option<Habit> {
    Some(match b {
        // Heavy crooked limbs, short stiff twigs reaching for the light.
        OAK_TREE_LOG => Habit {
            share: 0.66,
            wander: 0.16,
            tip: 0.8,
            rise: 0.35,
            twigs: 2,
            twig: 0.95,
            thick: 0.055,
            lift: 0.3,
            turn: 0.35,
        },
        // Slender limbs that dip at their ends, fine long twigs hanging from them.
        BIRCH_LOG => Habit {
            share: 0.5,
            wander: 0.1,
            tip: 0.9,
            rise: -0.25,
            twigs: 2,
            twig: 1.25,
            thick: 0.032,
            lift: 0.2,
            turn: -0.7,
        },
        // Spreading limbs, their many short shoots reaching up.
        CHERRY_LOG => Habit {
            share: 0.6,
            wander: 0.14,
            tip: 0.8,
            rise: 0.25,
            twigs: 2,
            twig: 0.9,
            thick: 0.045,
            lift: 0.25,
            turn: 0.2,
        },
        // Few stout limbs that end in stubby twigs, like roots in the air.
        BAOBAB_LOG => Habit {
            share: 0.6,
            wander: 0.17,
            tip: 0.75,
            rise: 0.4,
            twigs: 2,
            twig: 0.8,
            thick: 0.06,
            lift: 0.3,
            turn: 0.45,
        },
        // Limbs that level out under the umbrella, wiry twigs up into it.
        ACACIA_LOG => Habit {
            share: 0.56,
            wander: 0.15,
            tip: 0.85,
            rise: 0.15,
            twigs: 2,
            twig: 0.95,
            thick: 0.038,
            lift: 0.4,
            turn: -0.15,
        },
        // Long smooth limbs. Never bare, and its hanging leaf twigs show their stalks, so it needs none modelled.
        EUCALYPTUS_LOG => Habit {
            share: 0.5,
            wander: 0.12,
            tip: 1.0,
            rise: 0.1,
            twigs: 0,
            twig: 0.0,
            thick: 0.0,
            lift: 0.0,
            turn: 0.0,
        },
        // Conifers: short straight limbs under their needles, which hide any twigs.
        PINE_LOG => Habit {
            share: 0.42,
            wander: 0.05,
            tip: 0.8,
            rise: 0.15,
            twigs: 0,
            twig: 0.0,
            thick: 0.0,
            lift: 0.0,
            turn: 0.0,
        },
        REDWOOD_LOG => Habit {
            share: 0.36,
            wander: 0.05,
            tip: 0.7,
            rise: -0.15,
            twigs: 0,
            twig: 0.0,
            thick: 0.0,
            lift: 0.0,
            turn: 0.0,
        },
        // Palms and bamboo: a bare stem.
        _ => return None,
    })
}
