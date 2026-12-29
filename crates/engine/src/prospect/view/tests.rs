//! What a scan shows in the world: shapes that sit where the deposits are, rough for the basic scanner and true for the
//! advanced one, ground heights that follow the land, and exactly the blocks that are left.

use super::*;
use crate::action::Action;
use crate::item::{ItemId, SCANNER, SCANNER_MK2};
use crate::prospect::tests::hold;
use crate::prospect::SCAN_FIELDS;
use crate::tests::run_until_ready;
use crate::worldgen::WorldGen;

/// A world whose player has just pinged `scanner`.
fn scanned(scanner: ItemId) -> Game {
    let mut g = Game::with_generator(WorldGen::new(2024), 2);
    run_until_ready(&mut g);
    hold(&mut g, scanner);
    press(&mut g);
    g
}

fn press(g: &mut Game) {
    g.left.using = true;
    g.run_ticks(1);
    g.left.using = false;
    g.run_ticks(1);
}

#[test]
fn every_reading_has_a_shape_on_its_ground() {
    for scanner in [SCANNER, SCANNER_MK2] {
        let g = scanned(scanner);
        let (records, shapes) = (g.prospect_records(), g.scan_shapes());
        assert!(!records.is_empty());
        assert_eq!(records.len() / SCAN_FIELDS, shapes.len() / SHAPE_FIELDS);
        let at = g.prospect.origin;
        for (r, s) in records.chunks_exact(SCAN_FIELDS).zip(shapes.chunks_exact(SHAPE_FIELDS)) {
            let (x, z) = (at.x + r[2], at.z + r[3]);
            assert_eq!(s[3], (column_top(&g.sim.world, x, z).0 + 1) as f32, "the beam stands on the ground");
            assert_eq!(s[4], ore_color(r[0] as u16) as f32);
            assert!(s[5..].iter().all(|y| (y - s[3]).abs() < 60.0), "the ring follows the ground");
            assert!((1..=5).contains(&r[8]));
        }
        // An ore looked for keeps the two lists in step.
        let ore = records[0];
        let of_ore = g.scan_shapes_of(|n| records[n * SCAN_FIELDS] == ore);
        assert!(of_ore.chunks_exact(SHAPE_FIELDS).all(|s| s[4] == ore_color(ore as u16) as f32));
    }
}

#[test]
fn the_basic_scanner_shows_a_round_blur_and_the_advanced_one_the_true_shape() {
    for (scanner, advanced) in [(SCANNER, false), (SCANNER_MK2, true)] {
        let mut g = scanned(scanner);
        assert_eq!(g.scan_detailed(), advanced);
        assert_eq!(g.scan_lit_seconds(), lit_seconds(advanced));
        let shapes = g.scan_shapes();
        let mut long = 0;
        for (f, s) in g.prospect.found.iter().zip(shapes.chunks_exact(SHAPE_FIELDS)) {
            let [x, _, z] = f.deposit.radii;
            assert!((s[0] * s[2] - x * z).abs() < 0.01 * x * z, "both cover the ground the deposit does");
            if advanced {
                assert_eq!([s[0], s[1], s[2]], f.deposit.radii);
            } else {
                assert_eq!(s[0], s[2], "no hint which way it runs");
            }
            long += usize::from(x / z > 1.4 || z / x > 1.4);
        }
        assert!(long > 0, "some vein here is long, so the shapes do differ");
        assert_eq!(g.deposit_blocks(0).is_empty(), !advanced, "blocks are the advanced scanner's");
    }
    assert!(lit_seconds(true) > lit_seconds(false));
}

#[test]
fn a_bigger_tier_always_ranks_higher() {
    let mut g = Game::with_generator(WorldGen::new(2024), 2);
    let mut seen = [false; 6];
    for i in -8..=8 {
        for f in g.scan(IVec3::new(i * 150, 70, 0), 96) {
            let r = rank(&f);
            let of_tier = match f.deposit.tier() {
                Tier::Outcrop => 1..=1,
                Tier::Vein => 2..=3,
                Tier::Lode => 4..=5,
            };
            assert!(of_tier.contains(&r));
            seen[r as usize] = true;
        }
    }
    assert_eq!(seen, [false, true, true, true, true, true], "every step of the scale turns up");
}

#[test]
fn the_blocks_shown_are_the_ones_left() {
    let mut g = scanned(SCANNER_MK2);
    // The nearest deposit whose blocks are few enough to dig one of by hand.
    let nth = g.prospect.found.iter().position(|f| f.deposit.tier() == Tier::Outcrop).expect("an outcrop");
    let d = g.prospect.found[nth].deposit;
    let hash = g.sim.state_hash();
    let before = g.deposit_blocks(nth);
    assert_eq!(g.sim.state_hash(), hash, "looking changes nothing");
    assert!(g.sim.factory.deposits.get(&d.key).is_none(), "looking tracks nothing");
    let cells = |blocks: &[i32]| -> Vec<IVec3> {
        blocks.chunks_exact(BLOCK_FIELDS).map(|b| IVec3::new(b[0], b[1], b[2])).collect()
    };
    let all = DepositState::survey(&mut g.sim.world, d);
    assert!(cells(&before).iter().all(|p| all.members().contains(p)));
    assert!(before.chunks_exact(BLOCK_FIELDS).all(|b| b[3] > 0 && b[3] < 64), "each has an open side");

    let dug = cells(&before)[0];
    g.act(Action::BreakBlock { pos: dug });
    g.run_ticks(1);
    let after = cells(&g.deposit_blocks(nth));
    assert!(!after.contains(&dug), "a mined block is gone from the picture");
}

#[test]
fn the_wave_has_ground_under_every_spoke() {
    let g = scanned(SCANNER);
    let wave = g.scan_wave();
    assert_eq!(wave.len(), WAVE_SPOKES * (WAVE_STEPS + 1));
    let feet = g.prospect.origin.y as f32;
    assert!(wave.chunks_exact(WAVE_STEPS + 1).all(|s| (s[0] - feet).abs() <= 1.0), "it starts at the feet");
}

#[test]
fn held_g_pings_on_without_a_new_reading() {
    let mut g = scanned(SCANNER);
    let (seq, pings) = (g.prospect_seq(), g.scan_pings());
    g.left.using = true;
    g.run_ticks(5 * 60);
    assert_eq!(g.prospect_seq(), seq + 1, "one press, one reading");
    assert!(g.scan_pings() >= pings + 3, "but a wave every other second");
}

/// How many deposits a scan lights up, and what asking for its picture costs:
/// `cargo test --release scan_census -- --ignored --nocapture`.
#[test]
#[ignore]
fn scan_census() {
    for seed in [2024, 1337, 7] {
        for (scanner, range) in [(SCANNER, 48), (SCANNER_MK2, 96)] {
            let mut g = Game::with_generator(WorldGen::new(seed), 4);
            run_until_ready(&mut g);
            hold(&mut g, scanner);
            press(&mut g);
            let count = |t: Tier| g.prospect.found.iter().filter(|f| f.deposit.tier() == t).count();
            let (lodes, veins, outcrops) = (count(Tier::Lode), count(Tier::Vein), count(Tier::Outcrop));
            let t = std::time::Instant::now();
            let shapes = g.scan_shapes().len() / SHAPE_FIELDS;
            let t_shapes = t.elapsed();
            let t = std::time::Instant::now();
            g.scan_wave();
            let t_wave = t.elapsed();
            let t = std::time::Instant::now();
            let blocks = g.deposit_blocks(0).len() / BLOCK_FIELDS;
            println!(
                "seed {seed} range {range}: {lodes} lodes {veins} veins {outcrops} outcrops; {shapes} shapes {t_shapes:?}, \
                 wave {t_wave:?}, {blocks} blocks {:?}",
                t.elapsed()
            );
        }
    }
}
