// What a recipe still lacks, as small icons in the corner of its build-menu tile (CRAFT-NEED): only things no hand craft
// makes from the pack (the engine's `recipe_short`), so with ingots at hand and no stone, stone is the one icon. Called
// for the tiles on the page showing; it redraws a tile only when its shortfall changed.

import './craft-missing.css';
import type { Game } from '../wasm/engine.js';
import { h } from './dom';

const ICON_PX = 32;
/** A tile shows this many kinds at most: with more missing it is a long way off, not a next step. */
const MOST = 3;

export interface MissingTile {
  readonly id: number;
  readonly root: HTMLElement;
  readonly state: string;
}

export function showMissing(game: Game, t: MissingTile, icon: (item: number) => HTMLCanvasElement): void {
  const short = t.state === 'short' ? game.recipe_short(t.id) : new Uint32Array();
  const items: number[] = [];
  for (let i = 0; i < short.length && items.length < MOST; i += 2) items.push(short[i]);
  const key = items.join();
  if ((t.root.dataset.missing ?? '') === key) return;
  t.root.dataset.missing = key;
  t.root.querySelector('.craft-missing')?.remove();
  if (items.length === 0) return;
  const row = h('span', 'craft-missing');
  row.append(
    ...items.map((item) => {
      const c = h('canvas');
      c.width = c.height = ICON_PX;
      c.getContext('2d')!.drawImage(icon(item), 0, 0, ICON_PX, ICON_PX);
      return c;
    }),
  );
  t.root.append(row);
}
