// The small pieces every scan readout is made of (the card, the tags in the world, the pointer), so that an ore, a size,
// a depth and a direction look the same in all three: the ore's icon, the five-step size bar, figures and arrows.

import './scan-bits.css';
import { lampColour } from '../render/scan-pass';
import type { Game } from '../wasm/engine.js';
import { h } from './dom';

/** Steps of the size bar: the engine's `rank` (crates/engine/src/prospect/view.rs) runs from 1 to this. */
const SIZE_STEPS = 5;
const SIZE_WORDS = ['tiny', 'small', 'medium', 'big', 'huge'];
const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

export type Icon = (item: number) => HTMLCanvasElement;

/** About `n` ore units, in a few figures: "2,200", "134k", "2.9M". */
export function units(n: number): string {
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1000) return `${Math.round(n / 1000)}k`;
  return Math.round(n / 10) * 10 === 0 ? '<10' : `${Math.round(n / 10) * 10}`;
}

/** How long a full-speed mine takes to work a deposit out: "40 min", "9 h", "2 days". */
export function duration(minutes: number): string {
  if (minutes < 90) return `${Math.max(1, minutes)} min`;
  if (minutes < 48 * 60) return `${Math.round(minutes / 60)} h`;
  return `${Math.round(minutes / 1440)} days`;
}

/** How far down (or up) `y` lies from `from`: "↓ 31". */
export function depth(from: number, y: number): string {
  const d = Math.round(from - y);
  return d >= 0 ? `↓ ${d}` : `↑ ${-d}`;
}

/** The direction of (dx, dz), clockwise from north (-z) like the player's yaw, and its compass name. */
export function bearing(dx: number, dz: number): { turn: number; name: string } {
  const turn = Math.atan2(dx, -dz);
  return { turn, name: COMPASS[((Math.round(turn / (Math.PI / 4)) % 8) + 8) % 8] };
}

/** An ore's light (what its glow, beam and ring are drawn in) as a CSS colour. */
export function cssColour(rgb: number): string {
  return `rgb(${lampColour(rgb).map((c) => Math.round(Math.min(1, c) * 255)).join(' ')})`;
}

/** An ore's own block icon. */
export function oreIcon(game: Game, icon: Icon, ore: number): HTMLElement {
  const from = icon(game.block_item(ore));
  const el = h('canvas', 'scan-icon');
  el.width = from.width;
  el.height = from.height;
  el.getContext('2d')!.drawImage(from, 0, 0);
  el.title = game.ore_name(ore);
  return el;
}

/** The size bar: `rank` of five steps, each taller than the last. */
export function sizeBar(rank: number): HTMLElement {
  const el = h('span', 'scan-size');
  el.title = `Size: ${SIZE_WORDS[rank - 1] ?? ''}`;
  for (let i = 1; i <= SIZE_STEPS; i++) el.append(h('i', i <= rank ? 'on' : ''));
  return el;
}

/** Sets text only when it changed, so an unmoving readout costs no layout. */
export function setText(el: HTMLElement, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}
