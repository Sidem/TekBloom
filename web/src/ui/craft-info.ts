// The build menu's info card (crafting.ts): what hovering or focusing a tile shows beside it. A hand recipe's card
// has the building's facts (craft-card.ts), description, materials with have/need (in the pack, made on the
// way from what is there, or missing), what is truly still needed and where it comes from (item-guide.ts), the time it takes and what to do next; a guide tile's card (an item no hand recipe makes)
// lists the ways to get it. To show another fact about a recipe: add it to `show`.

import './craft-info.css';
import type { Game } from '../wasm/engine.js';
import { factsBlock } from './craft-card';
import { h } from './dom';
import { sourceHint, waySummary } from './item-guide';
import { takeApartNote } from './take-apart';

const ICON_PX = 64;
/** The look of an input by its state (`recipe_input_states`): in the pack, made on the way, missing. */
const INPUT_STATES = ['here', 'make', 'short'];
/** Shift-clicking a tile makes up to this many at once. */
export const BULK_CRAFT = 5;

/** What the card needs of a tile: its hand recipe (-1 for a guide tile), item, state and button. */
export interface InfoTile {
  id: number;
  item: number;
  state: string;
  root: HTMLElement;
}

export class CraftInfo {
  readonly el = h('div', 'craft-info hidden');
  private anchor: HTMLElement = this.el;
  private pending: { t: InfoTile; section: string; anchor?: HTMLElement } | null = null;
  private raf = 0;

  constructor(
    private readonly game: Game,
    private readonly icon: (item: number) => HTMLCanvasElement,
  ) {}

  hide(): void {
    if (this.raf) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
    this.pending = null;
    this.el.classList.add('hidden');
  }

  /** Coalesces rapid hover changes across build tiles to at most one DOM/layout update per frame. */
  show(t: InfoTile, section: string, anchor?: HTMLElement): void {
    this.pending = { t, section, anchor };
    if (!this.raf) {
      this.raf = requestAnimationFrame(() => {
        this.raf = 0;
        const p = this.pending;
        this.pending = null;
        if (p && p.t.root.isConnected) this.render(p.t, p.section, p.anchor);
      });
    }
  }

  /** Fills the card for `t` (in the build menu section `section`) and places it beside the tile, or beside `anchor`
   * when the tile sits in something bigger that the card should not cover (the Mk popover). */
  private render(t: InfoTile, section: string, anchor?: HTMLElement): void {
    this.anchor = anchor ?? t.root;
    const g = this.game;
    const out = t.item;
    const title = h('h4', '', g.item_name(out));
    const n = t.id < 0 ? 1 : g.recipe_output_count(t.id);
    if (n > 1 && g.tool_uses(out) === 0) title.append(h('span', 'craft-yield', ` ×${n}`));
    const head = h('div', 'card-head');
    const ownedInv = g.item_inventory_count(out);
    const ownedStore = g.item_storage_count(out);
    const ownedText =
      ownedStore > 0 ? `Have ${ownedInv} (+${ownedStore} stored)` : ownedInv > 0 ? `Have ${ownedInv}` : section;
    head.append(this.canvas(out, 'card-icon'), title, h('span', 'card-group', ownedText));
    if (t.id < 0) {
      const ways = waySummary(g, out).map((line) => h('p', 'craft-way', line));
      const note = h('p', 'craft-status ready', 'Click for how to get it.');
      this.place([head, h('p', 'craft-blurb', 'No hand recipe makes it:'), ...ways, note]);
      return;
    }
    const inputs = h('div', 'craft-inputs');
    const flat = g.recipe_input_states(t.id);
    for (let k = 0; k + 3 < flat.length; k += 4) {
      const item = flat[k], need = flat[k + 1], state = flat[k + 2], from = flat[k + 3];
      const row = h('div', `craft-input ${INPUT_STATES[state]}`);
      const name = h('span', '', g.item_name(item));
      // A part made on the way shows what it comes from; only what no craft makes from the pack is red.
      if (from > 0) name.append(h('span', 'craft-source', ' from '), this.canvas(from, 'craft-from'), h('span', 'craft-source', g.item_name(from)));
      row.append(this.canvas(item, 'craft-input-icon'), name, h('span', 'craft-have', `${g.item_total(item)}/${need}`));
      inputs.append(row);
    }
    // The shortfall in raw things, each with where it comes from, so the card alone answers the next question.
    const short = g.recipe_short(t.id);
    if (short.length > 0) {
      const line = h('div', 'craft-needed');
      line.append(h('span', 'craft-needed-head', 'Still needed'));
      for (let k = 0; k + 1 < short.length; k += 2) {
        const chip = h('span', 'craft-needed-chip');
        chip.append(this.canvas(short[k], 'craft-from'), `${short[k + 1]} ${g.item_name(short[k])}`);
        chip.append(h('span', 'craft-source', ` · ${sourceHint(g, short[k])}`));
        line.append(chip);
      }
      inputs.append(line);
    }
    const parts = g.recipe_part_crafts(t.id);
    const time = h('p', 'craft-time', `Takes ${g.recipe_tenths(t.id) / 10} s by hand`);
    if (parts > 0) time.append(` (${parts} part crafts first, queued for you)`);
    const lock = g.recipe_locked_by(t.id);
    const reach = t.state === 'locked' ? 0 : g.drone_craft_max(t.id, BULK_CRAFT);
    const drone = reach > g.craftable_times(t.id) ? `Shift-click: the drone fetches parts for ${reach} · ` : '';
    const status =
      t.state === 'locked'
        ? lock >= 0
          ? `Research ${g.tech_name(lock)} to unlock it (T). Click for how to get it.`
          : 'Finish the previous ring’s required techs and pack parts to unlock this pack (T).'
        : t.state === 'ready'
          ? `Click to queue · ${drone || `Shift-click up to ${BULK_CRAFT} · `}Alt-click pins to To-do`
          : `${drone}Click for where missing materials come from · Alt-click pins to To-do`;
    const facts = factsBlock(g, out);
    const apart = takeApartNote(g, t.id);
    const blurb = h('p', 'craft-blurb', g.recipe_blurb(t.id));
    const note = h('p', `craft-status ${t.state}`, status);
    this.place([head, ...(facts ? [facts] : []), blurb, inputs, time, note, ...(apart ? [apart] : [])]);
  }

  /** Fills the card with `parts` and places it beside tile `t`, inside the window. */
  private place(parts: HTMLElement[]): void {
    this.el.replaceChildren(...parts);
    this.el.classList.remove('hidden');
    const r = this.anchor.getBoundingClientRect(), box = this.el.getBoundingClientRect();
    const right = r.right + 8 + box.width <= window.innerWidth;
    const x = right ? r.right + 8 : Math.max(8, r.left - 8 - box.width);
    const y = Math.min(Math.max(8, r.top), window.innerHeight - box.height - 8);
    this.el.style.transform = `translate(${x}px, ${y}px)`;
  }

  private canvas(item: number, className: string): HTMLCanvasElement {
    const c = h('canvas', className);
    c.width = c.height = ICON_PX;
    c.getContext('2d')!.drawImage(this.icon(item), 0, 0);
    return c;
  }
}
