// Minimap in the HUD's top-right corner: the engine's top-down image of the loaded world (minimap.rs,
// one pixel per block column, north up, centred on the local player) in a round frame, an arrow for the
// local player's facing and one per co-op player (pinned to the rim when out of range). The image is
// redrawn at most 4 times a second and only when the engine says it changed, the marks a frame later so a slow machine
// never pays for both at once; the ore, deposit and
// machine marks (`minimap_marks`, colours from the engine), power lines (map-power.ts) and the player's pins (pins.ts; colour pins out of
// range sit on the rim, pointing the way, stamps show in range only) go on an overlay canvas at the same rate, clipped by the round
// frame; the map filters (map-filter.ts) hide marks and pins, and resting the cursor on one shows what it is
// (map-info.ts, while the cursor is free: in a menu or panel). Under it sit the XYZ readout with its facing signs (compass.ts), the season chip (season-chip.ts) and the weather chip (weather-chip.ts). N toggles them all for this page only: a new game or reload always starts with the map shown. Hidden, a small map button with its key
// stays in the corner, so a map turned off by accident can be found again. While shown, `update` puts it back if
// anything else hid or removed it, and repaints the image every time, changed or not: a browser may blank a canvas.
// It sets `--map-space` on #hud so the other top-right HUD items move below it.

import './minimap.css';
import type { Game } from '../wasm/engine.js';
import { button, h } from './dom';
import { drawMark } from './map-marks.ts';
import { MINIMAP_PIN, PinArt } from './pin-art';
import { type Pin, pinGroup, type Pins } from './pins.ts';
import { ME, OTHER, playerArrow } from './player-arrow';
import { Compass, COMPASS_PX } from './compass';
import { CHIP_PX, SeasonChip } from './season-chip';
import { WEATHER_CHIP_PX, WeatherChip } from './weather-chip';
import type { MapFilter } from './map-filter';
import { infoAt, type MapInfo } from './map-info';
import { drawPowerLines } from './map-power';

const REDRAW_MS = 250;
const MARKS_IDLE_MS = 1500;
/** The local player's arrow, small enough to leave the ground around it in sight. */
const ME_SCALE = 0.6;
/** How near (CSS px) the pointer must rest to a mark or a pin for the info box. */
const HOVER_PX = 7;
const FRAME_PX = 150; // must match .minimap in minimap.css
const MAP_SPACE_PX = FRAME_PX + 12 + 6 + COMPASS_PX + 6 + CHIP_PX + 6 + WEATHER_CHIP_PX; // the map, XYZ, season, weather
const BUTTON_SPACE_PX = 34 + 12; // the button shown instead; its size is in minimap.css

export class Minimap {
  private readonly el = h('div', 'minimap');
  private readonly canvas = h('canvas', 'mm-image');
  private readonly ctx: CanvasRenderingContext2D;
  /** Deposit and machine marks, drawn at the screen's resolution over the image. */
  private readonly overlay = h('canvas', 'mm-marks');
  private readonly marks: CanvasRenderingContext2D;
  private readonly me = playerArrow('mm-arrow', ME, ME_SCALE, true);
  /** Shown while the map is off. */
  private readonly restore = button('mm-restore', '', () => this.toggle());
  private readonly others: SVGSVGElement[] = [];
  private readonly compass: Compass;
  private readonly chip: SeasonChip;
  private readonly weather: WeatherChip;
  private readonly size: number;
  private lastDraw = -Infinity;
  private lastMarks = -Infinity;
  private lastYaw = Number.NaN;
  private drawnOnce = false;
  /** The image was just drawn around `centre`: its marks go on in the next frame. */
  private marksDue = false;
  private marksDirty = true;
  private centre: [number, number] = [0, 0];
  private shown = true;

  constructor(
    private readonly game: Game,
    private readonly memory: WebAssembly.Memory,
    private readonly pins: Pins,
    private readonly art: PinArt,
    private readonly filter: MapFilter,
    private readonly info: MapInfo,
  ) {
    this.size = game.minimap_size();
    this.canvas.width = this.canvas.height = this.size;
    this.ctx = this.canvas.getContext('2d')!;
    this.overlay.width = this.overlay.height = Math.round(FRAME_PX * (window.devicePixelRatio || 1));
    this.marks = this.overlay.getContext('2d')!;
    this.el.append(this.canvas, this.overlay, this.me, h('span', 'mm-north', 'N'));
    this.compass = new Compass(game);
    this.chip = new SeasonChip(game);
    this.weather = new WeatherChip(game);
    this.restore.title = 'Show the map (N)';
    this.restore.append(h('span', 'mm-restore-icon'), h('kbd', '', 'N'));
    this.mount();
    this.show(true);
    this.el.addEventListener('pointermove', (e) => this.hover(e));
    this.el.addEventListener('pointerleave', () => info.hide());
    filter.subscribe(() => {
      this.lastDraw = -Infinity;
      this.marksDirty = true;
    });
    pins.subscribe(() => (this.marksDirty = true));
  }

  toggle(): void {
    this.shown = !this.shown;
    this.show(this.shown);
  }

  /** Call every frame: turns the arrows, and redraws the image when it's due and changed. */
  update(now: number): void {
    if (!this.shown) return;
    if (!this.el.isConnected) this.mount();
    if (this.el.classList.contains('hidden')) this.show(true); // hidden by something other than N: bring it back
    const g = this.game;
    const yaw = g.yaw();
    if (yaw !== this.lastYaw) {
      this.lastYaw = yaw;
      this.me.style.transform = `rotate(${yaw}rad)`;
    }
    this.compass.update();
    this.chip.update();
    this.weather.update(now);
    if (this.marksDue) {
      this.marksDue = false;
      this.marksDirty = false;
      this.lastMarks = now;
      this.drawMarks(g.minimap_marks());
      this.placeOthers(g.minimap_players());
      return;
    }
    if (now - this.lastDraw < REDRAW_MS) return;
    this.lastDraw = now;
    const changed = g.minimap_redraw();
    if (changed || !this.drawnOnce) {
      this.drawnOnce = true;
      this.centre = [Math.floor(g.player_x()), Math.floor(g.player_z())];
      const bytes = this.size * this.size * 4;
      const view = new Uint8ClampedArray(this.memory.buffer, g.minimap_ptr(), bytes);
      this.ctx.putImageData(new ImageData(view, this.size, this.size), 0, 0);
      this.marksDue = true;
    } else if (this.marksDirty || now - this.lastMarks >= MARKS_IDLE_MS) {
      this.marksDue = true;
    }
  }

  private mount(): void {
    document.getElementById('hud')!.append(this.el, this.compass.el, this.chip.el, this.weather.el, this.restore);
  }

  private show(on: boolean): void {
    this.restore.classList.toggle('hidden', on);
    this.el.classList.toggle('hidden', !on);
    this.compass.el.classList.toggle('hidden', !on);
    this.chip.el.classList.toggle('hidden', !on);
    this.weather.el.classList.toggle('hidden', !on);
    this.lastDraw = -Infinity;
    this.drawnOnce = false;
    this.marksDirty = true;
    document.getElementById('hud')!.style.setProperty('--map-space', `${on ? MAP_SPACE_PX : BUTTON_SPACE_PX}px`);
  }

  /** Engine marks at their columns' centres on the image, then pins (on the rim when out of range).
   * Marks are relative to the column the image was drawn around (`centre`). */
  private drawMarks(all: Int32Array): void {
    const c = this.marks, n = this.game.minimap_mark_fields();
    const w = this.overlay.width, px = w / this.size, half = this.size / 2;
    const marks = this.filter.marks(all, n);
    c.clearRect(0, 0, w, w);
    if (this.filter.shows('power')) {
      const [cx, cz] = this.centre;
      const lines = this.game.world_map_power(cx - half, cz - half, cx + half, cz + half);
      const at = (x: number, z: number): [number, number] => [(x - cx + half) * px, (z - cz + half) * px];
      drawPowerLines(c, lines, at, Math.max(1, px * 0.8));
    }
    c.lineWidth = Math.max(1, px);
    for (let i = 0; i < marks.length; i += n) {
      drawMark(c, (marks[i] + half + 0.5) * px, (marks[i + 1] + half + 0.5) * px, marks[i + 2], marks[i + 3], px);
    }
    const dpr = w / FRAME_PX;
    for (const pin of this.shownPins()) {
      const [dx, dz] = this.pinOffset(pin);
      this.art.draw(c, this.pins.kind(pin.kind), (dx + half + 0.5) * px, (dz + half + 0.5) * px, dpr * MINIMAP_PIN);
    }
  }

  /** The stamps in range, then the colour pins over them. */
  private shownPins(): Pin[] {
    const shown = this.pins.list.filter((p) => this.filter.showsPin(p.kind));
    const near = (p: Pin) => Math.hypot(p.x - this.centre[0], p.z - this.centre[1]) < this.size / 2;
    const colour = (p: Pin) => pinGroup(p.kind) === 'colour';
    return [...shown.filter((p) => !colour(p) && near(p)), ...shown.filter(colour)];
  }

  /** A pin's offset in blocks from the image's centre column, held to the rim when out of range. */
  private pinOffset(pin: Pin): [number, number] {
    let dx = pin.x - this.centre[0], dz = pin.z - this.centre[1];
    const d = Math.hypot(dx, dz), rim = this.size / 2 - 6;
    if (d > rim) [dx, dz] = [(dx / d) * rim, (dz / d) * rim];
    return [dx, dz];
  }

  /** The info box for the pin or marks under the pointer (it only moves over the map while the cursor is free). */
  private hover(e: PointerEvent): void {
    const r = this.el.getBoundingClientRect();
    const blocks = this.size / r.width; // blocks per CSS px
    const x = (e.clientX - r.left) * blocks - this.size / 2, z = (e.clientY - r.top) * blocks - this.size / 2;
    let pin: Pin | null = null, best = HOVER_PX * blocks;
    for (const p of this.shownPins()) {
      const [dx, dz] = this.pinOffset(p);
      const scale = blocks * MINIMAP_PIN;
      const d = PinArt.distance(this.pins.kind(p.kind), (x - dx) / scale, (z - dz) / scale) * scale;
      if (d < best) [pin, best] = [p, d];
    }
    const cx = Math.floor(this.game.player_x()), cz = Math.floor(this.game.player_z());
    this.info.show(infoAt(this.game, this.filter, this.pins, pin, cx + x, cz + z, HOVER_PX * blocks), e.clientX, e.clientY);
  }

  /** One arrow per other player: (x offset, z offset, yaw) triples in blocks. */
  private placeOthers(marks: Float32Array): void {
    const count = marks.length / 3;
    while (this.others.length < count) {
      const a = playerArrow('mm-arrow', OTHER, 0.5, false);
      this.el.append(a);
      this.others.push(a);
    }
    const scale = FRAME_PX / this.size;
    const rim = FRAME_PX / 2 - 10;
    this.others.forEach((a, i) => {
      a.classList.toggle('hidden', i >= count);
      if (i >= count) return;
      let x = marks[i * 3] * scale, y = marks[i * 3 + 1] * scale;
      const d = Math.hypot(x, y);
      if (d > rim) [x, y] = [(x / d) * rim, (y / d) * rim];
      a.style.transform = `translate(${x}px, ${y}px) rotate(${marks[i * 3 + 2]}rad)`;
    });
  }
}
