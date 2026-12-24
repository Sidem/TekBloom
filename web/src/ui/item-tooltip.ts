// Rich hover info box for any item shown in a slot (backpack, hotbar, equipment, offhand, storage boxes, machine
// buffers, creative picker, filter chips, HUD slots). Watches `[data-item]` elements via delegated pointer events
// and shows total counts owned (inventory, open box, world storage), stack/durability, a food's Carbs / Fat / Protein
// strip, gear/fuel/machine facts, description, how to get it, and what it is used to make.

import './item-tooltip.css';
import type { Game } from '../wasm/engine.js';
import { factsBlock } from './craft-card';
import { h } from './dom';
import { foodStrip } from './food-strip';
import { waySummary } from './item-guide';

const ICON_PX = 64;
const MAX_WAYS = 2;
const MAX_USES = 6;

export class ItemTooltip {
  readonly el = h('div', 'itip hidden');
  private readonly iconCanvas: HTMLCanvasElement;
  private readonly iconCtx: CanvasRenderingContext2D;
  private readonly usesCache = new Map<number, string>();
  private anchor: HTMLElement | null = null;
  private pendingTarget: Element | null = null;
  private raf = 0;
  private lastKey = '';
  private lastCheck = 0;
  private openBoxTotals: (() => Map<number, number> | null) | null = null;

  constructor(
    private readonly game: Game,
    private readonly icon: (item: number) => HTMLCanvasElement,
  ) {
    this.iconCanvas = h('canvas', 'itip-icon');
    this.iconCanvas.width = this.iconCanvas.height = ICON_PX;
    this.iconCtx = this.iconCanvas.getContext('2d')!;
    document.body.append(this.el);
    document.addEventListener('pointermove', (e) => this.scheduleTrack(e.target as Element | null), { passive: true });
    document.addEventListener('pointerdown', () => queueMicrotask(() => this.refresh()), { passive: true });
    document.addEventListener('pointerleave', () => this.hide());
    window.addEventListener('blur', () => this.hide());
    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement) this.hide();
    });
  }

  /** Supplies live per-item totals for the currently open storage box (if any). */
  setBoxTotals(fn: () => Map<number, number> | null): void {
    this.openBoxTotals = fn;
  }

  /** Hides the info box (e.g. when a screen closes). */
  hide(): void {
    if (this.raf) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
    this.pendingTarget = null;
    this.anchor = null;
    this.lastKey = '';
    this.el.classList.add('hidden');
  }

  /** Re-renders the currently hovered item if counts or contents changed. */
  refresh(): void {
    if (!this.anchor || !this.anchor.isConnected) {
      this.hide();
      return;
    }
    this.showFor(this.anchor, true);
  }

  /** Coalesces high-frequency pointer moves (125–1000 Hz mice) to at most one hit check and layout read per frame. */
  private scheduleTrack(target: Element | null): void {
    if (document.pointerLockElement) {
      if (this.anchor) this.hide();
      return;
    }
    this.pendingTarget = target;
    if (!this.raf) {
      this.raf = requestAnimationFrame(() => {
        this.raf = 0;
        this.flushTrack();
      });
    }
  }

  private flushTrack(): void {
    if (document.pointerLockElement) {
      if (this.anchor) this.hide();
      return;
    }
    const target = this.pendingTarget;
    this.pendingTarget = null;
    const hit = target?.isConnected ? target.closest<HTMLElement>('[data-item]') : null;
    if (!hit || !Number(hit.dataset.item)) {
      if (this.anchor) this.hide();
      return;
    }
    const sameAnchor = hit === this.anchor;
    this.anchor = hit;
    this.showFor(hit, !sameAnchor);
  }

  private showFor(el: HTMLElement, force: boolean): void {
    const item = Number(el.dataset.item || 0);
    if (!item) {
      this.hide();
      return;
    }
    const now = performance.now();
    // Moving inside the same slot without inventory/click changes needs neither storage scans nor layout reads;
    // refresh live world storage totals at most twice a second while hovering still.
    if (!force && this.lastKey && now - this.lastCheck < 500) return;
    this.lastCheck = now;
    const g = this.game;
    const slotCount = Number(el.dataset.count || 0);
    const slotKind = el.dataset.slot ?? '';
    const invCount = g.item_inventory_count(item);
    const storageCount = g.item_storage_count(item);
    const boxTotals = slotKind === 'box' ? this.openBoxTotals?.() : null;
    const boxCount = boxTotals?.get(item) ?? 0;
    const key = `${item}|${slotCount}|${slotKind}|${invCount}|${storageCount}|${boxCount}`;
    const changed = key !== this.lastKey;
    if (changed) {
      this.lastKey = key;
      this.render(item, slotCount, slotKind, invCount, storageCount, boxCount);
    }
    if (force || changed) this.position(el);
  }

  private render(item: number, slotCount: number, slotKind: string, invCount: number, storageCount: number, boxCount: number): void {
    const g = this.game;
    const parts: HTMLElement[] = [];

    // Header: icon, name, optional Mk tier badge, and item kind pill.
    const head = h('div', 'itip-head');
    this.iconCtx.clearRect(0, 0, ICON_PX, ICON_PX);
    this.iconCtx.drawImage(this.icon(item), 0, 0);
    const titleWrap = h('div', 'itip-title-wrap');
    const title = h('h4', 'itip-title', g.item_name(item));
    const tier = g.item_tier(item);
    if (tier > 0) {
      const badge = h('span', 'itip-tier', `Mk${tier + 1}`);
      const col = g.item_tier_colour(item);
      if (col) badge.style.color = `#${col.toString(16).padStart(6, '0')}`;
      title.append(' ', badge);
    }
    const kind = g.item_kind_name(item);
    titleWrap.append(title);
    if (kind) titleWrap.append(h('span', 'itip-kind', kind));
    head.append(this.iconCanvas, titleWrap);
    parts.push(head);

    // What a food is made of, by energy.
    const food = foodStrip(g.food_shares(item), g.food_macro_names());
    if (food) parts.push(food);

    // Totals & stack / durability strip.
    const totals = h('div', 'itip-totals');
    const grandTotal = invCount + storageCount;
    const stat = (label: string, value: string, accent = false) => {
      const box = h('div', accent ? 'itip-stat accent' : 'itip-stat');
      box.append(h('span', 'itip-stat-label', label), h('span', 'itip-stat-val', value));
      totals.append(box);
    };
    stat('In inventory', String(invCount), storageCount === 0);
    if (slotKind === 'box' && boxCount > 0) stat('In this box', String(boxCount));
    if (storageCount > 0) {
      stat('In storage', String(storageCount));
      stat('Total owned', String(grandTotal), true);
    }
    const uses = g.tool_uses(item);
    const stackMax = g.item_stack_size(item);
    if (uses > 0) {
      stat('Durability', slotCount > 0 ? `${slotCount} / ${uses}` : `${uses} uses`);
    } else if (stackMax > 0) {
      stat('Max stack', String(stackMax));
    }
    parts.push(totals);

    // Worn gear effect & left-hand note.
    const gear = g.gear_blurb(item);
    if (gear) parts.push(h('p', 'itip-highlight', `Equipment: ${gear}`));
    if (g.offhand_allowed(item)) parts.push(h('p', 'itip-note', 'Usable in left hand (J)'));

    // Fuel energy value.
    const fuelKj = g.item_fuel_kj(item);
    if (fuelKj > 0) {
      parts.push(h('p', 'itip-highlight', `Fuel: ${fuelKj} kJ (${fuelKj * 2} kJ in a boiler)`));
    }

    // Machine / building facts (size, power, production, stats).
    const facts = factsBlock(g, item);
    if (facts) parts.push(facts);

    // Short recipe blurb / description.
    const blurb = g.item_blurb(item);
    if (blurb && blurb !== gear) parts.push(h('p', 'itip-blurb', blurb));

    // What it is good for without a recipe (feed, fertiliser, town food).
    const jobs = g.item_jobs(item);
    if (jobs) {
      const sec = h('div', 'itip-sec');
      sec.append(h('span', 'itip-sec-label', 'Good for'), h('p', 'itip-line', jobs.replaceAll('\n', ' · ')));
      parts.push(sec);
    }

    // Ways to obtain (compact).
    const ways = waySummary(g, item);
    if (ways.length > 0) {
      const sec = h('div', 'itip-sec');
      sec.append(h('span', 'itip-sec-label', 'Source'));
      for (const line of ways.slice(0, MAX_WAYS)) sec.append(h('p', 'itip-line', line));
      if (ways.length > MAX_WAYS) sec.append(h('p', 'itip-muted', `+${ways.length - MAX_WAYS} more ways`));
      parts.push(sec);
    }

    // Used to craft (compact; static across the session, so cached per item).
    let usesLine = this.usesCache.get(item);
    if (usesLine === undefined) {
      const usesRaw = g.item_uses(item);
      const outs = new Set<number>();
      for (let k = 0; k + 1 < usesRaw.length; k += 2) {
        const out =
          usesRaw[k] === 0
            ? g.recipe_output(usesRaw[k + 1])
            : g.machine_recipe_payload(usesRaw[k + 1]) || g.machine_recipe_output(usesRaw[k + 1])[0];
        if (out && out !== item) outs.add(out);
      }
      if (outs.size > 0) {
        const list = [...outs];
        const names = list.slice(0, MAX_USES).map((id) => g.item_name(id)).join(', ');
        usesLine = `${names}${list.length > MAX_USES ? ` +${list.length - MAX_USES} more` : ''}`;
      } else {
        usesLine = '';
      }
      this.usesCache.set(item, usesLine);
    }
    if (usesLine) {
      const sec = h('div', 'itip-sec');
      sec.append(h('span', 'itip-sec-label', 'Used to make'), h('p', 'itip-line', usesLine));
      parts.push(sec);
    }

    this.el.replaceChildren(...parts);
    this.el.classList.remove('hidden');
  }

  private position(el: HTMLElement): void {
    this.el.classList.remove('hidden');
    const r = el.getBoundingClientRect();
    const box = this.el.getBoundingClientRect();
    const gap = 10;
    const fitsRight = r.right + gap + box.width <= window.innerWidth - 8;
    const x = fitsRight ? r.right + gap : Math.max(8, r.left - gap - box.width);
    const y = Math.min(Math.max(8, r.top), Math.max(8, window.innerHeight - box.height - 8));
    this.el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  }
}
