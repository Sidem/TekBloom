// The button under Resume that leads into the tutorial world and out of it (engine `tutorial.rs`): "Play the tutorial" for a
// new player (it glows), gone once it was finished or a world of their own is saved (the Worlds page keeps a small
// "Tutorial" button), and in the tutorial "Start my own world", which opens the player's
// latest other world or a new one. Whether it was finished is kept per browser. Every tutorial button starts a new tutorial
// world from the beginning; one under way goes on from Continue or the world list. Switching saves and reloads, like the
// world list (`save/session.ts`).

import './tutorial-link.css';
import { FIRST_SEED, message, type Session, switchTo } from '../save/session';
import { newTutorial, newWorld, type WorldMeta, type WorldStore } from '../save/store';
import type { Game } from '../wasm/engine.js';
import { button } from './dom';

const DONE_KEY = 'opencraft.tutorial.done';

export class TutorialLink {
  readonly el: HTMLButtonElement;

  constructor(
    private readonly game: Game,
    private readonly store: WorldStore,
    private readonly session: Session,
    say: (text: string) => void,
  ) {
    const inside = game.is_tutorial();
    this.el = button('secondary-btn tutorial-link', inside ? 'Start my own world' : 'Play the tutorial', () => {
      this.el.disabled = true;
      this.go(inside).catch((err: unknown) => {
        this.el.disabled = false;
        say(message(err));
      });
    });
    const hide = () => this.el.classList.add('hidden');
    if (!inside) {
      if (tutorialDone() || session.meta.slot !== null) hide();
      else store.list().then((all) => all.some((w) => !w.tutorial && w.slot !== null) && hide()).catch(() => {});
    }
    this.el.classList.toggle('tutorial-new', !inside && session.meta.slot === null);
    this.refresh(); // a finished tutorial opened again starts with the menu open
  }

  /** Call when the menu opens: a finished tutorial is remembered, and the way out of it glows. */
  refresh(): void {
    if (!this.game.tutorial_finished()) return;
    rememberDone();
    this.el.classList.add('tutorial-new');
  }

  private async go(out: boolean): Promise<void> {
    await switchTo(this.store, this.session, out ? await this.ownWorld() : newTutorial());
  }

  private async ownWorld(): Promise<WorldMeta> {
    return (await this.store.list()).find((w) => !w.tutorial) ?? newWorld('My world', FIRST_SEED);
  }
}

// Storage can be unavailable (private windows, blocked site data); the button then stays.
function tutorialDone(): boolean {
  try {
    return localStorage.getItem(DONE_KEY) !== null;
  } catch {
    return false;
  }
}

export function rememberDone(): void {
  try {
    localStorage.setItem(DONE_KEY, '1');
  } catch {
    // Not remembered; see tutorialDone.
  }
}
