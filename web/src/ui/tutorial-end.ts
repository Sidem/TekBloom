// The end of the tutorial: after the camera's flight over the ores (engine `glance/tour.rs`) this card says it is done, shows
// what the player can build now, and starts a world of their own or the advanced tutorial (whose own card shows the keys of the
// screens it taught, too). The view stays up over the yard behind it. "Stay and
// build" (or Escape) brings the camera back to the player. It opens once, right after the last lesson; later the button
// under Play does the same (tutorial-link.ts). It frees the mouse like any panel (listed in main.ts).

import './tutorial-end.css';
import { FIRST_SEED, message, type Session, switchTo } from '../save/session';
import { newTutorial, newWorld, type WorldMeta, type WorldStore } from '../save/store';
import type { Game } from '../wasm/engine.js';
import { button, h } from './dom';
import { keyLabels } from './keyboard-layout';
import { rememberDone } from './tutorial-link';
import { tutorialTag } from './tutorials';

/** The screens the advanced tutorial taught, by the key (`KeyboardEvent.code`) that opens each. */
const SCREENS = [
  ['KeyT', 'Research'],
  ['KeyP', 'Power and machines'],
  ['KeyM', 'Map'],
  ['KeyB', 'Ghost mode'],
  ['KeyL', 'Blueprints'],
];

export class TutorialEnd {
  /** Called after the screen closes. `resume` is true when play should continue. */
  onClose: (resume: boolean) => void = () => {};
  private readonly el = h('div', 'tutorial-end hidden');
  private readonly start = button('te-start', 'Start a new world', () => this.go(newOwnWorld));
  private readonly more = button('secondary-btn', 'Advanced', () => this.go(async () => newTutorial(true)));
  private readonly back = button('secondary-btn hidden', '', () => this.go(playedWorld));
  private readonly note = h('p', 'te-note');

  constructor(
    private readonly game: Game,
    private readonly icon: (item: number) => HTMLCanvasElement,
    private readonly store: WorldStore | null,
    private readonly session: Session | null,
  ) {
    this.el.setAttribute('role', 'dialog');
    this.el.setAttribute('aria-label', 'Tutorial complete');
    window.addEventListener('keydown', (e) => {
      if (!this.isOpen || e.key !== 'Escape' || e.repeat) return;
      e.preventDefault();
      this.close(false);
    });
    this.more.append(tutorialTag());
    document.body.append(this.el);
  }

  get isOpen(): boolean {
    return !this.el.classList.contains('hidden');
  }

  /** Every frame. `free`: no menu or panel is open; `rides`: the comfort setting lets the camera fly. True when it opened. */
  update(free: boolean, rides: boolean): boolean {
    if (!rides) this.game.skip_tour();
    if (!free || !this.game.take_tour_end()) return false;
    this.open();
    return true;
  }

  private open(): void {
    rememberDone();
    const tools = h('div', 'te-tools');
    for (const item of this.game.tutorial_tools()) {
      const tool = h('div', 'te-tool');
      tool.title = this.game.item_name(item);
      const from = this.icon(item);
      const icon = h('canvas');
      [icon.width, icon.height] = [from.width, from.height];
      icon.getContext('2d')!.drawImage(from, 0, 0);
      tool.append(icon, h('span', 'te-check', '✓'));
      tools.append(tool);
    }
    const advanced = this.game.is_advanced_tutorial();
    const keys = h('div', 'te-keys');
    for (const [code, name] of advanced ? SCREENS : []) {
      const key = h('div', 'te-key');
      key.append(h('span', 'hint-cap', keyLabels.label(code)), h('span', '', name));
      keys.append(key);
    }
    const buttons = h('div', 'te-buttons');
    if (this.session) buttons.append(this.start, ...(advanced ? [] : [this.more]), this.back);
    buttons.append(button('secondary-btn', 'Stay and build here', () => this.close(true)));
    this.note.textContent = advanced
      ? 'These keys work in every world.'
      : 'Coal, iron and copper lie near the start of every world. If you like, the advanced tutorial goes on with research, an ore mine under the ground, power and blueprints.';
    const title = advanced ? 'Advanced tutorial complete!' : 'Basics tutorial complete!';
    this.el.replaceChildren(h('h2', '', title), tools, ...(advanced ? [keys] : []), this.note, buttons);
    this.el.classList.remove('hidden');
    this.start.focus();
    if (this.store) playedWorld(this.store).then((w) => this.offerBack(w)).catch(() => {});
  }

  /** Someone who played before gets the way back to their world too. */
  private offerBack(world: WorldMeta | undefined): void {
    if (world) this.back.textContent = `Back to "${world.name}"`;
    this.back.classList.toggle('hidden', !world);
  }

  close(resume: boolean): void {
    this.el.classList.add('hidden');
    this.game.end_tour();
    this.onClose(resume);
  }

  private go(pick: (store: WorldStore) => Promise<WorldMeta | undefined>): void {
    const { store, session } = this;
    if (!store || !session) return;
    this.start.disabled = this.more.disabled = this.back.disabled = true;
    pick(store)
      .then((world) => world && switchTo(store, session, world))
      .catch((err: unknown) => {
        this.start.disabled = this.more.disabled = this.back.disabled = false;
        this.note.textContent = message(err);
      });
  }
}

/** The world a new player's first visit made and never played, else a new one with a land of its own. */
async function newOwnWorld(store: WorldStore): Promise<WorldMeta> {
  const own = (await store.list()).filter((w) => !w.tutorial);
  const fresh = own.find((w) => w.slot === null && !w.creative);
  if (fresh) return fresh;
  if (own.length === 0) return newWorld('My world', FIRST_SEED);
  return newWorld(`My world ${own.length + 1}`, crypto.getRandomValues(new Uint32Array(1))[0]);
}

async function playedWorld(store: WorldStore): Promise<WorldMeta | undefined> {
  return (await store.list()).find((w) => !w.tutorial && w.slot !== null);
}
