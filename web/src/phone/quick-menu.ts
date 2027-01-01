// The phone's quick menu: a sheet with every screen and tool as a picture and a word (tiles.ts), one tap each, opened by the
// button beside the map. The world goes on behind it and the crosshair stays where it was, so "Turn" turns what was aimed
// at. A tile that stays on (see yourself, the player list) is lit, and `staying` lists it for the context buttons to end.

import './quick-menu.css';
import { button, h } from '../ui/dom';
import type { Chip } from './context';
import { icon } from './icons';
import type { Presser } from './press';
import { type Tile, TILES } from './tiles';

export class QuickMenu {
  readonly el = h('div', 'phone-menu hidden');
  private readonly presser: Presser;
  /** Tiles that are on, with what ends them. */
  private readonly on = new Map<string, { tile: Tile; el: HTMLElement; end: () => void }>();

  constructor(presser: Presser, creative: boolean) {
    this.presser = presser;
    const sheet = h('div', 'phone-sheet');
    for (const group of TILES) {
      const row = h('div', 'phone-tiles');
      for (const t of group.tiles) {
        if (t.creative && !creative) continue;
        const b = button('phone-tile', '', () => this.pick(t, b));
        b.append(icon(t.icon), h('span', '', t.word));
        row.append(b);
      }
      sheet.append(h('h3', '', group.title), row);
    }
    sheet.append(button('close-btn', '×', () => this.close()));
    this.el.append(sheet);
    // The pad under it must not take these as looking or tapping the world.
    this.el.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.el.addEventListener('click', (e) => e.target === this.el && this.close());
  }

  toggle(): void {
    this.el.classList.toggle('hidden');
  }

  close(): void {
    this.el.classList.add('hidden');
  }

  staying(): Chip[] {
    return [...this.on.values()].map(({ tile }) => ({ spec: tile.spec, label: `End: ${tile.word}` }));
  }

  /** Ends the tile of `spec`; false when it isn't on. */
  end(spec: string): boolean {
    const on = this.on.get(spec);
    if (!on) return false;
    this.on.delete(spec);
    on.el.classList.remove('on');
    on.end();
    return true;
  }

  endAll(): void {
    for (const spec of [...this.on.keys()]) this.end(spec);
  }

  private pick(t: Tile, el: HTMLElement): void {
    this.close();
    if (!t.stays) return this.presser.tap(t.spec);
    if (this.end(t.spec)) return;
    this.on.set(t.spec, { tile: t, el, end: this.presser.press(t.spec) });
    el.classList.add('on');
  }
}
