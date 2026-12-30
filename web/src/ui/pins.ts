// Map pins: the player's own marks on world columns, kept with the world's record in the browser (save/session.ts), never in
// the save: like prospected deposits, pins are the player's memory, not the world. Two sorts:
// - Colour pins: six, one of each colour. "Go there": a column of light in the world (scope.ts sends them to the engine) and
//   held to the corner map's rim when out of range. Placing a colour that is out already moves it.
// - Stamps: as many as wanted (up to `MAX_STAMPS`), on the maps only: an ore of the engine's ore guide (`ore_guide`, so names
//   and colours stay the engine's) or a symbol (pin-symbols.ts).
// How they look is pin-art.ts, placing them on the map pin-palette.ts, which of them show map-filter.ts. Tested in
// web/test/pins.test.mjs. To add a stamp: a row in pin-symbols.ts.

import type { Game } from '../wasm/engine.js';
import { hex } from './map-marks.ts';
import { SYMBOLS } from './pin-symbols.ts';

export interface Pin {
  x: number;
  /** The ground's top block, when the telescope set it; others have none and the engine looks the ground up. */
  y?: number;
  z: number;
  /** A `PinKind.id`. */
  kind: string;
  note: string;
}

export type PinGroup = 'colour' | 'ore' | 'symbol';

export interface PinKind {
  id: string;
  label: string;
  color: string;
  group: PinGroup;
  /** An ore stamp's ore (its block id). */
  ore?: number;
  /** A symbol stamp's shape (pin-symbols.ts). */
  path?: string;
}

/** The groups as the map's filter names them. */
export const PIN_GROUPS: readonly [PinGroup, string][] = [['colour', 'Color pins'], ['ore', 'Ore stamps'], ['symbol', 'Other stamps']];

/** Far apart from each other and from the players' arrows (cyan and orange, player-arrow.ts). */
const COLOURS: PinKind[] = [
  ['red', 'Red', '#ff3b30'], ['yellow', 'Yellow', '#ffdc1e'], ['green', 'Green', '#35d94c'],
  ['blue', 'Blue', '#2f62ff'], ['violet', 'Violet', '#b23cff'], ['white', 'White', '#ffffff'],
].map(([id, label, color]) => ({ id: `pin-${id}`, label: `${label} pin`, color, group: 'colour' as const }));

const SYMBOL_KINDS: PinKind[] = SYMBOLS.map((s) => ({ ...s, group: 'symbol' as const }));
/** What a pin of a kind this version doesn't know is shown as. */
const FALLBACK = SYMBOL_KINDS.find((k) => k.id === 'note')!;
/** Most stamps kept per world; the oldest makes room. */
const MAX_STAMPS = 1000;

/** The group of a pin kind by its id alone. */
export function pinGroup(kindId: string): PinGroup {
  return kindId.startsWith('pin-') ? 'colour' : kindId.startsWith('ore-') ? 'ore' : 'symbol';
}

export class Pins {
  readonly kinds: readonly PinKind[];
  private pins: Pin[];
  private readonly listeners: (() => void)[] = [];
  private readonly game: Game;

  constructor(game: Game, saved: Pin[] | undefined) {
    this.game = game;
    const ores = game.ore_guide().trim().split('\n').map((line) => line.split('\t'));
    this.kinds = [
      ...COLOURS,
      ...ores.map(([id, color, name]): PinKind => ({ id: `ore-${id}`, label: name, color: hex(Number(color)), group: 'ore', ore: Number(id) })),
      ...SYMBOL_KINDS,
    ];
    this.pins = (saved ?? []).filter((p) => Number.isFinite(p.x) && Number.isFinite(p.z));
  }

  get list(): readonly Pin[] {
    return this.pins;
  }

  /** The colour pins that are out. */
  get coloured(): Pin[] {
    return this.pins.filter((p) => pinGroup(p.kind) === 'colour');
  }

  /** Calls `fn` after every change. */
  subscribe(fn: () => void): void {
    this.listeners.push(fn);
  }

  kind(id: string): PinKind {
    return this.kinds.find((k) => k.id === id) ?? FALLBACK;
  }

  /** What a pin is called: its note, else its kind. */
  label(p: Pin): string {
    return p.note || this.kind(p.kind).label;
  }

  /** The colour to place next: the first one free, else the one placed longest ago. */
  nextColour(): string {
    const out = this.coloured;
    return COLOURS.find((k) => !out.some((p) => p.kind === k.id))?.id ?? out[0].kind;
  }

  /** Places `pin`. A colour that is out moves there (and keeps its name unless the new one has one). */
  add(pin: Pin): void {
    if (pinGroup(pin.kind) === 'colour') {
      const old = this.pins.find((p) => p.kind === pin.kind);
      this.pins = this.pins.filter((p) => p !== old);
      this.pins.push(old && !pin.note ? { ...pin, note: old.note } : pin);
    } else {
      const stamps = this.pins.filter((p) => pinGroup(p.kind) !== 'colour');
      if (stamps.length >= MAX_STAMPS) this.pins.splice(this.pins.indexOf(stamps[0]), 1);
      this.pins.push(pin);
    }
    this.game.map_pinned(); // a tutorial task's job is done
    this.changed();
  }

  rename(pin: Pin, note: string): void {
    pin.note = note;
    this.changed();
  }

  remove(pin: Pin): void {
    this.pins = this.pins.filter((p) => p !== pin);
    this.changed();
  }

  private changed(): void {
    this.listeners.forEach((fn) => fn());
  }
}
