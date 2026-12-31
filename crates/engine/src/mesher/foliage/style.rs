//! How each kind of leaf block is drawn as cards (`foliage.rs`): which painted twigs, how many, how big and how they
//! lie. Seasonal colour, budding, leaf drop and fallen litter per species live beside this in `season.rs`. Data: a row
//! per leaf block. To give a new leaf block its look: a row in `style_of` and its species' four twigs in
//! `tools/art/sprigs.py`.

use super::season::species_of;
use crate::block::tex::SPRIG_FIRST;
use crate::block::{
    BlockId, ACACIA_LEAVES, BAMBOO_LEAVES, BAOBAB_LEAVES, BIRCH_LEAVES, CHERRY_BLOSSOM, EUCALYPTUS_LEAVES, PALM_FRONDS,
    PINE_LEAVES, REDWOOD_NEEDLES,
};

#[derive(Clone, Copy, Debug)]
pub struct Style {
    /// Cards on a leaf block that shows, and on one buried in its crown.
    pub cards: u32,
    pub buried: u32,
    /// A twig's length in blocks, or a frond's.
    pub size: f32,
    /// How far a card leans from the way it faces, 0..1.
    pub tilt: f32,
    /// How much a twig turns up on its way (hangs, when negative).
    pub rise: f32,
    /// 0: cards face out of the crown. Up to 1: they lie level in flat layers, their tips dipping the more the less
    /// this is (conifers, an acacia's umbrella).
    pub flat: f32,
}

/// An oak's: twigs reaching up out of the crown.
const BROAD: Style = Style { cards: 3, buried: 1, size: 1.9, tilt: 0.9, rise: 0.45, flat: 0.0 };

/// The cards a leaf block is drawn with.
pub fn style_of(b: BlockId) -> Style {
    match b {
        BIRCH_LEAVES => Style { size: 1.7, tilt: 0.8, rise: -0.8, ..BROAD },
        PINE_LEAVES => Style { size: 1.8, tilt: 0.3, rise: 0.0, flat: 0.7, ..BROAD },
        REDWOOD_NEEDLES => Style { size: 1.8, tilt: 0.3, rise: -0.3, flat: 0.55, ..BROAD },
        ACACIA_LEAVES => Style { size: 1.8, tilt: 0.35, rise: 0.2, flat: 0.75, ..BROAD },
        CHERRY_BLOSSOM => Style { size: 1.7, rise: 0.3, ..BROAD },
        BAOBAB_LEAVES => Style { size: 1.7, rise: 0.4, ..BROAD },
        EUCALYPTUS_LEAVES => Style { size: 1.8, tilt: 0.8, rise: -0.9, ..BROAD },
        BAMBOO_LEAVES => Style { cards: 2, size: 1.6, tilt: 0.8, rise: -0.35, flat: 0.15, ..BROAD },
        PALM_FRONDS => Style { cards: 2, size: 2.6, tilt: 0.5, ..BROAD },
        _ => BROAD,
    }
}

/// One of the four painted twigs of `b`'s species, picked by two bits.
pub fn twig(b: BlockId, pick: u32) -> u16 {
    SPRIG_FIRST + 4 * u16::from(species_of(b)) + (pick & 3) as u16
}
