//! The panel's table follows the sun without leaving its cells or touching the ground, and an accumulator shows how full
//! it is and which way power flows.

use super::super::{spec, Status};
use super::*;
use crate::daytime::{DAY_TICKS, START};
use crate::factory::INSTANCE_FLOATS;
use crate::math::IVec3;

/// Render time at `hour` on the first day.
fn at(hour: u64) -> f64 {
    ((DAY_TICKS * hour / 24 + DAY_TICKS - START) % DAY_TICKS) as f64 * TICK + 1e-6
}

#[test]
fn the_table_faces_east_in_the_morning_and_west_in_the_evening() {
    let lean = |hour| table_axes(at(hour))[1].x;
    assert!(lean(7) > 0.3 && lean(17) < -0.3, "{} {}", lean(7), lean(17));
    assert!(lean(12).abs() < 0.01, "level at noon: {}", lean(12));
    assert!(lean(23) < 0.0 && lean(1) > 0.0, "it swings back by night");
}

#[test]
fn the_table_stays_over_its_cells_and_off_the_ground_all_day() {
    let m = variant(SOLAR_PANEL, "table", 0).expect("an authored table");
    let half = f64::from(m.size[0]) / 2.0;
    for quarter in 0..96 {
        let axes = table_axes(DAY_TICKS as f64 * TICK * f64::from(quarter) / 96.0);
        assert!((axes[0].dot(axes[1])).abs() < 1e-9 && (axes[2].length() - 1.0).abs() < 1e-9);
        // The table's rim: an octagon, its corners cut at x + z = 1.65.
        for (x, z) in [(half, 0.695), (0.695, half), (half, -0.695), (0.695, -half)] {
            for s in [-1.0, 1.0] {
                let p = axes[0] * (s * x) + axes[2] * (s * z) + axes[1] * -0.022;
                assert!(p.x.abs() <= 1.0 && p.z.abs() <= 1.0, "{p:?} is over a neighbour");
                assert!(p.y + JOINT > -0.48, "{p:?} is in the ground");
            }
        }
    }
}

#[test]
fn an_accumulators_columns_stand_as_high_as_its_charge() {
    let mut p = Processor::new(IVec3::ZERO, spec(ACCUMULATOR).unwrap(), 0);
    let draw = |p: &Processor, time| {
        let mut out = Vec::new();
        draw_cells(p, &mut out, Vec3::ZERO, time);
        out
    };
    assert!(draw(&p, 0.0).is_empty(), "an empty one is dark");
    p.store.charge = CHARGE_CAP / 2;
    let half = draw(&p, 0.0);
    assert_eq!(half.len(), INSTANCE_FLOATS, "idle: no rings");
    // The column stands on the cell's floor and its middle is half its height above it.
    assert!((f64::from(half[1]) - (CELL_FLOOR + CELL_HIGH / 4.0)).abs() < 1e-3, "{}", half[1]);
    p.store.charge = CHARGE_CAP;
    assert!((f64::from(draw(&p, 0.0)[1]) - (CELL_FLOOR + CELL_HIGH / 2.0)).abs() < 1e-3);
}

#[test]
fn rings_run_up_while_it_charges_and_down_while_it_gives() {
    let mut p = Processor::new(IVec3::ZERO, spec(ACCUMULATOR).unwrap(), 0);
    (p.store.charge, p.status) = (CHARGE_CAP / 2, Status::Working);
    let ring = |p: &Processor, time| {
        let mut out = Vec::new();
        draw_cells(p, &mut out, Vec3::ZERO, time);
        assert_eq!(out.len(), 2 * INSTANCE_FLOATS);
        out[INSTANCE_FLOATS + 1]
    };
    p.store.taken = 10;
    assert!(ring(&p, 0.6) > ring(&p, 0.5));
    (p.store.taken, p.store.given) = (0, 10);
    assert!(ring(&p, 0.6) < ring(&p, 0.5));
    for t in 0..40 {
        let y = f64::from(ring(&p, f64::from(t) * 0.1));
        assert!((CELL_FLOOR..=CELL_FLOOR + CELL_HIGH).contains(&y), "a ring leaves its cell: {y}");
    }
}
