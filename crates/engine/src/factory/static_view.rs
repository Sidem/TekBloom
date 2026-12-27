//! Static/dynamic split for factory rendering: what is cached with a chunk (`static_boxes/`) and what is written every
//! frame, by the lists of `chunk_index.rs`. Steady frames pay zero cost for static geometry and cull dynamic machines
//! (riding belt items, near tier studs, animated processor parts) at chunk granularity. Presentation helper only: reads
//! `Factory`, never mutates core state.

use crate::chunk::CHUNK_SIZE;
use crate::math::{IVec3, Vec3};
use crate::view_cone::ViewCone;

use super::belt::BELT_ITEM_RANGE;
use super::chunk_index::{ChunkIndex, ChunkMembers};
use super::render::{models_in_view, MODEL_REACH};
use super::{box_label, router_model, tier_mark, Factory, Machine};

/// Half the diagonal of a 32³ chunk plus a small overhang margin, for coarse chunk-sphere culling.
const CHUNK_HALF_DIAG: f64 = 30.0;
/// How far a belt's riding items reach from its cell centre (lifts and drops carry them a cell up or down).
const BELT_REACH: f64 = 2.0;
impl Factory {
    /// Writes all static factory boxes for one chunk `m` relative to `origin` (`chunk * 32`).
    pub(crate) fn write_chunk_static(&self, m: &ChunkMembers, origin: Vec3, out: &mut Vec<f32>) {
        let rel = |p: IVec3| p.as_vec3() + Vec3::new(0.5, 0.5, 0.5) - origin;
        for &i in &m.belts {
            let b = &self.belts[i as usize];
            let r = rel(b.pos);
            b.frame_static(out, r);
            self.write_belt_accent(out, i as usize, r);
        }
        for &i in &m.poles {
            let p = &self.poles[i as usize];
            let r = rel(p.pos);
            if p.is_cable() {
                self.write_cable_one(out, i as usize, r);
            } else {
                p.write_static(out, r);
                self.write_pole_accent(out, i as usize, r);
            }
        }
        for &i in &m.processors {
            let p = &self.processors[i as usize];
            p.write_static(out, rel(p.pos));
        }
        for &i in &m.miners {
            let miner = &self.miners[i as usize];
            miner.write_static(out, rel(miner.pos));
        }
        for &i in &m.generators {
            let g = &self.generators[i as usize];
            g.write_static(out, rel(g.pos));
        }
        for &i in &m.storages {
            let s = &self.storages[i as usize];
            s.write_static(out, rel(s.pos));
        }
        for &i in &m.routers {
            let r = &self.routers[i as usize];
            router_model::draw_static(r, out, rel(r.pos));
        }
        for &i in &m.pipework {
            let p = &self.pipework[i as usize];
            p.write_static(out, rel(p.pos));
        }
        for &i in &m.rails {
            let r = &self.rails[i as usize];
            r.model(out, rel(r.pos), 0.0);
        }
        for &i in &m.nodes {
            let n = &self.nodes[i as usize];
            n.model(out, rel(n.pos), 0.0);
        }
        for &i in &m.sensors {
            let s = &self.sensors[i as usize];
            s.write_static(out, rel(s.pos));
        }
        out.extend_from_slice(&m.span_boxes);
    }

    /// Writes only the dynamic and near-camera factory box instances within `range` of `eye` and inside `cone`, using
    /// `index` to skip out-of-range or unseen chunks and static-only machines.
    pub(crate) fn write_dynamic_instances(
        &self,
        index: &ChunkIndex,
        out: &mut Vec<f32>,
        eye: Vec3,
        time: f64,
        range: f64,
        cone: &ViewCone,
    ) {
        let range2 = range * range;
        let belt_range = range.min(BELT_ITEM_RANGE);
        let belt_range2 = belt_range * belt_range;
        let belt_chunk_max2 = (belt_range + CHUNK_HALF_DIAG).powi(2);
        let box_label_range = range.min(box_label::DRAW_RANGE);
        let box_label_range2 = box_label_range * box_label_range;
        let box_label_chunk_max2 = (box_label_range + CHUNK_HALF_DIAG).powi(2);
        let chunk_max2 = (range + CHUNK_HALF_DIAG).powi(2);
        let near_max2 = (tier_mark::DETAIL + CHUNK_HALF_DIAG).powi(2);
        let half = f64::from(CHUNK_SIZE) * 0.5;
        for (&c, m) in &index.chunks {
            let mid = (c * CHUNK_SIZE).as_vec3() + Vec3::new(half, half, half) - eye;
            let dist2 = mid.x * mid.x + mid.y * mid.y + mid.z * mid.z;
            if dist2 > chunk_max2 || !cone.sees(mid, CHUNK_HALF_DIAG + MODEL_REACH) {
                continue;
            }
            if dist2 <= belt_chunk_max2 {
                for &i in &m.belts {
                    let b = &self.belts[i as usize];
                    if b.items.is_empty() {
                        continue;
                    }
                    let rel = b.pos.as_vec3() + Vec3::new(0.5, 0.5, 0.5) - eye;
                    if rel.x * rel.x + rel.y * rel.y + rel.z * rel.z <= belt_range2 && cone.sees(rel, BELT_REACH) {
                        b.write_items(out, rel);
                    }
                }
            }
            if dist2 <= near_max2 {
                for &i in &m.stud_belts {
                    let b = &self.belts[i as usize];
                    let rel = b.pos.as_vec3() + Vec3::new(0.5, 0.5, 0.5) - eye;
                    if cone.sees(rel, BELT_REACH) {
                        b.write_studs(out, rel);
                    }
                }
                for &i in &m.collar_poles {
                    let p = &self.poles[i as usize];
                    let rel = p.pos.as_vec3() + Vec3::new(0.5, 0.5, 0.5) - eye;
                    if cone.sees(rel, 2.0) {
                        p.write_dynamic(out, rel);
                    }
                }
                for &i in &m.routers {
                    let r = &self.routers[i as usize];
                    let rel = r.pos.as_vec3() + Vec3::new(0.5, 0.5, 0.5) - eye;
                    if cone.sees(rel, 2.0) {
                        router_model::draw_dynamic(r, out, rel, time);
                    }
                }
            }
            for &i in &m.breakers {
                let p = &self.poles[i as usize];
                let rel = p.pos.as_vec3() + Vec3::new(0.5, 0.5, 0.5) - eye;
                if rel.x * rel.x + rel.y * rel.y + rel.z * rel.z <= range2 && cone.sees(rel, 2.0) {
                    p.write_dynamic(out, rel);
                }
            }
            for &i in &m.sensors {
                let s = &self.sensors[i as usize];
                let rel = s.pos.as_vec3() + Vec3::new(0.5, 0.5, 0.5) - eye;
                if rel.x * rel.x + rel.y * rel.y + rel.z * rel.z <= range2 && cone.sees(rel, 1.0) {
                    s.write_dynamic(out, rel);
                }
            }
            for &i in &m.processors {
                let p = &self.processors[i as usize];
                let rel = p.pos.as_vec3() + Vec3::new(0.5, 0.5, 0.5) - eye;
                if rel.x * rel.x + rel.y * rel.y + rel.z * rel.z <= range2 && cone.sees(rel, MODEL_REACH) {
                    // A panel turns with the sun, which may be behind the machines' clock.
                    let sun =
                        if p.spec.block == crate::block::SOLAR_PANEL { self.held as f64 * crate::TICK } else { 0.0 };
                    p.write_dynamic(out, rel, time - sun);
                }
            }
            for &i in &m.miners {
                let miner = &self.miners[i as usize];
                let rel = miner.pos.as_vec3() + Vec3::new(0.5, 0.5, 0.5) - eye;
                if rel.x * rel.x + rel.y * rel.y + rel.z * rel.z <= range2 && cone.sees(rel, 2.0) {
                    miner.write_dynamic(out, rel, time);
                }
            }
            for &i in &m.generators {
                let g = &self.generators[i as usize];
                let rel = g.pos.as_vec3() + Vec3::new(0.5, 0.5, 0.5) - eye;
                if rel.x * rel.x + rel.y * rel.y + rel.z * rel.z <= range2 && cone.sees(rel, 2.0) {
                    g.write_dynamic(out, rel, time);
                }
            }
            if dist2 <= box_label_chunk_max2 {
                for &i in &m.storages {
                    let s = &self.storages[i as usize];
                    let rel = s.pos.as_vec3() + Vec3::new(0.5, 0.5, 0.5) - eye;
                    if rel.x * rel.x + rel.y * rel.y + rel.z * rel.z <= box_label_range2 && cone.sees(rel, 2.0) {
                        s.write_dynamic(out, rel);
                    }
                }
            }
            for &i in &m.dynamic_pipes {
                let p = &self.pipework[i as usize];
                let rel = p.pos.as_vec3() + Vec3::new(0.5, 0.5, 0.5) - eye;
                if rel.x * rel.x + rel.y * rel.y + rel.z * rel.z <= range2 && cone.sees(rel, 2.0) {
                    p.write_dynamic(out, rel, time);
                }
            }
        }
        models_in_view(&self.labs, out, eye, time, range, cone);
        // Not culled: a quarry's moving bridge and drill hang across its pit, past `MODEL_REACH`; quarries are few.
        for q in &self.quarries {
            let rel = q.pos.as_vec3() + Vec3::new(0.5, 0.5, 0.5) - eye;
            if rel.x * rel.x + rel.y * rel.y + rel.z * rel.z <= range2 {
                q.write_dynamic(out, rel, time);
            }
        }
        self.write_signal_wires(out, eye, range, Some(cone));
        self.write_beams(out, eye, time, range);
        self.write_train_models(out, eye, time, range);
    }
}
