// The world map's box for a pin that was clicked (worldmap.ts), beside it: a name for it and Remove. The name is kept as it
// is typed; Enter, Escape or a click elsewhere closes the box. Pins live in pins.ts, placing them is pin-palette.ts.

import './map-pin-editor.css';
import { button, h } from './dom';
import type { PinArt } from './pin-art';
import type { Pin, Pins } from './pins.ts';

/** Room (CSS px) kept between the box and the pin, and the view's edge. */
const GAP = 18, MARGIN = 8;

export class PinEditor {
  readonly el = h('div', 'wm-editor hidden');
  private pin: Pin | null = null;

  constructor(private readonly pins: Pins, private readonly art: PinArt) {}

  get isOpen(): boolean {
    return this.pin !== null;
  }

  /** Opens the box for `pin`, drawn at (x, y) CSS px in a view `w` by `h` px. */
  open(pin: Pin, x: number, y: number, w: number, height: number): void {
    this.pin = pin;
    const kind = this.pins.kind(pin.kind), e = this.el;
    const head = h('div', 'wm-editor-head');
    head.append(this.art.swatch(kind, 26), h('strong', '', kind.label), h('span', 'wm-editor-at', `x ${pin.x}, z ${pin.z}`));
    const note = h('input', 'wm-note');
    note.placeholder = 'Name';
    note.setAttribute('aria-label', 'Name of the pin');
    note.maxLength = 40;
    note.value = pin.note;
    note.addEventListener('input', () => this.pins.rename(pin, note.value.trim()));
    note.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Enter' && ev.key !== 'Escape') return;
      ev.preventDefault();
      this.close();
    });
    const row = h('div', 'wm-editor-buttons');
    const remove = button('secondary-btn danger', 'Remove', () => {
      this.pins.remove(pin);
      this.close();
    });
    row.append(note, remove);
    e.replaceChildren(head, row);
    e.classList.remove('hidden');
    const left = x + GAP + e.offsetWidth > w - MARGIN ? x - GAP - e.offsetWidth : x + GAP;
    e.style.left = `${Math.max(MARGIN, left)}px`;
    e.style.top = `${Math.max(MARGIN, Math.min(height - e.offsetHeight - MARGIN, y - e.offsetHeight / 2))}px`;
    note.focus();
  }

  close(): void {
    this.pin = null;
    this.el.classList.add('hidden');
  }
}
