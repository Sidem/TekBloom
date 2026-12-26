//! Saving and loading worlds for the host, which stores the bytes (format: `save.rs`), plus the
//! figures its world list shows.

use wasm_bindgen::prelude::*;

use crate::action::Action;
use crate::net::Role;
use crate::worldgen::{WorldGen, DEPOSITS_LATEST, WORLDGEN_VERSION};
use crate::{Game, TICK};

#[wasm_bindgen]
impl Game {
    /// The whole world as bytes.
    pub fn save(&self) -> Vec<u8> {
        self.save_bytes()
    }

    /// A game from `save()` bytes, without the co-op guests the host had when it saved. Throws a
    /// message a player can read if the bytes can't be loaded.
    pub fn load(bytes: &[u8], view_radius: u32) -> Result<Game, String> {
        let mut game = Game::from_save(bytes, view_radius)?;
        game.release_guests();
        Ok(game)
    }

    /// A world's save bytes as a file for the player to keep: with their prospected deposits (`known_deposits`), their
    /// explored map (`explored_map`) and their pins (any bytes). `load` reads it like a save.
    pub fn world_file(save: &[u8], known: &[i32], map: &[u8], pins: &[u8]) -> Vec<u8> {
        crate::save::notes::attach(save, known, map, pins)
    }

    /// The pins in the file this world was loaded from, as `world_file` got them; empty without any.
    pub fn file_pins(&self) -> Vec<u8> {
        self.file_pins.clone()
    }

    pub fn seed(&self) -> u32 {
        self.sim.world.generator().seed()
    }

    /// The primary terrain (`ground`) generator version this world was made with (1 = before Milestone 4).
    pub fn worldgen_version(&self) -> u32 {
        self.sim.world.generator().version()
    }

    /// The generator layer versions `[ground, water, cover, deposits, extras]`.
    pub fn worldgen_layers(&self) -> Vec<u32> {
        self.sim.world.generator().layers().all().to_vec()
    }

    /// The `deposits` layer version of this world.
    pub fn deposits_version(&self) -> u32 {
        self.sim.world.generator().layers().deposits
    }

    /// The newest generator version that added ores.
    pub fn latest_deposits_version(&self) -> u32 {
        DEPOSITS_LATEST
    }

    /// The newest overall world generator version.
    pub fn latest_worldgen_version(&self) -> u32 {
        WORLDGEN_VERSION
    }

    /// Whether this world can take newer ores (host/solo only).
    pub fn can_upgrade_deposits(&self) -> bool {
        !matches!(self.role, Role::Client(_)) && self.sim.upgraded_layers().is_some()
    }

    /// The names of the ores an upgrade would bring to this world: "Natural Gas, Clay and Kaolin"; empty when none.
    pub fn new_deposits(&self) -> String {
        let gen = self.sim.world.generator();
        let Some(to) = self.sim.upgraded_layers() else { return String::new() };
        crate::ore_guide::added(gen, &WorldGen::with_layers(gen.seed(), to))
    }

    /// Queues upgrading this world's `deposits` layer to the newest version (host/solo only).
    pub fn upgrade_deposits(&mut self) {
        if self.can_upgrade_deposits() {
            self.act(Action::UpgradeDeposits);
        }
    }

    /// Real-time seconds played in this world (unaffected by accelerated sleep ticks).
    pub fn play_seconds(&self) -> f64 {
        self.play_ticks as f64 * TICK
    }
}
