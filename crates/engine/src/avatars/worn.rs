//! Worn gear on the surveyor rig (GEAR-BODY): each equipment slot attaches directly to its solved skeleton bone
//! (`skeleton.rs`), sized and contoured to the sculpted hard-hat workwear surveyor (`avatar-body.ts`, `avatar-head.ts`,
//! `avatar-hand.ts`). With nothing worn the surveyor is bare. When a hauler pack is worn with a hover pack or jetpack,
//! both share the upper back as one integrated rig (outboard lift fans + docked power core, or side-mounted thruster
//! tanks) instead of dropping the pack below the waist. Presentation only.
//! Every piece is a Sculta mesh of the worn item (`tools/sculta/items/gear.mjs`), authored round the bone point it hangs
//! from; a piece for one side is authored for the right and turned about for the left.

use super::grip::{apply, euler, mul, placed_parts, yaw_m, HeldPart, M3};
use super::model::Rig;
use super::motion::Motion;
use super::skeleton::{
    Bone, Skeleton, CHEST, FOOT_L, FOOT_R, FOREARM_L, FOREARM_R, HAND_L, HAND_R, HEAD, ID3, PELVIS, SHIN_L, SHIN_R,
    THIGH_L, THIGH_R,
};
use crate::block::tex;
use crate::equipment::{self, BACK, BOOTS, GLOVES, HEAD as HEAD_SLOT, JET, SLOTS, TORSO};
use crate::factory::sculta;
use crate::item::{ItemId, HEADLAMP, HOVER_PACK, JETPACK, SPRING_BOOTS};
use crate::math::Vec3;
use std::f64::consts::PI;

/// Model units to blocks for item-model-driven worn pieces.
const K_PACK: f64 = 0.55;
const K_JET: f64 = 0.56;
const K_BELT: f64 = 0.34;
const K_GOGGLES: f64 = 0.28;
const K_HEADLAMP: f64 = 0.24;
/// The hover pack's core and lift fans, alone and docked onto a hauler pack.
const K_CORE: [f64; 2] = [0.56, 0.37];
const K_FAN: [f64; 2] = [0.52, 0.50];

/// Hauler pack origin in `CHEST`-local space: snug on the upper/mid back above the leather belt.
const PACK_AT: Vec3 = Vec3::new(0.0, -0.045, 0.212);

/// What a player holds and wears.
pub(super) struct Outfit {
    /// The right and then the left hand.
    pub hands: [ItemId; 2],
    pub worn: [ItemId; SLOTS],
}

impl Outfit {
    /// Hands only, nothing worn.
    #[cfg(test)]
    pub fn bare(hands: [ItemId; 2]) -> Outfit {
        Outfit { hands, worn: [ItemId::NONE; SLOTS] }
    }
}

/// Draws every worn equipment piece locked to the solved 22-bone skeleton.
pub(super) fn dress(rig: &mut Rig, worn: &[ItemId; SLOTS], sk: &Skeleton, m: &Motion) {
    back(rig, worn, sk.bones[CHEST], m);
    exo_frame(rig, worn[TORSO], sk);
    tool_belt(rig, worn[equipment::BELT], sk.bones[PELVIS]);
    head(rig, worn[HEAD_SLOT], sk.bones[HEAD]);
    for (side, shin, foot) in [(-1.0, SHIN_L, FOOT_L), (1.0, SHIN_R, FOOT_R)] {
        boots(rig, worn[BOOTS], sk.bones[shin], sk.bones[foot], side);
    }
    for (side, fa, ha) in [(-1.0, FOREARM_L, HAND_L), (1.0, FOREARM_R, HAND_R)] {
        let (gloves, turn) = (worn[GLOVES], sided(side));
        wear(rig, sk.bones[fa], gloves, "wrist", Vec3::new(0.0, -0.206, 0.0), turn, 1.0);
        wear(rig, sk.bones[ha], gloves, "plate", Vec3::new(0.0, -0.046, -0.002), turn, 1.0);
    }
}

/// The turn that puts a piece authored for the right side on `side`.
fn sided(side: f64) -> M3 {
    if side < 0.0 {
        yaw_m(PI)
    } else {
        ID3
    }
}

/// Places `item`'s piece `name` on `bone`, its origin at `local` and turned by `turn`, at `k` times its size.
fn wear(rig: &mut Rig, bone: Bone, item: ItemId, name: &str, local: Vec3, turn: M3, k: f64) {
    let Some(model) = sculta::item(item) else { return };
    let Some(mesh) = model.piece(name) else { return };
    let (yaw, roll, pitch) = euler(mul(bone.rot, turn));
    let centre = Vec3::new(mesh.centre[0], mesh.centre[1], mesh.centre[2]) * k;
    rig.model_parts(&[HeldPart {
        center: bone.point(local + apply(turn, centre)),
        size: mesh.size.map(|s| (f64::from(s) * k) as f32),
        yaw,
        pitch,
        roll,
        tex: [tex::MAT_METAL, model.tint, tex::MAT_METAL],
        taper: None,
        mesh: Some(mesh.id),
    }]);
}

/// The back: hauler pack, flight pack (hover pack or coal jetpack), and thrust flames, all on `CHEST`.
/// Wearing a hauler pack with a flight pack docks the flight hardware onto the pack's frame at the same back height.
fn back(rig: &mut Rig, worn: &[ItemId; SLOTS], chest: Bone, m: &Motion) {
    let pack = worn[BACK];
    let has_pack = pack != ItemId::NONE;
    if has_pack {
        rig.model_parts(&placed_parts(pack, chest.point(PACK_AT), chest.rot, K_PACK));
        // Comms whip antenna on the left upper frame rail, rotating with the chest.
        wear(rig, chest, pack, "mast", Vec3::new(-0.149, 0.195, 0.157), ID3, 1.0);
    }
    match worn[JET] {
        HOVER_PACK => hover_pack(rig, chest, has_pack, m),
        JETPACK => jetpack(rig, chest, has_pack, m),
        _ => {}
    }
}

/// Hover pack: power core with its cyan status strip and outboard twin ducted lift fans.
/// When worn with a hauler pack, the core docks onto the pack's upper spine and the fans flank the pack.
fn hover_pack(rig: &mut Rig, chest: Bone, has_pack: bool, m: &Motion) {
    let (core, fan) = if has_pack {
        (Vec3::new(0.0, 0.020, 0.332), Vec3::new(0.278, 0.045, 0.244))
    } else {
        (Vec3::new(0.0, 0.030, 0.172), Vec3::new(0.245, 0.015, 0.225))
    };
    let docked = usize::from(has_pack);
    wear(rig, chest, HOVER_PACK, "core", core, ID3, K_CORE[docked]);
    wear(rig, chest, HOVER_PACK, "spar", Vec3::new(0.0, fan.y, fan.z - 0.020), ID3, 1.0);
    for side in [-1.0, 1.0] {
        wear(rig, chest, HOVER_PACK, "fan", Vec3::new(side * fan.x, fan.y, fan.z), ID3, K_FAN[docked]);
    }
    if m.thrust > 0.02 {
        flame(rig, chest, Vec3::new(fan.x, fan.y - 0.030, fan.z), tex::LAMP_BLUE, tex::LAMP_BLUE, m);
    }
}

/// Coal jetpack: twin banded thruster tanks with their nozzles.
/// When worn with a hauler pack, the tanks clamp to the left and right frame rails of the pack.
fn jetpack(rig: &mut Rig, chest: Bone, has_pack: bool, m: &Motion) {
    let nozzle = if has_pack {
        let k = 0.54;
        let at = Vec3::new(0.204, -0.025, 0.220);
        wear(rig, chest, HOVER_PACK, "spar", Vec3::new(0.0, at.y, at.z - 0.030), ID3, 0.84);
        for side in [-1.0, 1.0] {
            wear(rig, chest, JETPACK, "tank", Vec3::new(side * at.x, at.y, at.z), ID3, k);
        }
        Vec3::new(at.x, at.y - 0.33 * k, at.z)
    } else {
        let at = Vec3::new(0.0, -0.025, 0.202);
        rig.model_parts(&placed_parts(JETPACK, chest.point(at), chest.rot, K_JET));
        Vec3::new(0.12 * K_JET, at.y - 0.33 * K_JET, at.z)
    };
    if m.thrust > 0.02 {
        flame(rig, chest, nozzle, tex::LAMP_YELLOW, tex::LAMP, m);
    }
}

/// Exo frame: spine, power core, yoke and shoulder plates on `CHEST`, hip servos on `PELVIS`, and outer-thigh struts
/// with knee servos following the solved thighs.
fn exo_frame(rig: &mut Rig, item: ItemId, sk: &Skeleton) {
    wear(rig, sk.bones[CHEST], item, "chest", Vec3::ZERO, ID3, 1.0);
    wear(rig, sk.bones[PELVIS], item, "hips", Vec3::ZERO, ID3, 1.0);
    for (side, thigh) in [(-1.0, THIGH_L), (1.0, THIGH_R)] {
        wear(rig, sk.bones[thigh], item, "leg", Vec3::ZERO, sided(side), 1.0);
    }
}

/// Tool belt fitted flush over the surveyor's leather waist belt on `PELVIS`: its front, and the strap round the waist.
fn tool_belt(rig: &mut Rig, belt: ItemId, pelvis: Bone) {
    if belt == ItemId::NONE {
        return;
    }
    let at = pelvis.point(Vec3::new(0.0, -0.034, -0.130));
    rig.model_parts(&placed_parts(belt, at, mul(pelvis.rot, yaw_m(PI)), K_BELT));
    wear(rig, pelvis, belt, "wrap", Vec3::new(0.0, 0.027, 0.002), ID3, 1.0);
}

/// Head gear locked to `HEAD`: X-ray goggles tucked under the hard hat brim over the eyes, or the headlamp on the front
/// of the hard hat, each with its strap round the head (the headlamp's carries the battery behind).
fn head(rig: &mut Rig, item: ItemId, head: Bone) {
    if item == ItemId::NONE {
        return;
    }
    let (front, strap, k) = if item == HEADLAMP {
        (Vec3::new(0.0, 0.184, -0.142), Vec3::new(0.0, 0.172, 0.006), K_HEADLAMP)
    } else {
        (Vec3::new(0.0, 0.094, -0.114), Vec3::new(0.0, 0.098, 0.005), K_GOGGLES)
    };
    rig.model_parts(&placed_parts(item, head.point(front), mul(head.rot, yaw_m(PI)), k));
    wear(rig, head, item, "strap", strap, ID3, 1.0);
}

/// Boots on one leg: the cuff round the boot top on `SHIN`, plus the spring boot's heel coil, or the servo boot's
/// actuator strut and ankle servo on the outer side.
fn boots(rig: &mut Rig, item: ItemId, shin: Bone, foot: Bone, side: f64) {
    wear(rig, shin, item, "cuff", Vec3::new(0.0, -0.147, 0.010), ID3, 1.0);
    if item == SPRING_BOOTS {
        wear(rig, foot, item, "coil", Vec3::ZERO, ID3, 1.0);
    } else {
        wear(rig, shin, item, "strut", Vec3::new(0.0, -0.270, 0.010), sided(side), 1.0);
        wear(rig, foot, item, "ankle", Vec3::new(0.0, 0.006, 0.002), sided(side), 1.0);
    }
}

/// Twin thrust plumes from the `CHEST`-local `nozzle` and its mirror image.
fn flame(rig: &mut Rig, chest: Bone, nozzle: Vec3, outer: u16, inner: u16, m: &Motion) {
    let long = m.thrust * (0.42 + 0.07 * m.flicker.sin() + 0.04 * (m.flicker * 2.7).cos());
    let (yaw, roll, pitch) = euler(chest.rot);
    for (side, beat) in [(-1.0, 0.0), (1.0, 1.9)] {
        let core = long * (0.55 + 0.06 * (m.flicker + beat).sin());
        let top = Vec3::new(side * nozzle.x, nozzle.y, nozzle.z);
        for (len, wide, layer, taper) in [(long, 0.036, outer, 1.9), (core, 0.022, inner, 1.8)] {
            rig.model_parts(&[HeldPart {
                center: chest.point(top - Vec3::new(0.0, len * 0.5, 0.0)),
                size: [wide, len as f32, wide],
                yaw,
                pitch,
                roll,
                tex: [layer; 3],
                taper: Some(taper),
                mesh: None,
            }]);
        }
    }
}

#[cfg(test)]
mod tests;
