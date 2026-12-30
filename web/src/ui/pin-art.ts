// How the player's pins look, on both maps and in the lists beside them. A colour pin is a drop with its point on the spot;
// a stamp is a round badge centred on it: an ore's own block on a dark disc ringed in the ore's colour, or a white symbol on
// its colour. Everything is edged in white and then black, so it reads on snow, forest and marks alike.
// To tune: the sizes here, in CSS px at scale 1; the maps pass their own scale (`MAP_PIN`, `MINIMAP_PIN`).

import type { Game } from '../wasm/engine.js';
import { h } from './dom';
import type { PinKind } from './pins.ts';

/** A colour pin's head: its radius and how high its middle stands over the spot. */
const HEAD = 8, RISE = 19;
/** A stamp's radius. */
const BADGE = 11;
/** The white rim's width, and the black edge around it. */
const RIM = 2, EDGE = 1.5;
/** The scale of pins on each map. */
export const MAP_PIN = 1.1, MINIMAP_PIN = 0.68;

export class PinArt {
  private readonly shapes = new Map<string, Path2D>();

  constructor(private readonly game: Game, private readonly icon: (item: number) => HTMLCanvasElement) {}

  /** Draws `kind` for the spot (x, y); `px` is canvas px a CSS px times the map's scale. A label goes beside it. */
  draw(c: CanvasRenderingContext2D, kind: PinKind, x: number, y: number, px: number, label = ''): void {
    c.save();
    c.translate(x, y);
    c.scale(px, px);
    c.lineJoin = 'round';
    if (kind.group === 'colour') this.drop(c, kind.color);
    else this.badge(c, kind);
    if (label) {
      const [lx, ly] = kind.group === 'colour' ? [HEAD + 5, -RISE] : [BADGE + 4, 0];
      c.font = "600 12px 'Segoe UI', system-ui, sans-serif";
      c.textBaseline = 'middle';
      c.lineWidth = 3.5;
      c.strokeStyle = 'rgba(0, 0, 0, 0.8)';
      c.strokeText(label, lx, ly);
      c.fillStyle = '#fff';
      c.fillText(label, lx, ly);
    }
    c.restore();
  }

  /** How far (CSS px at scale 1) the point (dx, dy) from a pin's spot lies from what is drawn there. */
  static distance(kind: PinKind, dx: number, dy: number): number {
    if (kind.group !== 'colour') return Math.hypot(dx, dy);
    return Math.min(Math.hypot(dx, dy), Math.hypot(dx, dy + RISE));
  }

  /** `kind` alone, for a button or a list, `size` CSS px high. */
  swatch(kind: PinKind, size: number): HTMLCanvasElement {
    const canvas = h('canvas', 'pin-swatch');
    const dpr = window.devicePixelRatio || 1;
    canvas.width = canvas.height = Math.round(size * dpr);
    canvas.style.width = canvas.style.height = `${size}px`;
    const colour = kind.group === 'colour';
    const tall = colour ? RISE + HEAD + 2 * (RIM + EDGE) : 2 * (BADGE + RIM + EDGE);
    const k = (size * dpr) / tall;
    const y = colour ? canvas.height - (RIM + EDGE) * k : canvas.height / 2;
    this.draw(canvas.getContext('2d')!, kind, canvas.width / 2, y, k);
    return canvas;
  }

  private drop(c: CanvasRenderingContext2D, color: string): void {
    // The sides leave the head where a line from the point touches it.
    const lean = Math.asin(HEAD / RISE);
    const p = new Path2D();
    p.moveTo(0, 0);
    p.arc(0, -RISE, HEAD, Math.PI - lean, 2 * Math.PI + lean);
    p.closePath();
    this.edge(c, p);
    c.fillStyle = color;
    c.fill(p);
    c.beginPath();
    c.arc(0, -RISE, HEAD * 0.38, 0, 2 * Math.PI);
    c.fillStyle = 'rgba(0, 0, 0, 0.55)';
    c.fill();
  }

  private badge(c: CanvasRenderingContext2D, kind: PinKind): void {
    const disc = new Path2D();
    disc.arc(0, 0, BADGE, 0, 2 * Math.PI);
    this.edge(c, disc);
    c.fillStyle = kind.ore === undefined ? kind.color : '#1b1f27';
    c.fill(disc);
    if (kind.ore !== undefined) {
      c.lineWidth = 2.4;
      c.strokeStyle = kind.color;
      c.beginPath();
      c.arc(0, 0, BADGE - 1.2, 0, 2 * Math.PI);
      c.stroke();
      const s = BADGE * 1.5;
      c.drawImage(this.icon(this.game.block_item(kind.ore)), -s / 2, -s / 2, s, s);
      return;
    }
    let shape = this.shapes.get(kind.id);
    if (!shape) this.shapes.set(kind.id, (shape = new Path2D(kind.path)));
    const k = (BADGE * 1.3) / 24;
    c.scale(k, k);
    c.translate(-12, -12);
    c.fillStyle = '#fff';
    c.fill(shape, 'evenodd');
  }

  private edge(c: CanvasRenderingContext2D, p: Path2D): void {
    c.lineWidth = 2 * (RIM + EDGE);
    c.strokeStyle = 'rgba(0, 0, 0, 0.85)';
    c.stroke(p);
    c.lineWidth = 2 * RIM;
    c.strokeStyle = '#fff';
    c.stroke(p);
  }
}
