// Exporting worlds as gzipped `.ocworld` files: the Worlds panel's Export button (`ui/worlds.ts`) and the
// "save before closing" prompt (`ui/leave-prompt.ts`) share it. The open world is saved first, so the file is its
// newest state; other worlds export the save they were left in. A file also carries the player's notes on the world, which
// the browser keeps beside it: the explored map, the prospected deposits and the pins (engine `save/notes.rs`).

import { Game } from '../wasm/engine.js';
import { readPins } from './pin-notes';
import { newWorld, pack, type WorldMeta, type WorldStore } from './store';
import type { Session } from './session';

/** Downloads one world's newest save with its map. Throws a message a player can read when there is nothing to export. */
export async function exportWorld(store: WorldStore, session: Session | null, w: WorldMeta): Promise<void> {
  if (w.id === session?.meta.id) await session.save();
  const meta = await store.get(w.id);
  const bytes = meta?.slot != null ? await store.read(meta.id, meta.slot) : null;
  if (!meta || !bytes) throw new Error(`"${w.name}" hasn't been saved yet, so there's nothing to export.`);
  const map = (await store.readMap(meta.id)) ?? new Uint8Array();
  const pins = new TextEncoder().encode(JSON.stringify(meta.pins ?? []));
  const file = Game.world_file(bytes, new Int32Array(meta.marks ?? []), map, pins);
  const url = URL.createObjectURL(new Blob([(await pack(file)) as Uint8Array<ArrayBuffer>]));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${w.name.replace(/[\\/:*?"<>|]/g, '_')}.ocworld`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Downloads every world that has a save, one file each (a browser may ask first to allow several downloads).
 * Returns how many were exported. */
export async function exportAll(store: WorldStore, session: Session | null): Promise<number> {
  let n = 0;
  for (const w of await store.list()) {
    if (w.slot === null && w.id !== session?.meta.id) continue;
    await exportWorld(store, session, w).catch(() => undefined);
    n++;
  }
  return n;
}

/** Adds the world in a file's bytes (unpacked) to the store under `name`, with the notes it carries. The engine reads it
 * once, which checks it and gives its seed and time. Throws the engine's message when it can't be loaded. */
export async function importWorld(store: WorldStore, bytes: Uint8Array, name: string): Promise<WorldMeta> {
  const game = Game.load(bytes, 2);
  try {
    const meta: WorldMeta = {
      ...newWorld(name, game.seed(), game.is_creative()),
      tutorial: game.is_tutorial(),
      advanced: game.is_advanced_tutorial(),
      playTime: game.play_seconds(),
      slot: 0,
      marks: Array.from(game.known_deposits()),
      pins: readPins(new TextDecoder().decode(game.file_pins())),
    };
    await store.write(meta, await pack(game.save()), await pack(game.explored_map()));
    return meta;
  } finally {
    game.free();
  }
}
