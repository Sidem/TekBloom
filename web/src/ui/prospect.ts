// Prospecting: the card at the left while G works a scanner or core drill (engine `left_hand.rs`: the left hand's, or else
// the right hand's), from the engine's latest reading (`prospect_*`; layouts in crates/engine/src/prospect.rs), and the
// owner of everything a scan shows. A scan is meant to be seen in the world: scan-echo.ts holds what is lit,
// render/scan-pass.ts draws it, scan-tags.ts names it, scan-pointer.ts leads to the marked one. The card only sums it up:
// a row an ore (its best deposit: size, way, distance, depth, and how many there are), or, when the scan is for one ore
// (`scan_filter`: the ore in the right hand, or an advanced scanner's R), a row a deposit. The core drill's exact figures
// are listed here too. To show another figure: append it to the engine's record, read it in scan-echo.ts, add it to `row`.

import './prospect.css';
import type { ComfortStore } from '../comfort/settings';
import type { Renderer } from '../render/renderer';
import type { ScanDeposit, ScanFrame } from '../render/scan-pass';
import type { Game } from '../wasm/engine.js';
import { h } from './dom';
import { bearing, cssColour, depth, duration, type Icon, oreIcon, setText, sizeBar, units } from './scan-bits';
import { perOre, SCAN, ScanEcho } from './scan-echo';
import { ScanPointer } from './scan-pointer';
import { ScanTags } from './scan-tags';
import { type HudControl, renderControlChip } from './target-controls';

/** Rows of a scan for one ore; the rest are only counted. */
const MAX_ROWS = 8;
const COMPASS_LONG = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];

/** A listed deposit, redrawn every frame relative to the player. */
interface Row {
  deposit: ScanDeposit;
  el: HTMLElement;
  arrow: HTMLElement;
  away: HTMLElement;
  deep: HTMLElement;
}

export class ProspectPanel {
  /** Called when a new reading arrives (the host plays the sweep). */
  onReading: (() => void) | null = null;
  readonly echo: ScanEcho;
  private readonly tags: ScanTags;
  private readonly pointer: ScanPointer;
  private readonly el = h('div', 'prospect hidden');
  private readonly title = h('div', 'prospect-title');
  private readonly list = h('div', 'prospect-list');
  private readonly keys = h('div', 'prospect-keys');
  private rows: Row[] = [];
  private seq: number;
  /** What the card shows now: `${device}:${seq}:${filter}`. */
  private shown = '';

  constructor(private readonly game: Game, private readonly renderer: Renderer, comfort: ComfortStore, private readonly icon: Icon) {
    this.echo = new ScanEcho(game);
    comfort.subscribe(() => (this.echo.hidden = !comfort.settings.showScan));
    this.tags = new ScanTags(game, renderer, icon);
    this.pointer = new ScanPointer(game, icon);
    this.el.append(this.title, this.list, this.keys);
    document.getElementById('hud-left')!.append(this.el);
    this.seq = game.prospect_seq();
  }

  /** What the renderer draws of the scan this frame. Call before rendering. */
  frame(now: number): ScanFrame | null {
    const g = this.game;
    if (this.echo.update(now)) this.shown = '';
    return this.echo.frame(now, [g.eye_x(), g.eye_y(), g.eye_z()]);
  }

  /** Call every frame, after rendering. */
  update(now: number): void {
    const g = this.game;
    const seq = g.prospect_seq();
    if (seq !== this.seq) {
      this.seq = seq;
      this.onReading?.();
    }
    const canvas = this.renderer.gl.canvas as HTMLCanvasElement;
    const project = (x: number, y: number, z: number) => this.renderer.project(x, y, z);
    this.echo.look(now, [g.eye_x(), g.eye_y(), g.eye_z()], project, canvas.clientWidth, canvas.clientHeight);
    const device = g.held_device();
    this.el.classList.toggle('hidden', device === 0);
    if (device !== 0) {
      const key = `${device}:${seq}:${g.scan_filter()}`;
      if (key !== this.shown) {
        this.shown = key;
        this.rows = [];
        if (g.prospect_kind() !== device) this.showHowTo(device);
        else if (device === SCAN) this.showScan();
        else this.showDrill();
      }
      this.follow();
    }
    this.tags.update(this.echo, now);
    this.pointer.update(this.echo);
  }

  /** U: marks the deposit looked at or takes the mark away; `step` (Shift+U) moves the mark to the next one. */
  mark(step: boolean): void {
    if (step) this.echo.next();
    else this.echo.toggle();
    const d = this.echo.chosen ? this.echo.tracked?.deposit : null;
    if (d) this.game.deposit_marked(Math.floor(d.x), Math.floor(d.y), Math.floor(d.z)); // a tutorial task's job
  }

  private showHowTo(device: number): void {
    const scanner = device === SCAN;
    this.title.textContent = scanner ? `Scanner · ${this.game.scan_range()} m around` : 'Core drill';
    this.list.replaceChildren();
    this.showKeys(scanner ? [{ spec: 'G', label: 'Find the ore around you' }] : [{ spec: 'Hold G', label: 'Measure the ground under the crosshair' }]);
  }

  private showKeys(controls: HudControl[]): void {
    this.keys.replaceChildren(...controls.map(renderControlChip));
  }

  private showScan(): void {
    const g = this.game, echo = this.echo;
    const filter = g.scan_filter(), advanced = g.scanner_advanced();
    this.title.textContent = `${g.scan_range()} m around${filter ? ` · ${g.ore_name(filter)} only` : ''}`;
    const out: HTMLElement[] = [];
    if (filter === 0) {
      for (const o of perOre(echo.deposits)) out.push(this.row(o.best, echo.advanced ? units(o.units) : '', `×${o.count}`));
    } else {
      const all = echo.candidates;
      for (const d of all.slice(0, MAX_ROWS)) out.push(this.row(d, echo.advanced ? units(d.units) : '', echo.advanced ? duration(d.minutes) : ''));
      if (all.length > MAX_ROWS) out.push(h('p', 'prospect-note', `+${all.length - MAX_ROWS} further off`));
    }
    if (out.length === 0) {
      out.push(h('p', 'prospect-note', (advanced && filter !== 0 && this.farGround(filter)) || 'No ore anywhere near. Try further on.'));
    }
    this.list.replaceChildren(...out);
    const keys = [{ spec: 'G', label: 'Scan' }, { spec: 'U', label: 'Mark' }];
    this.showKeys(advanced ? [...keys, { spec: 'R', label: filter ? 'Next ore' : 'One ore' }] : keys);
  }

  private row(deposit: ScanDeposit, stock: string, last: string): HTMLElement {
    const el = h('div', 'prospect-row');
    const arrow = h('span', 'scan-arrow', '↑'), away = h('span', 'scan-figure'), deep = h('span', 'scan-figure scan-depth');
    const count = h('span', 'scan-figure prospect-count', last);
    el.style.setProperty('--ore', cssColour(deposit.colour));
    const name = h('span', 'prospect-name', this.game.ore_name(deposit.ore));
    el.append(oreIcon(this.game, this.icon, deposit.ore), name, sizeBar(deposit.rank), arrow, away, deep, h('span', 'scan-figure', stock), count);
    el.title = deposit.name;
    this.rows.push({ deposit, el, arrow, away, deep });
    return el;
  }

  /**
   * With one ore filtered and none of it in range: the way to the nearest ground that can hold it (the engine reads
   * the world's biome map, so this works for unexplored ground). Aims the pointer there and returns the note.
   */
  private farGround(ore: number): string {
    const g = this.game;
    const name = g.ore_name(ore).toLowerCase();
    const [x, z, dist] = g.ore_bearing(ore);
    if (x === undefined) return `No ${name} anywhere near, and none known within about 3,000 blocks.`;
    this.echo.pointFar(`${g.ore_name(ore)} ground`, x + 0.5, z + 0.5);
    if (dist === 0) return `This ground can hold ${name}. Move on a little and scan again.`;
    const [ox, , oz] = g.prospect_origin();
    const way = COMPASS_LONG[((Math.round(bearing(x - ox, z - oz).turn / (Math.PI / 4)) % 8) + 8) % 8];
    return `No ${name} here. Ground that holds it lies ${way}: follow the pointer and scan again on the way.`;
  }

  private showDrill(): void {
    const g = this.game;
    const [x, y, z] = g.prospect_origin();
    const r = g.prospect_records();
    const n = g.prospect_fields();
    this.title.textContent = `Core sample · x ${x}, z ${z}, from y ${y} down`;
    const rows: HTMLElement[] = [];
    for (let i = 0; i < r.length; i += n) {
      const [ore, tier, left, total, held, top, bottom] = r.subarray(i, i + n);
      const row = h('div', 'prospect-row prospect-sample');
      const figures = `${left.toLocaleString()} of ${total.toLocaleString()} blocks · ${held.toLocaleString()} units`;
      row.append(
        oreIcon(g, this.icon, ore),
        h('span', 'prospect-name', g.deposit_label(ore, tier)),
        h('span', 'scan-figure', top === bottom ? `y ${top}` : `y ${bottom} to ${top}`),
        h('span', 'prospect-figures', left === 0 ? 'worked out' : figures),
      );
      rows.push(row);
    }
    if (rows.length === 0) rows.push(h('p', 'prospect-note', 'No ore beneath this spot.'));
    this.list.replaceChildren(...rows);
    this.showKeys([{ spec: 'Hold G', label: 'Measure' }]);
  }

  /** Points each listed deposit's arrow and distance from where the player stands and faces now. */
  private follow(): void {
    const g = this.game;
    const px = g.player_x(), py = g.player_y(), pz = g.player_z(), yaw = g.yaw();
    const marked = this.echo.tracked?.deposit?.id;
    for (const { deposit: d, el, arrow, away, deep } of this.rows) {
      const { turn, name } = bearing(d.x - px, d.z - pz);
      arrow.style.transform = `rotate(${turn - yaw}rad)`;
      setText(away, `${Math.round(Math.hypot(d.x - px, d.z - pz))} m ${name}`);
      setText(deep, depth(py, d.y));
      el.classList.toggle('pointed', d.id === marked);
    }
  }
}
