// The latest scan as it is lit in the world (SCAN-VIEW): which deposits glow and how strongly, the wave of light that wakes
// them, the one the player looks at (`focus`) and the one marked (`tracked`). It goes out after `LIT` seconds, so it is
// not in the way (user, 2026-12-29), and `hidden` (a setting) keeps it dark. Read once a reading from the engine
// (`prospect_records`, `scan_shapes`; layouts in crates/engine/src/prospect.rs and prospect/view.rs) and shared by what
// draws it (render/scan-pass.ts), its tags (scan-tags.ts), the pointer (scan-pointer.ts) and the card (prospect.ts).
// No DOM and no GL, tested in web/test/scan-echo.test.mjs.
//
// Veins and lodes get the whole show; an outcrop (there are ten times as many) only glows, and only near the player,
// unless the scan is for one ore and has nothing better. To show another figure: append it to the engine's record, read
// it in `readDeposits`.

import type { ScanDeposit, ScanFrame } from '../render/scan-pass';
import type { Game } from '../wasm/engine.js';

export const OUTCROP = 2;
/** `prospect_kind` of a scan (the core drill is 2). */
export const SCAN = 1;
/** Seconds the wave takes to its rim: this and one more for every `WAVE_FAR` blocks. */
const WAVE_BASE = 0.7;
const WAVE_FAR = 90;
/** Seconds from the ping until everything is dark again, the fade at the end included. */
export const LIT = 6;
/** Seconds a deposit takes to light up once the wave reaches it, and to fade at the end. */
const RISE = 0.45;
const FADE = 2;
/** An outcrop glows this strongly, within this many blocks of the player. */
const OUTCROP_GLOW = 0.4;
const OUTCROP_NEAR = 28;
/** How near the crosshair (CSS pixels) a deposit, its beam or its tag must be to be looked at. */
const FOCUS_PX = 80;
/** The tag stands this high over the ground: a share of the distance, so it keeps clear of the land, within limits. */
const TAG_RISE = 0.2;
const TAG_LOW = 2.2;
const TAG_HIGH = 10;

/** What the pointer leads to: a deposit, or (`deposit` null) far ground that can hold the ore looked for. */
export interface Target {
  name: string;
  x: number;
  z: number;
  deposit: ScanDeposit | null;
}

type Project = (x: number, y: number, z: number) => [number, number] | null;
type Point = [number, number, number];

/** How high over the ground a deposit's beam ends and its tag stands, seen from `dist` blocks away. */
export function tagRise(dist: number): number {
  return Math.min(TAG_HIGH, Math.max(TAG_LOW, dist * TAG_RISE));
}

/** The scan's deposits from the engine's two flat lists (`n` and `m` numbers a deposit). */
export function readDeposits(records: Int32Array, n: number, shapes: Float32Array, m: number, origin: ArrayLike<number>,
  name: (ore: number, tier: number) => string): ScanDeposit[] {
  const out: ScanDeposit[] = [];
  for (let i = 0, j = 0; i + n <= records.length; i += n, j += m) {
    const [ore, tier, dx, dz, depth, , units, minutes, rank, nth] = records.subarray(i, i + n);
    const [rx, ry, rz, ground, colour] = shapes.subarray(j, j + 5);
    const x = origin[0] + dx + 0.5, y = origin[1] - depth + 0.5, z = origin[2] + dz + 0.5;
    out.push({
      id: `${ore}:${tier}:${x}:${y}:${z}`,
      name: name(ore, tier), ore, tier, rank, units, minutes, nth, x, y, z,
      radii: [rx, ry, rz], ground, colour, rim: shapes.slice(j + 5, j + m),
      dist: Math.hypot(dx, dz),
    });
  }
  return out;
}

/** Nearest first, with every vein or lode before any outcrop. */
export function byUse(a: ScanDeposit, b: ScanDeposit): number {
  return Number(a.tier === OUTCROP) - Number(b.tier === OUTCROP) || a.dist - b.dist;
}

/** One entry per ore: its best deposit (`byUse`), how many veins and lodes there are, and what they hold together. */
export function perOre(deposits: ScanDeposit[]): { best: ScanDeposit; count: number; units: number }[] {
  const ores = new Map<number, { best: ScanDeposit; count: number; units: number }>();
  for (const d of [...deposits].sort(byUse)) {
    let o = ores.get(d.ore);
    if (!o) ores.set(d.ore, (o = { best: d, count: 0, units: 0 }));
    if ((d.tier === OUTCROP) !== (o.best.tier === OUTCROP)) continue;
    o.count++;
    o.units += d.units;
  }
  return [...ores.values()];
}

export class ScanEcho {
  deposits: ScanDeposit[] = [];
  /** The veins and lodes of the scan (its outcrops when it has nothing else), nearest first: what tags and Shift+U go through. */
  candidates: ScanDeposit[] = [];
  /** The deposit looked at, while the scan is lit. */
  focus: ScanDeposit | null = null;
  tracked: Target | null = null;
  /** Whether the player chose `tracked` (else it is the nearest). */
  chosen = false;
  advanced = false;
  /** The player wants none of it drawn; the card and the pointer still tell. */
  hidden = false;
  range = 0;
  private readonly game: Game;
  private read = '';
  private pings: number;
  private pingedAt = -Infinity;
  /** When each deposit was reached by the wave (ms), so a second ping doesn't put out what still glows. */
  private readonly born = new Map<string, number>();
  private wave: { origin: Point; heights: Float32Array; spokes: number } | null = null;
  private blocks: { id: string; cells: Int32Array; fields: number } | null = null;

  constructor(game: Game) {
    this.game = game;
    this.pings = game.scan_pings();
  }

  /** Seconds the wave takes from the player to the range. */
  private get travel(): number {
    return WAVE_BASE + this.range / WAVE_FAR;
  }

  /** Whether the scan is still lit. */
  lit(now: number): boolean {
    return now < this.pingedAt + LIT * 1000;
  }

  /** Whether the pointer goes to the nearest by itself: in a scan for one ore (the nearest of any ore helps nobody). */
  private get auto(): boolean {
    return this.game.scan_filter() !== 0;
  }

  /** Reads a new scan or a changed filter. Call every frame before drawing; true when something changed. */
  update(now: number): boolean {
    const g = this.game;
    if (g.prospect_kind() !== SCAN) return false;
    const pings = g.scan_pings();
    const pinged = pings !== this.pings;
    if (pinged) {
      this.pings = pings;
      if (!this.lit(now)) this.born.clear();
      this.pingedAt = now;
    }
    const read = `${g.prospect_seq()}:${g.scan_filter()}`;
    if (read === this.read && !pinged) return false;
    this.read = read;
    this.range = g.scan_range();
    this.advanced = g.scan_detailed();
    const o = g.prospect_origin();
    if (pinged) {
      this.wave = { origin: [o[0] + 0.5, o[1], o[2] + 0.5], heights: g.scan_wave(), spokes: g.scan_wave_spokes() };
      this.blocks = null; // what was mined since shows
    }
    this.deposits = readDeposits(g.prospect_records(), g.prospect_fields(), g.scan_shapes(), g.scan_shape_fields(), o,
      (ore, tier) => g.deposit_label(ore, tier));
    for (const d of this.deposits) {
      if (!this.born.has(d.id)) this.born.set(d.id, this.pingedAt + (d.dist / Math.max(1, this.range)) * this.travel * 1000);
    }
    const sorted = [...this.deposits].sort(byUse);
    const deep = sorted.filter((d) => d.tier !== OUTCROP);
    this.candidates = deep.length || g.scan_filter() === 0 ? deep : sorted;
    this.aim();
    return true;
  }

  /** Sets the pointer: the chosen deposit while the scan still has it, else the nearest if the pointer is automatic. */
  private aim(): void {
    const kept = this.chosen && this.deposits.find((d) => d.id === this.tracked?.deposit?.id);
    this.chosen = !!kept;
    this.point(kept || (this.auto ? this.candidates[0] : null) || null);
  }

  private point(d: ScanDeposit | null): void {
    this.tracked = d && { name: d.name, x: d.x, z: d.z, deposit: d };
  }

  /** Leads the pointer to far ground that can hold the ore (none is in range). */
  pointFar(name: string, x: number, z: number): void {
    this.chosen = false;
    this.tracked = { name, x, z, deposit: null };
  }

  /** U: marks the deposit looked at, else the nearest; with one marked (and no other looked at) takes the mark away. */
  toggle(): void {
    const other = this.focus && !this.isMarked(this.focus) ? this.focus : null;
    const mark = other ?? (this.chosen ? null : this.candidates[0] ?? null);
    this.chosen = !!mark;
    this.point(mark ?? (this.auto ? this.candidates[0] : null) ?? null);
  }

  /** Shift+U: moves the mark to the next deposit, nearest first, and after the last to the nearest again. */
  next(): void {
    if (this.candidates.length === 0) return;
    const i = this.chosen ? this.candidates.findIndex((d) => this.isMarked(d)) + 1 : 0;
    this.point(this.candidates[i % this.candidates.length]);
    this.chosen = true;
  }

  isMarked(d: ScanDeposit): boolean {
    return this.chosen && d.id === this.tracked?.deposit?.id;
  }

  /** How strongly `d` glows now, 0 to 1, for a player `away` blocks from it. The marked one never fades. */
  glow(d: ScanDeposit, now: number, away: number): number {
    if (this.hidden) return 0;
    const rise = Math.min(1, Math.max(0, (now - (this.born.get(d.id) ?? now)) / 1000 / RISE));
    const left = (this.pingedAt - now) / 1000 + LIT;
    const fade = this.isMarked(d) ? 1 : Math.min(1, Math.max(0, left / FADE));
    const small = d.tier === OUTCROP && !this.candidates.includes(d);
    const near = small ? OUTCROP_GLOW * Math.min(1, Math.max(0, (OUTCROP_NEAR - away) / 8)) : 1;
    return rise * (2 - rise) * fade * near;
  }

  /** Finds the deposit looked at: the one whose body, beam or tag shows nearest the middle of a `w` × `h` view. */
  look(now: number, eye: Point, project: Project, w: number, h: number): void {
    let best = FOCUS_PX;
    this.focus = null;
    for (const d of this.candidates) {
      const away = Math.hypot(d.x - eye[0], d.z - eye[2]);
      if (this.glow(d, now, away) < 0.2) continue;
      const a = project(d.x - eye[0], d.y - eye[1], d.z - eye[2]);
      const b = project(d.x - eye[0], d.ground + tagRise(away) - eye[1], d.z - eye[2]);
      const px = a && b ? toSegment(w / 2, h / 2, a, b) : b ? Math.hypot(b[0] - w / 2, b[1] - h / 2)
        : a ? Math.hypot(a[0] - w / 2, a[1] - h / 2) : Infinity;
      if (px < best) {
        best = px;
        this.focus = d;
      }
    }
  }

  /** What the renderer draws this frame, or null when nothing is lit. */
  frame(now: number, eye: Point): ScanFrame | null {
    if (this.hidden) return null;
    const since = (now - this.pingedAt) / 1000;
    const wave = this.wave && since < this.travel
      ? { ...this.wave, reach: since / this.travel, range: this.range } : null;
    if (!wave && !this.lit(now) && !this.chosen) return null;
    const items: ScanFrame['items'] = [];
    for (const d of this.deposits) {
      const away = Math.hypot(d.x - eye[0], d.z - eye[2]);
      const glow = this.glow(d, now, away);
      if (glow <= 0.01) continue;
      items.push({ deposit: d, glow, focus: d === this.focus || this.isMarked(d) ? 1 : 0, beam: d.tier !== OUTCROP || this.candidates.includes(d), rise: tagRise(away) });
    }
    return { items, wave, sharp: this.advanced, blocks: this.openBlocks(), time: now / 1000 };
  }

  /** An advanced scan shows the deposit looked at (else the marked one) block by block. */
  private openBlocks(): ScanFrame['blocks'] {
    const d = this.focus ?? (this.chosen ? this.tracked?.deposit : null);
    if (!d || !this.advanced) return null;
    if (this.blocks?.id !== d.id) {
      this.blocks = { id: d.id, cells: this.game.scan_blocks(d.nth), fields: this.game.scan_block_fields() };
    }
    return this.blocks;
  }
}

/** The distance of (x, y) to the line between `a` and `b`. */
function toSegment(x: number, y: number, a: [number, number], b: [number, number]): number {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(a[0] + t * dx - x, a[1] + t * dy - y);
}
