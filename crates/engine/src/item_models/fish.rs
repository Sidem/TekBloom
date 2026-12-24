//! The fishing rod as a hand holds it (`FISH-HAND`): straight and in short lengths, so that `avatars/rod.rs` can bend it.
//! On the ground and in its icon it is the bowed Sculta model like any other item (`tools/sculta/items/tools.mjs`).

use std::sync::OnceLock;

use crate::block::tex;
use crate::factory::sculta;
use crate::item;

use super::shapes::frustum;
use super::{part, sculpted, Part};

/// The middle of the held rod's reel (up, ahead) and how many of [`rod_in_hand`]'s first parts turn with it.
pub const ROD_REEL: ([f64; 2], usize) = ([-0.27, -0.085], 1);
/// Width of the held rod's wood above the grip and at its tip.
const ROD_BUTT: f32 = 0.030;
const ROD_TIP: f32 = 0.011;

/// The same rod straight, as a hand holds it (`avatars/rod.rs` bends it): upright, its reel ahead (-z), gripped at the
/// cork. First the reel, then the grip, both Sculta meshes; the line's guides; last the blank in short lengths, butt to
/// tip, so that it can bow.
pub fn rod_in_hand() -> &'static [Part] {
    static BUILT: OnceLock<Vec<Part>> = OnceLock::new();
    BUILT.get_or_init(|| {
        let model = sculta::item(item::FISHING_ROD);
        let piece = |name: &str, at: [f64; 3]| Some(sculpted::put(model?.piece(name)?, at, 0));
        let mut p: Vec<Part> = [piece("reel", [0.0, ROD_REEL.0[0], ROD_REEL.0[1]]), piece("grip", [0.0; 3])]
            .into_iter()
            .flatten()
            .collect();
        for (y, w) in [(0.0, 0.012), (0.2, 0.010), (0.36, 0.008)] {
            p.push(part([0.0, y, -0.016 - w * 0.5], [w, w, 0.022 + w * 0.5], tex::MAT_METAL));
        }
        // The blank: 0.8 long in eight lengths, each a little over so a bend leaves no gap; the last is the bright tip.
        for i in 0..8 {
            let at = |i: f32| ROD_BUTT + (ROD_TIP - ROD_BUTT) * i / 8.0;
            let (width, next) = (at(i as f32), at(i as f32 + 1.0));
            let (layer, long) = if i == 7 { (tex::MAT_EMBER, 0.1) } else { (tex::MAT_GUNMETAL, 0.106) };
            p.push(frustum([0.0, -0.25 + 0.1 * i as f32, 0.0], width, long, next / width, layer));
        }
        p
    })
}
