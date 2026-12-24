//! Sculta meshes on processors: any processor whose block has a Sculta body (`sculta` registry) draws it in place
//! of its textured casing parts, at its tier, and moves its animated parts by their recipe motions from live status.
//! Its smoke comes from the body's anchors instead of the old parts. No code per machine: a motion or anchor kind is
//! added in `sculta/mod.rs` and driven here. Presentation only; never add animation state to saves.

use crate::block::tex;
use crate::factory::push_mesh;
use crate::factory::smoke::{self, SmokeTrack};
use crate::math::{anim_sin, Vec3};

use super::model::{lamp, local, local_sc, DIR_SC};
use super::pose::{about, axes, point};
use super::{Processor, Status};
use crate::factory::sculta::{anchors, body, parts, AnchorKind, Kind};

/// Smoke source keys of anchors sit above any processor part index (`smoke::source_key`).
const ANCHOR_KEY: u8 = 0x80;

/// Draw the Sculta body if the block has one; the caller then skips its textured casing parts.
pub(super) fn draw_static(p: &Processor, out: &mut Vec<f32>, centre: Vec3, yaw: f32) -> bool {
    let Some(body) = body(p.spec.block, p.tier) else { return false };
    let body = if p.is_compact() { body.scaled([super::pump::COMPACT as f32; 3]) } else { body };
    let (s, c) = DIR_SC[p.dir as usize & 3];
    push_mesh(out, local_sc(centre, s, c, body.centre), yaw, 0.0, body.size, body.id, tex::MAT_METAL, tint(p, false));
    true
}

/// The top of the Sculta body drawn for `p` (machine-local height from the footprint centre), when one is drawn.
/// The product display stands on it (`model.rs`), so a taller Mk's body never pokes into the display.
pub(super) fn body_top(p: &Processor) -> Option<f64> {
    body(p.spec.block, p.tier).map(|b| b.centre[1] + f64::from(b.size[1]) / 2.0)
}

/// A mesh's tint (`push_mesh`): its tier's colour, and for a part drawn every frame the status lamp's state from live status.
/// A static body is cached until its chunk changes, so its status lamps stay off.
pub(super) fn tint(p: &Processor, live: bool) -> u16 {
    let lamp = match lamp(p.status) {
        _ if !live => 0,
        tex::LAMP_GREEN => 1,
        tex::LAMP_YELLOW => 2,
        tex::LAMP_RED => 3,
        _ => 0,
    };
    // The colour of its kit, not the Mk: a family that starts at purple wears purple as Mk2.
    u16::from(p.tier_colour()).min(7) | lamp << 3
}

/// Move each animated part by its motion (`sculta::Motion`); the clock stands still unless the machine works.
pub(super) fn draw_dynamic(p: &Processor, out: &mut Vec<f32>, centre: Vec3, yaw: f32, time: f64) {
    let working = p.status == Status::Working;
    let clock = if working { time } else { 0.0 };
    let (s, c) = DIR_SC[p.dir as usize & 3];
    let lit = tint(p, true);
    for part in parts(p.spec.block, p.tier) {
        let (m, mo) = (part.mesh, part.motion);
        if mo.live && !working {
            continue;
        }
        let [x, y, z] = m.centre;
        for copy in 0..mo.copies {
            let wave = anim_sin(clock * mo.rate + f64::from(copy) * mo.stagger);
            let quarter = usize::from(copy) * 4 / usize::from(mo.copies);
            if matches!(mo.kind, Kind::Turn | Kind::Rock) {
                let angle = match mo.kind {
                    Kind::Turn => (clock * mo.rate + f64::from(copy) * mo.stagger) % std::f64::consts::TAU,
                    _ if working => mo.base + mo.amp * wave,
                    _ => mo.rest,
                };
                let frame = axes(p.dir + quarter as u8);
                m.push(out, centre + point(frame, mo.pivot), about(frame, mo.axis, angle), lit);
                continue;
            }
            // The part's turn about the vertical, its pitch, and its mesh centre from the pivot after both.
            let (turn, pitch, off) = match mo.kind {
                Kind::Spin | Kind::Sway => {
                    let angle = match mo.kind {
                        Kind::Spin => clock * mo.rate,
                        _ if working => mo.base + mo.amp * wave,
                        _ => mo.rest,
                    };
                    let (sa, ca) = angle.sin_cos();
                    (angle as f32, 0.0, [ca * x - sa * z, y, sa * x + ca * z])
                }
                Kind::Hinge => {
                    let pitch = if working { mo.base + mo.amp * wave } else { mo.rest } as f32;
                    let (sp, cp) = f64::from(pitch).sin_cos();
                    (0.0, pitch, [x, cp * y - sp * z, sp * y + cp * z])
                }
                // Along its axis.
                _ => {
                    let d = match mo.kind {
                        Kind::Level => mo.amp * f64::from(p.bulk().map_or(p.out.fullness(), |b| b.fullness())) / 100.0,
                        Kind::Run => mo.amp * (clock * mo.rate + f64::from(copy) * mo.stagger).fract(),
                        _ if working => mo.amp * wave,
                        _ => mo.rest,
                    };
                    (0.0, 0.0, [x + mo.axis[0] * d, y + mo.axis[1] * d, z + mo.axis[2] * d])
                }
            };
            let (rs, rc) = DIR_SC[quarter & 3];
            let around = local_sc(Vec3::new(0.0, 0.0, 0.0), rs, rc, [0, 1, 2].map(|a| mo.pivot[a] + off[a]));
            let at = local_sc(centre, s, c, [around.x, around.y, around.z]);
            let yaw = yaw + quarter as f32 * std::f32::consts::FRAC_PI_2 + turn;
            push_mesh(out, at, yaw, pitch, m.size, m.id, tex::MAT_METAL, lit);
        }
    }
}

/// Smoke from the Sculta body's anchors while `on` (working and in range). Returns whether the block has a Sculta
/// body, whose old smoke parts the caller then skips.
pub(super) fn record_smoke(p: &Processor, track: &mut SmokeTrack, centre: Vec3, yaw: f32, on: bool) -> bool {
    if body(p.spec.block, p.tier).is_none() {
        return false;
    }
    for (k, a) in anchors(p.spec.block, p.tier).iter().enumerate().filter(|_| on) {
        match a.kind {
            AnchorKind::Smoke => track.record(
                smoke::source_key(smoke::TAG_PROCESSOR, p.pos, ANCHOR_KEY | k as u8),
                local(centre, yaw, a.at),
                a.size,
                smoke::seed(p.pos),
                1.0,
                smoke::KIND_CHIMNEY,
            ),
            AnchorKind::Display => {}
        }
    }
    true
}
