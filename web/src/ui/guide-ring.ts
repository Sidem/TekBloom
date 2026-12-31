// The guide's pointer on screen (ONB-PANEL): one pulsing ring round the button, slot or tile the engine asks for now
// (`guide_target`, guide_target.rs), whichever panel it sits in. An element is found by its `data-guide` attribute, the
// very name the engine gives, so a new target needs only that attribute; when several carry it (a recipe's tile and its
// tab), the last one showing wins, unless one is the step after the others (`data-guide-next`: a tech's Research button
// once its chip was clicked). It also tells the engine which panel is open (`set_open_panel`), so the tip's words follow,
// and moves the inventory screen (in the tutorial any screen it names) down (`guide-docked`) to leave room for the card
// above it. To teach another screen: a row in `named` (main.ts) and its name in the engine's `Panel::from_name`. A target
// below the fold of its panel is scrolled into view while it is new; the ring goes while the player scrolls it away. While an item's
// page (`item-guide.ts`) covers the build menu, a recipe's ring sits on the button that leads back to the menu.
// A thing to read instead of a button to press gets the light and its note as well (guide-note.ts); a slot of the hotbar
// gets its key above it instead of the ring (guide-key.ts).

import './guide-ring.css';
import type { Game } from '../wasm/engine.js';
import { h } from './dom';
import { GuideKey } from './guide-key';
import { GuideNote } from './guide-note';

/** A screen that says which panel it shows: its name for the engine, and the box or machine in it. */
export interface GuideScreen {
  readonly isOpen: boolean;
  guidePanel(): readonly [string, number, number, number];
}

/** Another screen the guide has words for, and the tab it shows if that matters. */
export interface NamedScreen {
  readonly isOpen: boolean;
  readonly guideTab?: string;
}

/** How often the target is asked for and looked up, in ms; the ring itself follows its element every frame. */
const LOOK_MS = 100;
/** How long a new target is kept in view, in ms: the guide's card docks a frame later and takes height from the panel. */
const SETTLE_MS = 600;

export class GuideRing {
  private readonly el = h('div', 'guide-ring hidden');
  private found: HTMLElement | null = null;
  private looked = -Infinity;
  private panel = '';
  /** The panel and target last scrolled into view. */
  private shown = '';
  private settled = 0;
  private readonly note: GuideNote;
  private readonly key = new GuideKey();

  constructor(
    private readonly game: Game,
    private readonly inventory: GuideScreen,
    /** By the engine's names for them (`Panel::from_name`). */
    private readonly named: Record<string, NamedScreen>,
    private readonly panelOpen: () => boolean,
    private readonly wanted: () => boolean,
  ) {
    this.el.setAttribute('aria-hidden', 'true');
    document.body.append(this.el);
    this.note = new GuideNote(() => game.guide_read());
  }

  /** Once a frame, before the tips are drawn. */
  update(now: number): void {
    const inv = this.inventory.isOpen;
    const name = inv ? '' : this.screenName();
    const panel = inv ? this.inventory.guidePanel() : ([name || (this.panelOpen() ? 'other' : ''), 0, 0, 0] as [string, number, number, number]);
    const key = panel.join();
    if (key !== this.panel) {
      this.panel = key;
      this.looked = -Infinity;
      this.game.set_open_panel(...panel);
      document.body.classList.toggle('guide-docked', inv || (name !== '' && this.game.is_tutorial()));
    }
    // A screen that redraws its rows leaves the old element behind: look again at once.
    if (now - this.looked >= LOOK_MS || this.found?.isConnected === false) {
      this.looked = now;
      const target = this.wanted() ? this.game.guide_target() : '';
      this.found = target ? guideElement(target) : null;
      const what = this.found ? `${key} ${target}` : '';
      if (what !== this.shown) this.settled = now + SETTLE_MS;
      this.shown = what;
      if ((inv || name) && now < this.settled && this.found && !onTop(this.found)) this.found.scrollIntoView({ block: 'center' });
      if ((inv || name) && this.found && !onTop(this.found)) this.found = null;
      if (inv && !this.found && target.startsWith('recipe:')) this.found = guideElement('build-menu');
    }
    const box = this.found?.getBoundingClientRect();
    const on = box !== undefined && box.width > 0;
    const slot = on && GuideKey.wants(this.found);
    this.key.update(slot ? this.found : null);
    this.el.classList.toggle('hidden', !on || slot);
    this.note.update(on ? this.game.guide_note() : '', this.found);
    if (!on) return;
    this.el.style.transform = `translate(${box.left}px, ${box.top}px)`;
    this.el.style.width = `${box.width}px`;
    this.el.style.height = `${box.height}px`;
  }

  /** The named screen that is open, with its tab: `stats-power`. */
  private screenName(): string {
    for (const [name, screen] of Object.entries(this.named)) {
      if (screen.isOpen) return screen.guideTab ? `${name}-${screen.guideTab}` : name;
    }
    return '';
  }
}

/** Whether the middle of `el` can be seen and clicked: not scrolled out of its panel. */
function onTop(el: HTMLElement): boolean {
  const box = el.getBoundingClientRect();
  return el.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2));
}

/** The last element on show that carries the name `target` (a `data-guide-next` one before all others), or null. */
export function guideElement(target: string): HTMLElement | null {
  const all = [...document.querySelectorAll<HTMLElement>(`[data-guide="${target}"]`)].filter((el) => el.getClientRects().length > 0);
  return all.find((el) => 'guideNext' in el.dataset) ?? all[all.length - 1] ?? null;
}
