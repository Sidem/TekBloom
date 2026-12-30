// The satellites beside the world map (worldmap.ts): a bar per kind (how many of the most that stay up), unfolding to a
// row per satellite with the way it flies and where it is; bright ones cover the player now. Pointing at a row rings its
// footprint on the map, clicking it centres the map there, and Deorbit brings one, or a kind's all, down. That can't be
// undone, so the button asks once more in place. Everything comes from the engine (`satellite_list`, api/orbit.rs); rows
// are kept by satellite and updated in place, so one never moves under the pointer. Hidden while none is up.

import './map-orbit.css';
import type { Game } from '../wasm/engine.js';
import { button, h } from './dom';
import { compass } from './map-pin-list';
import { COVER_TINTS } from './map-marks';

/** How long Deorbit waits for its second click, in ms. */
const SURE_MS = 3000;
/** An arrow pointing north, turned to a satellite's heading. */
const ARROW = '<svg viewBox="0 0 16 16" fill="currentColor"><path d="M8 1.5 13 14 8 11 3 14Z"/></svg>';

interface Sat {
  key: string;
  kind: number;
  launched: number;
  from: [number, number];
  x: number;
  z: number;
  over: boolean;
  way: [number, number];
}

interface Row {
  el: HTMLElement;
  spot: HTMLElement;
  way: HTMLElement;
  text: HTMLElement;
}

interface Kind {
  el: HTMLElement;
  fill: HTMLElement;
  count: HTMLElement;
  list: HTMLElement;
  reach: number;
}

export class MapOrbit {
  readonly el = h('section', 'mo hidden');
  private readonly kinds: Kind[];
  private readonly rows = new Map<string, Row>();
  private readonly most: number;
  private sats: Sat[] = [];
  /** The satellite whose row is pointed at. */
  private picked = '';

  /** `show` centres the map on a column. */
  constructor(private readonly game: Game, private readonly show: (x: number, z: number) => void) {
    this.most = game.satellite_limit();
    this.el.append(h('h3', '', 'Satellites'));
    this.kinds = game.satellite_kinds().trim().split('\n').map((line, k) => this.kind(k, line.split('\t')));
  }

  private kind(k: number, [name, reach]: string[]): Kind {
    const el = h('div', 'mo-kind'), list = h('div', 'mo-list hidden');
    el.style.setProperty('--tint', COVER_TINTS[k] ?? '#ffffff');
    const fill = h('div', 'mo-fill'), bar = h('div', 'mo-bar'), count = h('span', 'mo-count');
    bar.append(fill);
    const fold = button('mo-fold', '', () => fold.setAttribute('aria-expanded', String(!list.classList.toggle('hidden'))));
    fold.setAttribute('aria-expanded', 'false');
    fold.title = `Each covers ${reach} blocks around the ground below it. At most ${this.most} stay up: one more brings the oldest down.`;
    fold.append(h('span', 'mo-name', name), bar, count);
    const head = h('div', 'mo-head');
    head.append(fold, deorbitButton('Deorbit all', `Deorbit every ${name.toLowerCase()} satellite`, () => this.game.deorbit_kind(k)));
    el.append(head, list);
    this.el.append(el);
    return { el, fill, count, list, reach: Number(reach) };
  }

  /** Reads the satellites again and updates the list. */
  refresh(): void {
    this.sats = this.read();
    this.el.classList.toggle('hidden', this.sats.length === 0);
    this.kinds.forEach((kind, k) => {
      const n = this.sats.filter((s) => s.kind === k).length;
      kind.el.classList.toggle('hidden', n === 0);
      kind.fill.style.width = `${(n / this.most) * 100}%`;
      kind.count.textContent = `${n}/${this.most}`;
    });
    const up = new Set(this.sats.map((s) => s.key));
    for (const [key, row] of this.rows) {
      if (up.has(key)) continue;
      row.el.remove();
      this.rows.delete(key);
      if (this.picked === key) this.picked = '';
    }
    for (const s of this.sats) this.place(s, this.rows.get(s.key) ?? this.row(s));
  }

  private read(): Sat[] {
    const flat = this.game.satellite_list(), n = this.game.satellite_fields(), out: Sat[] = [];
    for (let i = 0; i < flat.length; i += n) {
      const [kind, launched, fx, fz, x, z, over, vx, vz] = flat.subarray(i, i + n);
      out.push({ key: `${launched},${fx},${fz}`, kind, launched, from: [fx, fz], x, z, over: over === 1, way: [vx, vz] });
    }
    return out;
  }

  private row(s: Sat): Row {
    const el = h('div', 'mo-row'), way = h('span', 'mo-way'), text = h('span');
    way.innerHTML = ARROW;
    const spot = button('mo-spot', '', () => {
      const now = this.sats.find((o) => o.key === s.key);
      if (now) this.show(now.x, now.z);
    });
    spot.append(way, text);
    el.append(spot, deorbitButton('Deorbit', 'Bring it down: it burns up', () => this.game.deorbit(s.launched, ...s.from)));
    const pick = (on: boolean) => (this.picked = on ? s.key : this.picked === s.key ? '' : this.picked);
    el.addEventListener('pointerenter', () => pick(true));
    el.addEventListener('pointerleave', () => pick(false));
    el.addEventListener('focusin', () => pick(true));
    el.addEventListener('focusout', () => pick(false));
    this.kinds[s.kind].list.append(el);
    const row = { el, spot, way, text };
    this.rows.set(s.key, row);
    return row;
  }

  private place(s: Sat, row: Row): void {
    const dx = s.x - this.game.player_x(), dz = s.z - this.game.player_z();
    const far = `${Math.round(Math.hypot(dx, dz) / 10) * 10} blocks ${compass(dx, dz)}`;
    if (row.text.textContent !== far) row.text.textContent = far;
    row.spot.classList.toggle('over', s.over);
    row.spot.title = s.over ? 'Over you now' : 'Out of reach of you now';
    row.way.style.transform = `rotate(${Math.atan2(s.way[0], -s.way[1])}rad)`;
  }

  /** Marks the point below each satellite (while `all` show) and rings the picked one; `perBlock` is canvas px a block. */
  draw(c: CanvasRenderingContext2D, at: (x: number, z: number) => [number, number], px: number, perBlock: number, all: boolean): void {
    for (const s of this.sats) {
      const picked = s.key === this.picked;
      if (!all && !picked) continue;
      const [x, y] = at(s.x, s.z);
      c.save();
      c.translate(x, y);
      c.strokeStyle = c.fillStyle = COVER_TINTS[s.kind] ?? '#ffffff';
      if (picked) {
        c.beginPath();
        c.arc(0, 0, this.kinds[s.kind].reach * perBlock, 0, 2 * Math.PI);
        c.globalAlpha = 0.16;
        c.fill();
        c.globalAlpha = 1;
        c.lineWidth = 2.5 * px;
        c.stroke();
      }
      // The satellite: a body between two panels, flying the way it goes.
      c.rotate(Math.atan2(s.way[0], -s.way[1]));
      const u = (picked ? 1.6 : 1) * px;
      c.fillRect(-1.5 * u, -2.5 * u, 3 * u, 5 * u);
      c.fillRect(-7 * u, -1.5 * u, 4.5 * u, 3 * u);
      c.fillRect(2.5 * u, -1.5 * u, 4.5 * u, 3 * u);
      c.restore();
    }
  }
}

/** A button that does `act` on its second click: the first only asks, and it forgets that after `SURE_MS`. */
function deorbitButton(label: string, title: string, act: () => void): HTMLButtonElement {
  let timer = 0;
  const calm = () => {
    window.clearTimeout(timer);
    timer = 0;
    b.textContent = label;
    b.classList.remove('sure');
  };
  const b = button('mo-down', label, () => {
    if (timer) {
      calm();
      act();
      return;
    }
    b.textContent = 'Sure?';
    b.classList.add('sure');
    timer = window.setTimeout(calm, SURE_MS);
  });
  b.title = title;
  return b;
}
