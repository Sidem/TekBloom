// The bar of pins under the world map: the six colour pins, then the stamps (ores, symbols). The one picked is what a click
// on the map places. After a colour pin the next free colour is picked by itself, so clicking on goes through all six; a
// colour that is out already shows a dot, and placing it again moves it. What a pin is: pins.ts; its look: pin-art.ts.

import './pin-palette.css';
import { button, h } from './dom';
import type { PinArt } from './pin-art';
import { PIN_GROUPS, pinGroup, type Pins } from './pins.ts';

const SIZE = 26;

export class PinPalette {
  readonly el = h('div', 'pp');
  private brush: string;
  private readonly buttons = new Map<string, HTMLButtonElement>();

  constructor(private readonly pins: Pins, private readonly art: PinArt) {
    this.brush = pins.nextColour();
    this.el.dataset.guide = 'map-pins:0';
    this.fill();
    pins.subscribe(() => this.refresh());
  }

  /** Places the picked pin on the world column (x, z). */
  place(x: number, z: number): void {
    this.pins.add({ x: Math.floor(x), z: Math.floor(z), kind: this.brush, note: '' });
    if (pinGroup(this.brush) !== 'colour') return;
    const next = this.pins.nextColour();
    // With all six out the same one stays picked: another click only moves it, never one the player forgot about.
    if (!this.pins.coloured.some((p) => p.kind === next)) this.pick(next);
  }

  /** Draws the buttons; again when the map opens, as a colour set may have repainted the ores' icons. */
  fill(): void {
    this.buttons.clear();
    this.el.replaceChildren(...PIN_GROUPS.map(([group, name]) => {
      const box = h('div', `pp-group pp-${group}`);
      box.setAttribute('role', 'group');
      box.setAttribute('aria-label', name);
      for (const kind of this.pins.kinds.filter((k) => k.group === group)) {
        const b = button('pp-pin', '', () => this.pick(kind.id));
        b.title = kind.label;
        b.setAttribute('aria-label', kind.label);
        b.append(this.art.swatch(kind, SIZE));
        this.buttons.set(kind.id, b);
        box.append(b);
      }
      return box;
    }));
    this.refresh();
  }

  private pick(kind: string): void {
    this.brush = kind;
    this.refresh();
  }

  private refresh(): void {
    const out = new Set(this.pins.coloured.map((p) => p.kind));
    for (const [id, b] of this.buttons) {
      b.classList.toggle('on', id === this.brush);
      b.setAttribute('aria-pressed', String(id === this.brush));
      b.classList.toggle('out', out.has(id));
    }
  }
}
