// The chips beside the world map that choose what the maps show (the rules and the saved state are map-filter.ts):
// one chip each for machines, towns, terraforming sites and satellite cover, then a row of chips per ore and per group
// of pins, each row headed by its name and a button that hides or shows the whole row. A hidden chip is struck through. To add a group of marks: a
// category in `markCategory` and a line in `GROUPS`.

import './map-filter-panel.css';
import type { Game } from '../wasm/engine.js';
import { button, h } from './dom';
import { type MapFilter, oreCategory } from './map-filter.ts';
import { hex } from './map-marks.ts';
import { PIN_GROUPS } from './pins.ts';

/** The chips that stand for one category of marks each. */
const GROUPS: [category: string, label: string][] = [
  ['machines', 'Machines'],
  ['towns', 'Towns'],
  ['sites', 'Sites'],
  ['cover', 'Satellite cover'],
  ['dry', 'Worked out'],
  ['power', 'Power lines'],
];

export class FilterPanel {
  readonly el = h('section', 'mf');
  private readonly chips: [HTMLElement, string][] = [];
  private readonly rows: [HTMLButtonElement, string[]][] = [];

  constructor(game: Game, private readonly filter: MapFilter) {
    const ores = game.ore_guide().trim().split('\n').map((line) => line.split('\t'));
    this.el.append(h('h3', '', 'Show on the map'));
    const marks = h('div', 'mf-row');
    for (const [category, label] of GROUPS) marks.append(this.chip(category, label, null));
    this.el.append(marks);
    this.row('Ores', ores.map(([, colour, name]) => [oreCategory(Number(colour)), name, hex(Number(colour))]));
    this.row('Pins', PIN_GROUPS.map(([group, name]) => [`pins:${group}`, name, null]));
    filter.subscribe(() => this.refresh());
    this.refresh();
  }

  /** A row of chips under its name, with one button that hides them all, or shows them all while any is hidden. */
  private row(name: string, items: [category: string, label: string, colour: string | null][]): void {
    const categories = items.map((i) => i[0]);
    const all = button('mf-all', '', () => this.filter.set(categories, categories.some((c) => !this.filter.shows(c))));
    this.rows.push([all, categories]);
    const head = h('div', 'mf-head');
    head.append(h('span', 'mf-name', name), all);
    const row = h('div', 'mf-row');
    for (const [category, label, colour] of items) row.append(this.chip(category, label, colour));
    this.el.append(head, row);
  }

  private chip(category: string, label: string, colour: string | null): HTMLElement {
    const chip = button('mf-chip', label, () => this.filter.toggle(category));
    if (colour) chip.style.setProperty('--kind', colour);
    chip.classList.toggle('mf-swatch', colour !== null);
    this.chips.push([chip, category]);
    return chip;
  }

  private refresh(): void {
    for (const [all, categories] of this.rows) {
      all.textContent = categories.some((c) => !this.filter.shows(c)) ? 'Show all' : 'Hide all';
    }
    for (const [chip, category] of this.chips) {
      const on = this.filter.shows(category);
      chip.classList.toggle('off', !on);
      chip.setAttribute('aria-pressed', String(on));
    }
  }
}
