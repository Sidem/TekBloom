// How a craft works, shown big the first time something is made (ONB-CRAFT; the engine's `craft_is_new`): one line that fills
// from left to right by itself, from what the pack gave through the parts to the finished thing. The parts are stations on
// that line, faint until they are made, and never look like buttons: a playtester thought they had to click each one. When
// it is done, its icon flies to the slot it landed in. The queue strip (craftqueue.ts) owns this and shows itself for every
// other craft. Finished steps drop out of `craft_steps`, so the whole flow is kept from when the order was first seen.

import './craft-flow.css';
import type { Game } from '../wasm/engine.js';
import { button, h } from './dom';
import { guideElement } from './guide-ring';

const ICON_PX = 64;
/** How long the finished flow stays, in ms, while the item flies. */
const DONE_MS = 1100;
const FLY_MS = 750;

interface Stop {
  root: HTMLElement;
  icon: HTMLCanvasElement;
  bar: HTMLElement;
}

export class CraftFlow {
  private readonly el = h('div', 'craft-flow hidden');
  /** Every step of the order on show, the thing asked for last; empty while nothing shows. */
  private steps: Stop[] = [];
  private readonly title = h('b');
  private readonly more = h('span', 'cf-more');
  private item = 0;
  /** How many of the item the pack held when the order was first seen, to tell a finished craft from a cancelled one. */
  private had = 0;
  private doneAt = 0;

  constructor(
    private readonly game: Game,
    private readonly icon: (item: number) => HTMLCanvasElement,
  ) {
    this.el.setAttribute('aria-label', 'What is being made');
    document.body.append(this.el);
  }

  /** Every frame, with the steps of the order being worked on (none when the queue is empty) and how many orders wait
   * behind it. True while it shows: the strip then stays away. */
  update(steps: Uint32Array | undefined, waiting: number): boolean {
    if (this.doneAt > 0) {
      if (performance.now() - this.doneAt < DONE_MS) return true;
      this.hide();
    }
    if (this.steps.length === 0) {
      if (!steps || !this.game.craft_is_new(0)) return false;
      this.build(steps);
    }
    const left = steps ? steps.length / 3 : 0;
    if (!steps || steps[steps.length - 3] !== this.item || left > this.steps.length || this.game.item_total(this.item) > this.had) {
      return this.finish();
    }
    const at = this.steps.length - left;
    this.steps.forEach((s, i) => {
      s.root.classList.toggle('done', i < at);
      s.root.classList.toggle('now', i === at);
      const share = i < at ? 1 : i === at ? steps[2] / 1000 : 0;
      s.bar.style.width = `${share * 100}%`;
      s.icon.style.opacity = String(0.3 + 0.7 * share);
    });
    this.more.textContent = waiting > 0 ? `+${waiting} more` : '';
    this.place();
    return true;
  }

  private build(steps: Uint32Array): void {
    const g = this.game;
    this.item = steps[steps.length - 3];
    this.had = g.item_total(this.item);
    this.title.textContent = g.item_name(this.item);
    const uses = g.craft_uses(0);
    const line = h('div', 'cf-line');
    const used = h('div', 'cf-used');
    for (let i = 0; i < uses.length; i += 2) used.append(this.goods(uses[i], uses[i + 1]).root);
    line.append(used);
    this.steps = [];
    for (let i = 0; i < steps.length; i += 3) {
      const { root, icon } = this.goods(steps[i], steps[i + 1]);
      root.classList.add('cf-stop');
      const bar = h('span', 'cf-fill');
      const leg = h('span', 'cf-leg');
      leg.append(bar);
      line.append(leg, root);
      this.steps.push({ root, icon, bar });
    }
    this.steps[this.steps.length - 1].root.classList.add('cf-thing');
    const head = h('div', 'cf-head');
    head.append(h('span', 'cf-gear', '⚙'), h('span', '', 'Making'), this.title);
    if (this.steps.length > 1) head.append(h('span', 'cf-auto', 'its parts are made for you'));
    const cancel = button('craftq-cancel', '✕', () => g.cancel_craft(0));
    cancel.title = 'Cancel this craft and get the materials back';
    cancel.setAttribute('aria-label', 'Cancel this craft');
    head.append(this.more, cancel);
    this.el.replaceChildren(head, line);
    this.el.classList.remove('hidden', 'finished');
  }

  /** An item's bare icon with its number. */
  private goods(item: number, n: number): { root: HTMLElement; icon: HTMLCanvasElement } {
    const root = h('div', 'cf-goods');
    root.title = this.game.item_name(item);
    const icon = h('canvas');
    icon.width = icon.height = ICON_PX;
    icon.getContext('2d')!.drawImage(this.icon(item), 0, 0);
    root.append(icon, h('span', 'cf-n', `×${n}`));
    return { root, icon };
  }

  /** The order left the queue: finished (its item is in the pack and flies to its slot) or cancelled. */
  private finish(): boolean {
    const g = this.game;
    if (g.item_total(this.item) <= this.had) {
      this.hide();
      return false;
    }
    this.doneAt = performance.now();
    this.el.classList.add('finished');
    for (const s of this.steps) {
      s.root.classList.remove('now');
      s.root.classList.add('done');
      s.bar.style.width = '100%';
      s.icon.style.opacity = '1';
    }
    for (let i = 0; i < g.inventory_size(); i++) {
      if (g.slot_count(i) === 0 || g.slot_item(i) !== this.item) continue;
      const to = guideElement(`pack:${i}`) ?? guideElement(`hotbar:${i}`);
      if (to) fly(this.steps[this.steps.length - 1].icon, to);
      break;
    }
    return true;
  }

  private hide(): void {
    this.steps = [];
    this.doneAt = 0;
    this.el.classList.add('hidden');
  }

  /** Over the foot of the build menu while that shows, else above the hotbar. */
  private place(): void {
    const menu = document.querySelector<HTMLElement>('.inv-backdrop:not(.hidden) .inv-build:not(.hidden)');
    const box = menu?.getBoundingClientRect();
    const docked = box !== undefined && box.width > 0;
    this.el.style.left = docked ? `${box.left + box.width / 2}px` : '';
    this.el.style.bottom = docked ? `${Math.max(8, window.innerHeight - box.bottom)}px` : '';
  }
}

/** A copy of the finished item's icon flies from the flow to its slot, which lights up. */
function fly(from: HTMLCanvasElement, to: HTMLElement): void {
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
  const copy = h('canvas', 'cf-fly');
  copy.width = copy.height = ICON_PX;
  copy.getContext('2d')!.drawImage(from, 0, 0);
  Object.assign(copy.style, { left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px` });
  document.body.append(copy);
  const dx = b.left + b.width / 2 - a.left - a.width / 2, dy = b.top + b.height / 2 - a.top - a.height / 2;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const flight = copy.animate(
    [
      { transform: 'translate(0, 0) scale(1)' },
      { transform: `translate(${dx * 0.5}px, ${Math.min(dy, 0) * 0.5 - 60}px) scale(1.5)`, offset: 0.45 },
      { transform: `translate(${dx}px, ${dy}px) scale(0.9)` },
    ],
    { duration: calm ? 1 : FLY_MS, easing: 'ease-in-out' },
  );
  flight.onfinish = () => {
    copy.remove();
    to.classList.add('cf-landed');
    window.setTimeout(() => to.classList.remove('cf-landed'), 900);
  };
}
