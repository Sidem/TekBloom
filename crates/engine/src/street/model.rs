//! The street lamp's model: the mesh of `tools/sculta/families/street_lamp.mjs` (a stem bending over under its blossom)
//! and the glowing glass in the blossom, two instances a lamp, drawn every frame near the camera.
//!
//! Invariants: everything stays inside the 1×1×4 column (x and z within ±0.5 of `c`, y from -2, the ground, to 2;
//! `tests.rs` checks every dir); the glass (`tex::LAMP`) hangs at [`LANTERN_OUT`] along `DIRS[dir]` and [`LANTERN_Y`]
//! up, where the halo is and the recipe's petals close round it.

use crate::block::{tex, STREET};
use crate::factory::{mark_beacon_tinted, push_cone, sculta, DIRS};
use crate::math::Vec3;

use super::{LANTERN_OUT, LANTERN_Y};

/// The glass's height, and its width at the top and the foot.
pub(crate) const GLASS: [f32; 3] = [0.17, 0.17, 0.21];
/// The glass's warm white, as a tinted beacon (it shows through the fog, as a lit street does at night).
const WARM: u32 = 0xffd9a0;

/// Draws the lamp whose column has its middle at `c` and whose arm leans toward `DIRS[dir]`.
pub fn street_model(out: &mut Vec<f32>, c: Vec3, dir: u8) {
    let way = DIRS[dir as usize % 4].as_vec3();
    if let Some(m) = sculta::body(STREET, 0) {
        // The recipe's arm leans towards the mesh's own -z.
        m.push(out, c, [Vec3::new(-way.z, 0.0, way.x), Vec3::new(0.0, 1.0, 0.0), way * -1.0], 0);
    }
    let [high, top, foot] = GLASS;
    push_cone(out, c + way * LANTERN_OUT + Vec3::new(0.0, LANTERN_Y, 0.0), 0.0, 0.0, high, top, foot, [tex::LAMP; 3]);
    mark_beacon_tinted(out, WARM);
}
