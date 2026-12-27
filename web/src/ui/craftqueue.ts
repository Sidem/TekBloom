// Hand-craft queue strip, above the hotbar (also over the inventory screen): one group per queued order, and
// in it one chip per step still to run, in running order: the parts first (planks, plates), what was asked
// for last (the box), each with the amount still to come and, on the step being worked on, a progress bar.
// Only the first few orders are drawn, the rest as a count. Finished steps drop off the front. The ✕ on a group cancels the order and returns its materials and the
// parts already made. The first time something is made, craft-flow.ts shows it big instead. The engine owns the queue (`craft_queue`, `craft_steps`); this only draws it. Call
// `update` every frame: it rebuilds the groups when the queue changes and otherwise moves the bar.

import './craftqueue.css';
import type { Game } from '../wasm/engine.js';
import { CraftFlow } from './craft-flow';
import { button, h } from './dom';

const ICON_PX = 64;
/** Orders drawn at once; the rest are counted ("+3 more queued"), and run in turn as these finish. */
const MAX_SHOWN = 3;

export class CraftQueueView {
  private readonly el = h('div', 'craftq hidden');
  /** The progress bar of the step being worked on in each order (only the first order's moves). */
  private bars: HTMLElement[] = [];
  private shape = '';
  private clear = '0px';
  private readonly flow: CraftFlow;

  constructor(
    private readonly game: Game,
    private readonly icon: (item: number) => HTMLCanvasElement,
  ) {
    this.flow = new CraftFlow(game, icon);
    this.el.setAttribute('aria-label', 'Crafting queue');
    document.body.append(this.el);
  }

  update(): void {
    const g = this.game;
    const orders = g.craft_queue().length / 3;
    const steps: Uint32Array[] = [];
    let shape = '';
    for (let o = 0; o < orders; o++) {
      const s = g.craft_steps(o);
      steps.push(s);
      for (let i = 0; i < s.length; i += 3) shape += `${s[i]}:${s[i + 1]},`;
      shape += '|';
    }
    const big = this.flow.update(steps[0], orders - 1);
    this.el.classList.toggle('hidden', big || orders === 0);
    // The opening's card stands above whichever of the two shows (hint-stage.css).
    const clear = big ? '96px' : orders > 0 ? '32px' : '0px';
    if (clear !== this.clear) document.body.style.setProperty('--craft-clear', (this.clear = clear));
    if (shape !== this.shape) this.rebuild(steps, shape);
    if (!big && orders > 0) this.place();
    this.bars.forEach((bar, o) => (bar.style.width = `${steps[o][2] / 10}%`));
  }

  /** In the foot of the inventory screen while that shows (it covers no slot there), else above the hotbar. */
  private place(): void {
    const foot = document.querySelector<HTMLElement>('.inv-backdrop:not(.hidden) .sc')?.getBoundingClientRect();
    const docked = foot !== undefined && foot.height > 0;
    const middle = docked ? window.innerHeight - foot.top - foot.height / 2 : 0;
    this.el.style.bottom = docked ? `${Math.max(4, middle - this.el.offsetHeight / 2)}px` : '';
  }

  private rebuild(steps: Uint32Array[], shape: string): void {
    this.shape = shape;
    this.bars = [];
    const g = this.game;
    const groups = steps.slice(0, MAX_SHOWN).map((s, order) => {
      const group = h('div', 'craftq-order');
      const last = s.length / 3 - 1;
      for (let i = 0; i <= last; i++) {
        const item = s[i * 3];
        const chip = h('div', i === last ? 'craftq-chip' : 'craftq-chip part');
        chip.dataset.item = String(item);
        chip.dataset.count = String(s[i * 3 + 1]);
        const canvas = h('canvas');
        canvas.width = canvas.height = ICON_PX;
        canvas.getContext('2d')!.drawImage(this.icon(item), 0, 0);
        const track = h('span', 'craftq-bar');
        const fill = h('span', 'craftq-fill');
        track.append(fill);
        if (i === 0) this.bars.push(fill);
        chip.append(canvas, h('span', 'craftq-n', `×${s[i * 3 + 1]}`), track);
        if (i > 0) group.append(h('span', 'craftq-next', '›'));
        group.append(chip);
      }
      const cancel = button('craftq-cancel', '✕', () => g.cancel_craft(order));
      cancel.title = 'Cancel this craft and get the materials back';
      cancel.setAttribute('aria-label', 'Cancel this craft');
      group.append(cancel);
      return group;
    });
    // A long queue shows its first orders and a count, so it never grows into a wall over the screen.
    const more = steps.length - MAX_SHOWN;
    if (more > 0) groups.push(h('div', 'craftq-more', `+${more} more queued`));
    this.el.replaceChildren(...groups);
  }
}