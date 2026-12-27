// The guide's pointer on screen (ONB-PANEL): one pulsing ring round the button, slot or tile the engine asks for now
// (`guide_target`, guide_target.rs), whichever panel it sits in. An element is found by its `data-guide` attribute, the
// very name the engine gives, so a new target needs only that attribute; when several carry it (a recipe's tile and its
// tab), the last one showing wins. It also tells the engine which panel is open (`set_open_panel`), so the tip's words
// follow, and moves the inventory screen down (`guide-docked`) to leave room for the opening's card above it. A target
// below the fold of its panel is scrolled into view once; the ring goes while the player scrolls it away. While an item's
// page (`item-guide.ts`) covers the build menu, a recipe's ring sits on the button that leads back to the menu.

import './guide-ring.css';
import type { Game } from '../wasm/engine.js';
import { h } from './dom';

/** A screen that says which panel it shows: its name for the engine, and the box or machine in it. */
export interface GuideScreen {
  readonly isOpen: boolean;
  guidePanel(): readonly [string, number, number, number];
}

/** How often the target is asked for and looked up, in ms; the ring itself follows its element every frame. */
const LOOK_MS = 100;

export class GuideRing {
  private readonly el = h('div', 'guide-ring hidden');
  private found: HTMLElement | null = null;
  private looked = -Infinity;
  private panel = '';
  /** The panel and target last scrolled into view. */
  private shown = '';

  constructor(
    private readonly game: Game,
    private readonly inventory: GuideScreen,
    private readonly panelOpen: () => boolean,
    private readonly wanted: () => boolean,
  ) {
    this.el.setAttribute('aria-hidden', 'true');
    document.body.append(this.el);
  }

  /** Once a frame, before the tips are drawn. */
  update(now: number): void {
    const inv = this.inventory.isOpen;
    const panel = inv ? this.inventory.guidePanel() : ([this.panelOpen() ? 'other' : '', 0, 0, 0] as const);
    const key = panel.join();
    if (key !== this.panel) {
      this.panel = key;
      this.looked = -Infinity;
      this.game.set_open_panel(...panel);
      document.body.classList.toggle('guide-docked', inv);
    }
    if (now - this.looked >= LOOK_MS) {
      this.looked = now;
      const target = this.wanted() ? this.game.guide_target() : '';
      this.found = target ? guideElement(target) : null;
      const what = this.found ? `${key} ${target}` : '';
      if (inv && what !== this.shown) this.found?.scrollIntoView({ block: 'center' });
      this.shown = what;
      if (inv && this.found && !onTop(this.found)) this.found = null;
      if (inv && !this.found && target.startsWith('recipe:')) this.found = guideElement('build-menu');
    }
    const box = this.found?.getBoundingClientRect();
    const on = box !== undefined && box.width > 0;
    this.el.classList.toggle('hidden', !on);
    if (!on) return;
    this.el.style.transform = `translate(${box.left}px, ${box.top}px)`;
    this.el.style.width = `${box.width}px`;
    this.el.style.height = `${box.height}px`;
  }
}

/** Whether the middle of `el` can be seen and clicked: not scrolled out of its panel. */
function onTop(el: HTMLElement): boolean {
  const box = el.getBoundingClientRect();
  return el.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2));
}

/** The last element on show that carries the name `target`, or null. */
export function guideElement(target: string): HTMLElement | null {
  const all = document.querySelectorAll<HTMLElement>(`[data-guide="${target}"]`);
  for (let i = all.length - 1; i >= 0; i--) if (all[i].getClientRects().length > 0) return all[i];
  return null;
}
