//! The rolls pull inward, stay where they are when it stops, and it shows items and coins only while it works.

use super::*;
use crate::factory::{INSTANCE_FLOATS, MESH_SHIFT};
use crate::item::{ItemId, IRON_INGOT};
use crate::math::IVec3;

fn recycler() -> Processor {
    let mut p = Processor::new(IVec3::ZERO, super::super::super::spec(RECYCLER).unwrap(), 0);
    p.input.add(IRON_INGOT, 4);
    p.speed = 1000;
    p
}

fn drawn(p: &Processor, time: f64) -> Vec<Vec<f32>> {
    let mut out = Vec::new();
    draw_recycler(p, &mut out, Vec3::new(0.0, 0.0, 0.0), 0.0, time);
    out.chunks_exact(INSTANCE_FLOATS).map(<[f32]>::to_vec).collect()
}

#[test]
fn rolls_turn_only_while_it_works_and_keep_their_place() {
    let mut p = recycler();
    let roll = variant(RECYCLER, "roll", 0).unwrap().id;
    let rolls = |p: &Processor, time| {
        let all = drawn(p, time);
        let found: Vec<_> = all.into_iter().filter(|r| (r[11] as u32) >> MESH_SHIFT == roll).collect();
        assert_eq!(found.len(), 2);
        found
    };
    p.status = Status::Working;
    rolls(&p, 1.0);
    let later = rolls(&p, 1.05);
    assert_ne!(later, rolls(&p, 1.1));
    p.status = Status::NoPower;
    let stopped = rolls(&p, 1.15);
    assert_eq!(stopped, rolls(&p, 9.0));
}

#[test]
fn the_tops_of_the_rolls_move_towards_each_other() {
    let frame = axes(0);
    let top = |angle| about_x(frame, angle)[1].z;
    assert!(top(-0.1) < 0.0 && top(0.1) > 0.0, "front roll back, back roll forward");
    const { assert!(ROLL[2] > BACK_ROLL) };
}

#[test]
fn it_shows_food_and_coins_only_while_it_works() {
    let mut p = recycler();
    p.status = Status::NoPower;
    let idle = drawn(&p, 2.0).len();
    p.status = Status::Working;
    assert!(drawn(&p, 2.0).len() >= idle + MEALS + COINS);
    p.input.take(0, 4);
    assert!(p.input.slots.iter().all(|s| s.item == ItemId::NONE || s.is_empty()));
    assert!(drawn(&p, 2.0).len() >= idle + COINS);
}
