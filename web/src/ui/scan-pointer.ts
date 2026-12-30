// The scanner's pointer at the top centre: an arrow to the deposit marked with U (or, looking for one ore, to
// the nearest one), whatever is in hand. Which one that is lives in scan-echo.ts; right over it the
// arrow gives way to how far down it lies. Beside it, the keys that take the mark away or move it on. Far ground that can hold an ore shows as a rough distance.

import type { Game } from '../wasm/engine.js';
import { h } from './dom';
import { keyLabels } from './keyboard-layout';
import { bearing, depth, type Icon, oreIcon, setText, sizeBar } from './scan-bits';
import type { ScanEcho } from './scan-echo';
import { renderControlChip } from './target-controls';

/** Within this many blocks (horizontally) of the deposit it is right below. */
const ARRIVED = 4;
/** Within this many blocks of far ground (not a deposit) the pointer says to scan again. */
const ARRIVED_FAR = 48;

export class ScanPointer {
  private readonly el = h('div', 'prospect-track hidden');
  private readonly what = h('span', 'prospect-track-what');
  private readonly arrow = h('span', 'scan-arrow', '↑');
  private readonly away = h('span', 'scan-figure');
  private readonly deep = h('span', 'scan-figure scan-depth');
  private readonly keys = h('span', 'prospect-next hidden');
  private shown = '';
  private keysShown = '';

  constructor(private readonly game: Game, private readonly icon: Icon) {
    this.el.append(this.what, this.arrow, this.away, this.deep, this.keys);
    document.getElementById('hud-top')!.append(this.el);
    keyLabels.subscribe(() => (this.keysShown = ''));
  }

  /** Points from where the player stands and faces now. Call every frame. */
  update(echo: ScanEcho): void {
    const t = echo.tracked;
    this.el.classList.toggle('hidden', !t);
    if (!t) return;
    const g = this.game, d = t.deposit;
    const key = d?.id ?? t.name;
    if (key !== this.shown) {
      this.shown = key;
      this.what.replaceChildren(...(d ? [oreIcon(g, this.icon, d.ore), h('span', '', t.name), sizeBar(d.rank)] : [h('span', '', t.name)]));
    }
    const dx = t.x - g.player_x(), dz = t.z - g.player_z();
    const dist = Math.hypot(dx, dz), near = dist < (d ? ARRIVED : ARRIVED_FAR);
    const { turn, name } = bearing(dx, dz);
    this.arrow.classList.toggle('hidden', near);
    this.arrow.style.transform = `rotate(${turn - g.yaw()}rad)`;
    if (d) setText(this.away, near ? 'right here' : `${Math.round(dist)} m ${name}`);
    else setText(this.away, near ? 'you are there: scan again' : `about ${Math.round(dist / 10) * 10} m ${name}`);
    setText(this.deep, d ? depth(g.player_y(), d.y) : '');
    const at = d ? echo.candidates.findIndex((c) => c.id === d.id) + 1 : 0, all = echo.candidates.length;
    const chips = d ? [{ spec: 'U', label: echo.chosen ? 'Unmark' : 'Mark' }] : [];
    if (d && all > 1) chips.push({ spec: 'Shift+U', label: at > 0 ? `Next (${at}/${all})` : 'Next' });
    const more = chips.map((c) => c.label).join('|');
    if (more !== this.keysShown) {
      this.keysShown = more;
      this.keys.classList.toggle('hidden', more === '');
      this.keys.replaceChildren(...chips.map(renderControlChip));
    }
  }
}
