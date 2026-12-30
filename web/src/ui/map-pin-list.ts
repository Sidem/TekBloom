// The world map's list of pins (beside the map, worldmap.ts): each pin the filter shows, colour pins first, with how far it
// is and which way from the player, and a × that removes it; clicking one is handed back to the map. Styles live in
// worldmap.css.

import type { Game } from '../wasm/engine.js';
import { button, h } from './dom';
import type { MapFilter } from './map-filter';
import type { PinArt } from './pin-art';
import { type Pin, pinGroup, type Pins } from './pins.ts';

/** Fills `list` with the pins `filter` shows; `onPick` gets the clicked one. */
export function fillPinList(list: HTMLElement, game: Game, pins: Pins, art: PinArt, filter: MapFilter, onPick: (pin: Pin) => void): void {
  list.replaceChildren();
  const visible = pins.list.filter((p) => filter.showsPin(p.kind));
  if (visible.length === 0) {
    const none = pins.list.length === 0 ? 'No pins yet. Pick one under the map and click a spot.' : 'All your pins are hidden by the filter.';
    list.append(h('p', 'wm-empty', none));
    return;
  }
  const colour = (p: Pin) => pinGroup(p.kind) === 'colour';
  const px = game.player_x(), pz = game.player_z();
  for (const pin of [...visible.filter(colour), ...visible.filter((p) => !colour(p))]) {
    const row = h('div', 'wm-pin');
    const go = button('wm-pin-go', '', () => onPick(pin));
    const dx = pin.x + 0.5 - px, dz = pin.z + 0.5 - pz, d = Math.round(Math.hypot(dx, dz));
    const far = d < 4 ? 'here' : `${d} blocks ${compass(dx, dz)}`;
    go.append(art.swatch(pins.kind(pin.kind), 20), h('span', 'wm-pin-label', pins.label(pin)), h('span', 'wm-pin-far', far));
    const remove = button('wm-pin-remove', '×', () => pins.remove(pin));
    remove.title = 'Remove';
    remove.setAttribute('aria-label', `Remove ${pins.label(pin)}`);
    row.append(go, remove);
    list.append(row);
  }
}

/** The compass direction of an offset (north is -z). */
export function compass(dx: number, dz: number): string {
  const names = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const turn = Math.atan2(dx, -dz) / (Math.PI / 4);
  return names[(Math.round(turn) + 8) % 8];
}
