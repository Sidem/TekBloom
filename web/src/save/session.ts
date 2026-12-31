// The world being played: `openWorld` loads the one picked (on the title screen or by the address, launch.ts), `Session`
// autosaves it, and `switchTo` changes worlds. Autosaves run every minute and when the menu opens (gzipped), and when the
// tab is hidden or closed (raw, since there may be no time to compress). A co-op client never saves: the
// world is the host's. Each save also stores the player's notes: the prospected deposits and map pins
// in the world's record, and the explored map (only when it changed) in its own slot; a session restores them, and an
// exported file carries them (export.ts). Switching worlds saves and reloads the page with `?play=<id>`, which is
// simpler and leaner than swapping engines in place (wasm memory never shrinks). Quitting reloads it without (`soloUrl`),
// which shows the title screen.

import { Game } from '../wasm/engine.js';
import type { Pins } from '../ui/pins';
import { latestStamp } from './latest';
import { newWorld, pack, type WorldMeta, type WorldStore } from './store';

const AUTOSAVE_MS = 120_000;
/** Minimum gap between non-urgent background/pause saves so alt-tab + pause never pack twice back-to-back. */
const MIN_SAVE_GAP_MS = 10_000;
/** Seed of the first world a new player gets. */
export const FIRST_SEED = 1337;

export interface Opened {
  game: Game;
  meta: WorldMeta;
  /** True when the world came from a save. */
  restored: boolean;
  /** Something the player should know, such as the backup having been used. */
  notice: string;
}

/** The world for `?seed=`, or a first one. Without storage (`store` null: the browser refused it) its name says so. */
export function firstWorld(store: WorldStore | null, seed: number | null): WorldMeta {
  if (!store) return newWorld('Unsaved world', seed ?? FIRST_SEED);
  return newWorld(seed === null ? 'My world' : `Seed ${seed}`, seed ?? FIRST_SEED);
}

/** Opens `meta`, new or saved, and makes it the latest world. Throws a message a player can read when it can't be
 * loaded; the title screen then offers the others. Without storage it can't be saved. */
export async function openWorld(store: WorldStore | null, meta: WorldMeta, viewRadius: number): Promise<Opened> {
  if (!store) {
    const notice = "This browser doesn't let the game store data, so this world won't be saved.";
    return { game: freshGame(meta, viewRadius), meta, restored: false, notice };
  }
  const opened = await openStored(store, meta, viewRadius);
  await store.put({ ...meta, updated: latestStamp(await store.list()) });
  return opened;
}

async function openStored(store: WorldStore, meta: WorldMeta, viewRadius: number): Promise<Opened> {
  if (meta.slot === null) return { game: freshGame(meta, viewRadius), meta, restored: false, notice: '' };
  try {
    return { game: await load(store, meta, meta.slot, viewRadius), meta, restored: true, notice: '' };
  } catch (err) {
    // The previous save is kept for exactly this.
    const backup = 1 - meta.slot;
    const game = await load(store, meta, backup, viewRadius).catch(() => null);
    if (!game) throw new Error(`"${meta.name}" can't be opened. ${message(err)}`);
    const notice = `The latest save of "${meta.name}" couldn't be loaded (${message(err)}), so the one before it was.`;
    return { game, meta: { ...meta, slot: backup }, restored: true, notice };
  }
}

/** Keeps the open world saved. */
export class Session {
  /** Called with a message when a save fails. */
  onError: (message: string) => void = () => {};
  /** Called each time the engine packed the world, which holds up the frame: how long it took and the bytes. */
  onPacked: (ms: number, bytes: number) => void = () => {};
  private seq = 0;
  private stopped = false;
  /** Game time of the newest save, to skip saving an unchanged world (closing a tab both hides it and
   * closes it). State only changes on ticks, so the same time means the same world. */
  private savedTime: number;
  private lastSavedAt = -Infinity;
  private readonly timer: number;
  private pins: Pins | null = null;
  /** The pins changed since the last save (they may change while no game time passes). */
  private notesChanged = false;
  /** `world_map_version` of the explored map last stored; null until the stored one is back in. */
  private mapVersion: number | null = null;

  constructor(
    private readonly store: WorldStore,
    public meta: WorldMeta,
    private readonly game: Game,
  ) {
    this.savedTime = game.play_seconds();
    game.set_known_deposits(new Int32Array(meta.marks ?? []));
    store
      .readMap(meta.id)
      .then((map) => map && game.set_explored_map(map))
      .catch(() => {})
      .finally(() => (this.mapVersion = game.world_map_version()));
    this.timer = window.setInterval(() => this.savePeriodic(), AUTOSAVE_MS);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.saveNow();
    });
    window.addEventListener('pagehide', () => this.saveNow());
  }

  /** Keeps `pins` with the world's record from now on. */
  keepPins(pins: Pins): void {
    this.pins = pins;
    pins.subscribe(() => (this.notesChanged = true));
  }

  /** Marks the world modified so the next `save()` writes even if no game time passed. */
  markChanged(): void {
    this.notesChanged = true;
  }

  /** Schedules a periodic autosave during browser idle time so it avoids interrupting active frame bursts. */
  private savePeriodic(): void {
    const run = () => { void this.save().catch(() => {}); };
    const ric = (window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback;
    if (ric) ric(run, { timeout: 5000 });
    else run();
  }

  /** Saves, gzipped; resolves once stored, rejects if storing failed (after `onError`). */
  async save(force = false): Promise<void> {
    const time = this.game.play_seconds();
    if (this.skip(time)) return;
    if (!force && !this.notesChanged && performance.now() - this.lastSavedAt < MIN_SAVE_GAP_MS) return;
    const seq = ++this.seq;
    this.lastSavedAt = performance.now();
    const bytes = await pack(this.worldBytes());
    const version = this.game.world_map_version();
    const map = this.mapVersion !== null && version !== this.mapVersion ? await pack(this.game.explored_map()) : undefined;
    // A newer save (e.g. the page closing) overtook this one while it compressed.
    if (seq !== this.seq || this.stopped) return;
    await this.write(bytes, time, map);
    if (map) this.mapVersion = version;
  }

  /** Saves raw bytes at once, for when the page may be about to close. */
  saveNow(): void {
    const time = this.game.play_seconds();
    if (this.skip(time)) return;
    this.seq++;
    this.lastSavedAt = performance.now();
    this.write(this.worldBytes(), time).catch(() => {});
    // The map after the save, which matters more.
    const version = this.game.world_map_version();
    if (this.mapVersion === null || version === this.mapVersion) return;
    this.store.writeMap(this.meta.id, this.game.explored_map()).then(() => (this.mapVersion = version)).catch(() => {});
  }

  /** Saves one last time and stops, before the page switches to another world. */
  async finish(): Promise<void> {
    await this.save(true);
    this.stopped = true;
    window.clearInterval(this.timer);
  }

  private worldBytes(): Uint8Array {
    const start = performance.now(), bytes = this.game.save();
    this.onPacked(performance.now() - start, bytes.length);
    return bytes;
  }

  /** Nothing to save: stopped, unchanged, or a co-op client's copy of the host's world. */
  private skip(time: number): boolean {
    return this.stopped || (time === this.savedTime && !this.notesChanged) || this.game.is_client();
  }

  /** Writes into the slot that isn't newest, keeping the newest as the backup. */
  private async write(bytes: Uint8Array, time: number, map?: Uint8Array): Promise<void> {
    const slot = this.meta.slot === 0 ? 1 : 0;
    const marks = Array.from(this.game.known_deposits());
    const pins = this.pins ? this.pins.list.map((p) => ({ ...p })) : this.meta.pins;
    const creative = this.game.is_creative();
    this.meta = { ...this.meta, updated: Date.now(), playTime: time, slot, marks, pins, blueprints: undefined, creative };
    this.savedTime = time;
    this.notesChanged = false;
    try {
      await this.store.write(this.meta, bytes, map);
    } catch (err) {
      this.savedTime = -1;
      this.onError(`Couldn't save the world: ${message(err)}`);
      throw err;
    }
  }
}

let leaving = false;

/** Whether the page is on its way to another world, saved and asked for by the player: closing it then needs no question. */
export function isLeaving(): boolean {
  return leaving;
}

/** Opens another world (new or saved) from a running one: saves this one and reloads the page into that one. */
export async function switchTo(store: WorldStore, session: Session | null, meta: WorldMeta): Promise<void> {
  await session?.finish();
  await store.put({ ...meta, updated: latestStamp(await store.list()) });
  const url = new URL(soloUrl());
  url.searchParams.set('play', meta.id);
  leaving = true;
  location.assign(url);
}

/** This page's address without what opens a world straight away, so loading it shows the title screen. */
export function soloUrl(): string {
  const url = new URL(location.href);
  for (const name of ['host', 'join', 'relay', 'play', 'seed']) url.searchParams.delete(name);
  return url.href;
}

/** The text of anything thrown: an Error, or the plain string the engine throws. */
export function message(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

/** A world that was never saved starts from its seed, in the mode it was made with (normal: with the opening scene). */
function freshGame(meta: WorldMeta, viewRadius: number): Game {
  if (meta.tutorial) return meta.advanced ? Game.new_advanced_tutorial(viewRadius) : Game.new_tutorial(viewRadius);
  return meta.creative ? Game.new_creative(meta.seed, viewRadius) : Game.new_normal(meta.seed, viewRadius);
}

async function load(store: WorldStore, meta: WorldMeta, slot: number, viewRadius: number): Promise<Game> {
  const bytes = await store.read(meta.id, slot);
  if (!bytes) throw new Error(`"${meta.name}" has no save.`);
  return Game.load(bytes, viewRadius);
}
