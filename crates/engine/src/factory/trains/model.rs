//! Where a train is and how it looks: poses along its path, and the locomotive and wagons on them. The cars and their
//! axles are the Sculta models of the two items (`tools/sculta/items/trains.mjs`); each axle turns by the distance driven
//! over its own radius.
//! Presentation only. A car sits between the poses of its front and its rear (so it follows a bend), at the
//! rails' height.

use crate::factory::pose::{about_x, point};
use crate::factory::render::push_box;
use crate::factory::sculta;
use crate::item::{ItemId, LOCOMOTIVE, WAGON};
use crate::math::{IVec3, Vec3};

use super::{Factory, Train, CAR_MM, LOCO_MM};

/// Samples used to turn an arc length along an edge into a curve parameter.
const SAMPLES: usize = 24;
/// The top of the steel rails, from a node's centre (`rail/curve.rs`: rails at -0.38, 0.08 thick).
pub(crate) const RAIL_TOP: f64 = -0.34;

/// A wagon's heap of goods: where the hold's floor is, and how high the heap stands with a little and full.
const HOLD: f64 = 0.77;
const HEAP_MIN: f64 = 0.06;
const HEAP_HIGH: f64 = 0.33;
impl Factory {
    /// The point `back_mm` behind the front of `t`, in world coordinates (a node's cell centre is the line the
    /// track follows); `None` if the track is gone.
    pub(super) fn point_back(&self, t: &Train, back_mm: i64) -> Option<Vec3> {
        let mut left = back_mm;
        let mut at = t.head;
        for &(a, b) in t.path.iter().rev() {
            if left <= at {
                return self.point_on(a, b, at - left);
            }
            left -= at;
            at = self.edge_mm(a, b)?;
        }
        let &(a, b) = t.path.first()?;
        self.point_on(a, b, 0).or_else(|| self.point_on(b, a, 0))
    }

    /// The front of `t`.
    pub(super) fn head_point(&self, t: &Train) -> Option<Vec3> {
        self.point_back(t, 0)
    }

    /// The point `mm` along the track from node `a` towards `b`.
    fn point_on(&self, a: IVec3, b: IVec3, mm: i64) -> Option<Vec3> {
        let curve = self.run(a, b)?;
        let want = mm as f64 / 1000.0;
        let (mut prev, mut so_far) = (curve.at(0.0), 0.0);
        for i in 1..=SAMPLES {
            let (t0, t1) = ((i - 1) as f64 / SAMPLES as f64, i as f64 / SAMPLES as f64);
            let p = curve.at(t1);
            let step = (p - prev).length();
            if so_far + step >= want || i == SAMPLES {
                let f = if step > 1e-9 { ((want - so_far) / step).clamp(0.0, 1.0) } else { 0.0 };
                return Some(curve.at(t0 + (t1 - t0) * f));
            }
            so_far += step;
            prev = p;
        }
        None
    }

    /// Where car `car` of `t` stands (0 the locomotive, then the wagons), relative to `eye`. Not inlined: drawing,
    /// aiming and the outline each call it (one copy in the wasm).
    #[inline(never)]
    pub(super) fn car_pose(&self, t: &Train, car: u8, eye: Vec3) -> Option<Pose> {
        let car = i64::from(car);
        let (from, to) = if car == 0 { (0, LOCO_MM) } else { (LOCO_MM + (car - 1) * CAR_MM, LOCO_MM + car * CAR_MM) };
        let (front, rear) = (self.point_back(t, from)?, self.point_back(t, to)?);
        Some(Pose::new((front + rear) * 0.5 - eye, front - rear))
    }

    /// Draws every car of every train within `range` of the camera at `eye`; an open wagon shows a heap of what it
    /// carries most of, as high as it is full.
    pub(in crate::factory) fn write_train_models(&self, out: &mut Vec<f32>, eye: Vec3, _time: f64, range: f64) {
        for t in &self.trains {
            for car in 0..=t.cars {
                let Some(pose) = self.car_pose(t, car, eye).filter(|p| p.mid.length() <= range) else { continue };
                pose.draw(out, if car == 0 { LOCOMOTIVE } else { WAGON }, f64::from(t.odo) / 1000.0);
                if let Some((layer, fill)) = Factory::heap(t, car) {
                    let (h, crown) = (HEAP_MIN + HEAP_HIGH * fill, (HEAP_MIN + HEAP_HIGH * fill) * 0.5);
                    pose.slab(out, HOLD, [0.7, h as f32, 2.1], layer);
                    pose.slab(out, HOLD + h, [0.42, crown as f32, 1.5], layer);
                }
            }
        }
    }
}

/// Where a car stands: its centre (camera-relative, or in the world for an eye at the origin), its turn and slope, and
/// its axes.
pub(super) struct Pose {
    pub(super) mid: Vec3,
    yaw: f64,
    pitch: f64,
    pub(super) right: Vec3,
    pub(super) up: Vec3,
    pub(super) fwd: Vec3,
}

impl Pose {
    /// A car centred at camera-relative `mid`, its nose along `d` (rear to front).
    fn new(mid: Vec3, d: Vec3) -> Pose {
        let run = d.x.hypot(d.z).max(1e-9);
        let (yaw, pitch) = (d.x.atan2(-d.z), d.y.atan2(run));
        let (sy, cy, sp, cp) = (yaw.sin(), yaw.cos(), pitch.sin(), pitch.cos());
        let (right, fwd) = (Vec3::new(cy, 0.0, sy), Vec3::new(sy * cp, sp, -cy * cp));
        Pose { mid, yaw, pitch, right, up: Vec3::new(-sy * sp, cp, cy * sp), fwd }
    }

    /// A point of the car: x to the right, y above the rails, z backwards from its centre; camera-relative.
    fn point(&self, x: f64, y: f64, z: f64) -> Vec3 {
        self.mid + self.right * x + self.up * (RAIL_TOP + y) - self.fwd * z
    }

    /// Draws the car modelled as `item` after `driven` blocks, its axles turned by it.
    fn draw(&self, out: &mut Vec<f32>, item: ItemId, driven: f64) {
        let Some(model) = sculta::item(item) else { return };
        let frame = [self.right * -1.0, self.up, self.fwd];
        let rails = self.point(0.0, 0.0, 0.0);
        model.body.push(out, rails, frame, 0);
        for piece in model.pieces {
            for &[x, y, z] in piece.seats {
                let turned = (driven / y) % std::f64::consts::TAU;
                piece.mesh.push(out, rails + point(frame, [x, y, z]), about_x(frame, turned), 0);
            }
        }
    }

    /// A box of goods of `size` standing `y` above the rails in the middle of the car.
    fn slab(&self, out: &mut Vec<f32>, y: f64, size: [f32; 3], layer: u16) {
        push_box(
            out,
            self.point(0.0, y + f64::from(size[1]) / 2.0, 0.0),
            self.yaw as f32,
            size,
            0.0,
            [layer; 3],
            false,
        );
        let n = out.len();
        out[n - 4] += self.pitch as f32;
    }
}
