//! The gather, the fork and the grip stay in the kiln's cell, and the pipe's frame is a proper one at every turn.

use super::*;
use crate::math::IVec3;

fn cross(a: Vec3, b: Vec3) -> Vec3 {
    Vec3::new(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x)
}

#[test]
fn the_pipe_runs_over_its_fork_inside_the_cell() {
    let pipe = variant(GLASS_KILN, "pipe", 0).unwrap();
    let end = pipe.centre[1] + f64::from(pipe.size[1]) / 2.0;
    for dir in 0..4 {
        for k in 0..8 {
            let f = pipe_axes(axes(dir), f64::from(k));
            assert!((cross(f[0], f[1]) - f[2]).length() < 1e-9);
            let tip = point(axes(dir), GATHER) + f[1] * end;
            assert!([tip.x, tip.y, tip.z].iter().all(|v| v.abs() <= 0.5), "heading {dir}: {tip:?}");
        }
    }
    let ball = f64::from(variant(GLASS_KILN, "gather", 0).unwrap().size[2]) / 2.0;
    assert!(GATHER[2] + ball * BIG <= 0.5);
}

#[test]
fn only_glass_is_gathered_on_the_pipe_and_it_grows() {
    use crate::recipes::MACHINE_RECIPES;
    let spec = super::super::super::spec(GLASS_KILN).unwrap();
    let row = |c: Category| MACHINE_RECIPES.iter().position(|r| r.category == c).unwrap() as u16;
    let gather = variant(GLASS_KILN, "gather", 0).unwrap();
    let size = |batch, progress| {
        let mut p = Processor::new(IVec3::ZERO, spec, 0);
        (p.batch, p.progress) = (batch, progress);
        let mut out = Vec::new();
        draw_kiln(&p, &mut out, Vec3::new(0.0, 0.0, 0.0), 0.0);
        out.chunks_exact(crate::factory::INSTANCE_FLOATS)
            .find(|r| (r[11] as u32) >> crate::factory::MESH_SHIFT == gather.id)
            .map(|r| crate::factory::shape_of(r).3[1])
    };
    let glass = Some(row(Category::Glassmaking));
    let (small, big) = (size(glass, 0).unwrap(), size(glass, 100_000).unwrap());
    assert!(small < big && big <= gather.size[1] + 1e-4, "{small} {big}");
    assert_eq!(size(Some(row(Category::Firing)), 1000), None);
    assert_eq!(size(None, 0), None);
}
