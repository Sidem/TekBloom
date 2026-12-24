//! Worn gear shows on the surveyor where it is worn, in its tier's colours, and a bare surveyor carries nothing.

use super::*;
use crate::avatars::model::push_avatar_muzzle;
use crate::factory::{INSTANCE_FLOATS, MESH_SHIFT};
use crate::item::{
    CRAFT_GLOVES, EXO_FRAME, HAULER_PACK_MK3, SERVO_BOOTS, TOOL_BELT_MK2, WORK_GLOVES_MK4, XRAY_GOGGLES,
};

const AT: Vec3 = Vec3::new(0.0, 0.0, -4.0);

fn draw_pitch(worn: [ItemId; SLOTS], pitch: f64, m: &Motion) -> Vec<f32> {
    let mut out = Vec::new();
    let mut skins = Vec::new();
    push_avatar_muzzle(
        &mut out,
        &mut skins,
        AT,
        0.0,
        pitch,
        m,
        &Outfit { hands: [ItemId::NONE; 2], worn },
        0xf0,
        &mut None,
        &mut Vec::new(),
    );
    out
}

fn draw(worn: [ItemId; SLOTS], m: &Motion) -> Vec<f32> {
    draw_pitch(worn, 0.0, m)
}

/// Boxes drawn with `layer` on any face.
fn with_layer(boxes: &[f32], layer: u16) -> Vec<&[f32]> {
    boxes.chunks_exact(INSTANCE_FLOATS).filter(|b| b[8..11].contains(&f32::from(layer))).collect()
}

/// Where `item`'s piece `name` ("" for its body) is drawn, from the avatar's feet, in its tier's colour.
fn worn_at(boxes: &[f32], item: ItemId, name: &str) -> Vec<Vec3> {
    let model = sculta::item(item).unwrap();
    let mesh = if name.is_empty() { model.body } else { model.piece(name).unwrap_or_else(|| panic!("no {name}")) };
    boxes
        .chunks_exact(INSTANCE_FLOATS)
        .filter(|b| (b[11] as u32) >> MESH_SHIFT == mesh.id && b[9] == f32::from(model.tint))
        .map(|b| Vec3::new(f64::from(b[0]), f64::from(b[1]), f64::from(b[2])) - AT)
        .collect()
}

fn dressed() -> [ItemId; SLOTS] {
    let mut worn = [ItemId::NONE; SLOTS];
    (worn[BACK], worn[BOOTS], worn[TORSO], worn[equipment::BELT]) =
        (HAULER_PACK_MK3, SPRING_BOOTS, EXO_FRAME, TOOL_BELT_MK2);
    (worn[JET], worn[GLOVES], worn[HEAD_SLOT]) = (JETPACK, WORK_GLOVES_MK4, XRAY_GOGGLES);
    worn
}

#[test]
fn every_worn_item_is_drawn_on_the_body_and_a_bare_surveyor_carries_no_pack() {
    let still = Motion::default();
    let bare = draw([ItemId::NONE; SLOTS], &still);
    let full = draw(dressed(), &still);
    assert!(
        with_layer(&bare, tex::AVATAR_PACK).len() <= 2,
        "only the hip pouches: the field pack belongs to a worn pack"
    );
    for slot in 0..SLOTS {
        let mut one = [ItemId::NONE; SLOTS];
        one[slot] = dressed()[slot];
        let more = draw(one, &still).len() - bare.len();
        assert!(more >= INSTANCE_FLOATS, "{} shows", equipment::SLOT_NAMES[slot]);
    }
    for b in full.chunks_exact(INSTANCE_FLOATS) {
        let (x, y, z) = (f64::from(b[0]) - AT.x, f64::from(b[1]) - AT.y, f64::from(b[2]) - AT.z);
        assert!(x.hypot(z) < 0.75 && (-0.05..2.2).contains(&y), "a part strays from the body: {x:.2} {y:.2} {z:.2}");
    }
    for (item, piece) in [(HAULER_PACK_MK3, ""), (TOOL_BELT_MK2, "wrap"), (WORK_GLOVES_MK4, "plate")] {
        assert!(!worn_at(&full, item, piece).is_empty(), "{item:?} shows in its tier's colour");
    }
}

#[test]
fn packs_sit_on_the_back_the_belt_in_front_and_a_thrusting_jetpack_flames_from_its_nozzles() {
    let still = Motion::default();
    let full = draw(dressed(), &still);
    assert!(worn_at(&full, HAULER_PACK_MK3, "")[0].z > 0.1, "the hauler pack is on the back (+z)");
    assert!(worn_at(&full, TOOL_BELT_MK2, "")[0].z < -0.1, "the tool belt's buckle is in front (-z)");
    let flying = Motion { thrust: 1.0, ..Default::default() };
    assert!(!with_layer(&draw(dressed(), &flying), tex::LAMP_YELLOW).is_empty(), "the jetpack flames");
    let mut no_flight = dressed();
    no_flight[JET] = ItemId::NONE;
    assert!(with_layer(&draw(no_flight, &flying), tex::LAMP_YELLOW).is_empty(), "no pack, no flame");
}

#[test]
fn backpack_and_hoverpack_integrate_at_chest_height_with_outboard_fans() {
    let still = Motion::default();
    let mut combo = [ItemId::NONE; SLOTS];
    combo[BACK] = HAULER_PACK_MK3;
    combo[JET] = HOVER_PACK;
    let boxes = draw(combo, &still);

    let pack_y = worn_at(&boxes, HAULER_PACK_MK3, "")[0].y;
    assert!(
        pack_y > 1.15 && pack_y < 1.32,
        "hauler pack stays on the upper back, not dropped below waist: {pack_y:.3}"
    );

    // The hover pack's core docks flush onto the rear of the pack at the same back height.
    let cores = worn_at(&boxes, HOVER_PACK, "core");
    assert_eq!(cores.len(), 1, "hover pack power core shows");
    let (core_y, core_z) = (cores[0].y, cores[0].z);
    assert!(
        (core_y - pack_y).abs() < 0.12,
        "hover core aligns vertically with pack: core={core_y:.3} pack={pack_y:.3}"
    );
    assert!(core_z > 0.25 && core_z < 0.36, "hover core docks flush onto the pack back: z={core_z:.3}");

    // Twin ducted lift fans flank cleanly outside the backpack at upper-back height.
    let fans = worn_at(&boxes, HOVER_PACK, "fan");
    assert_eq!(fans.len(), 2, "two outboard hover fans flank the backpack");
    for f in &fans {
        assert!(f.x.abs() > 0.22, "a fan overlaps the pack: {f:?}");
        assert!((f.y - pack_y).abs() < 0.14, "hover fan sits alongside pack, not above it: {f:?} pack={pack_y:.3}");
    }

    let hovering = Motion { thrust: 1.0, ..Default::default() };
    let plumes = |m: &Motion| with_layer(&draw(combo, m), tex::LAMP_BLUE).len();
    assert!(plumes(&hovering) > plumes(&still), "hover fans emit blue lift plumes");
}

#[test]
fn backpack_and_jetpack_share_the_upper_back_with_side_mounted_tanks() {
    let still = Motion::default();
    let mut combo = [ItemId::NONE; SLOTS];
    combo[BACK] = HAULER_PACK_MK3;
    combo[JET] = JETPACK;
    let boxes = draw(combo, &still);

    let pack_y = worn_at(&boxes, HAULER_PACK_MK3, "")[0].y;
    assert!(pack_y > 1.15, "hauler pack stays on the upper back with a jetpack: {pack_y:.3}");

    let tanks = worn_at(&boxes, JETPACK, "tank");
    assert_eq!(tanks.len(), 2, "twin side-mounted jetpack tanks flank the pack");
    for t in &tanks {
        assert!(t.x.abs() > 0.17 && t.x.abs() < 0.25, "jetpack tank sits cleanly outboard of the pack frame: {t:?}");
        assert!((t.y - pack_y).abs() < 0.15, "jetpack tank aligns with the pack: {t:?} pack={pack_y:.3}");
    }
}

#[test]
fn headlamp_mounts_on_the_hard_hat_and_xray_goggles_sit_under_the_brim_over_the_eyes() {
    let still = Motion::default();
    let mut lamp_worn = [ItemId::NONE; SLOTS];
    lamp_worn[HEAD_SLOT] = HEADLAMP;
    let lamp_at = |pitch: f64| worn_at(&draw_pitch(lamp_worn, pitch, &still), HEADLAMP, "")[0];
    let (lamp_y, lamp_z) = (lamp_at(0.0).y, lamp_at(0.0).z);
    assert!(lamp_y > 1.69 && lamp_y < 1.78, "headlamp mounts above the hard hat brim: y={lamp_y:.3}");
    assert!(lamp_z < -0.14 && lamp_z > -0.19, "headlamp sits flush on the hard hat front: z={lamp_z:.3}");

    let mut gog_worn = [ItemId::NONE; SLOTS];
    gog_worn[HEAD_SLOT] = XRAY_GOGGLES;
    let gog = worn_at(&draw(gog_worn, &still), XRAY_GOGGLES, "")[0];
    let (gog_y, gog_z) = (gog.y, gog.z);
    assert!(gog_y > 1.60 && gog_y < 1.68, "goggles sit at eye level under the hard hat brim: y={gog_y:.3}");
    assert!(gog_z < -0.11 && gog_z > -0.15, "goggles sit flush on the brow: z={gog_z:.3}");

    // Looking up tilts the headlamp backward and upward with the head bone.
    let up_z = lamp_at(0.5).z;
    assert!(up_z > lamp_z + 0.04, "headlamp pitches with the head bone: {lamp_z:.3} -> {up_z:.3}");
}

#[test]
fn servo_boots_craft_gloves_and_exo_frame_show_on_both_sides() {
    let still = Motion::default();
    let mut worn = [ItemId::NONE; SLOTS];
    worn[BOOTS] = SERVO_BOOTS;
    worn[GLOVES] = CRAFT_GLOVES;
    worn[TORSO] = EXO_FRAME;
    let boxes = draw(worn, &still);
    for (item, piece, n) in [
        (SERVO_BOOTS, "cuff", 2),
        (SERVO_BOOTS, "strut", 2),
        (SERVO_BOOTS, "ankle", 2),
        (CRAFT_GLOVES, "plate", 2),
        (EXO_FRAME, "chest", 1),
        (EXO_FRAME, "hips", 1),
        (EXO_FRAME, "leg", 2),
    ] {
        let at = worn_at(&boxes, item, piece);
        assert_eq!(at.len(), n, "{item:?} {piece}");
        assert!(at.iter().map(|p| p.x).sum::<f64>().abs() < 0.02, "{item:?} {piece} mirrors: {at:?}");
    }
}
