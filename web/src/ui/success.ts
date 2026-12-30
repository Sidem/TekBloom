// Something was solved: the sound and the banner that go with the engine's confetti (`cheer.rs`). A task of a tutorial
// room rings one bell, each a step higher than the last (`room_progress`); a finished room brings a banner with a pip for
// every room, the new one popping in, and a chord; the last one brings a bigger banner and a fanfare.
// For a puzzle to come: `Game::cheer` in the engine is enough for confetti, sound and banner; to give the banner words or
// pips of its own, call `celebrate`.

import './success.css';
import type { Game } from '../wasm/engine.js';
import { h } from './dom';

/** What it plays (audio/sound.ts). */
export interface SuccessSound {
  taskDone(step: number): void;
  cue(action: 'solved' | 'triumph'): void;
}

/** `take_cheer`'s answer for the last of a set. */
const WON_ALL = 2;
/** How long the banner stays, in ms (success.css animates it away at the end). */
const STAY_MS = 3400;
const STAY_ALL_MS = 5200;

export class Success {
  private readonly el = h('div', 'success hidden');
  private until = 0;
  /** The room at hand and the most tasks seen done in it. */
  private room = -1;
  private best = 0;

  constructor(
    private readonly game: Game,
    private readonly sound: SuccessSound,
  ) {
    this.el.setAttribute('role', 'status');
    document.body.append(this.el);
  }

  /** A banner is up: other cards wait until it is gone. */
  get busy(): boolean {
    return performance.now() < this.until;
  }

  /** Every frame. */
  update(): void {
    if (this.until && !this.busy) {
      this.until = 0;
      this.el.classList.add('hidden');
    }
    const [tasks, , room, rooms] = this.game.room_progress();
    const cheer = this.game.take_cheer();
    if (cheer) {
      const all = cheer === WON_ALL;
      this.celebrate(all ? 'All rooms complete!' : 'Room complete!', room ?? 0, rooms ?? 0, all);
    } else if (room !== undefined && room === this.room && tasks > this.best) {
      this.sound.taskDone(tasks - 1);
    }
    if (room === undefined) return;
    this.best = room === this.room ? Math.max(this.best, tasks) : tasks;
    this.room = room;
  }

  /** Shows the banner: `title`, and `of` pips with the first `done` filled (no pips for 0); `all` for the big one. */
  celebrate(title: string, done: number, of: number, all = false): void {
    this.sound.cue(all ? 'triumph' : 'solved');
    const pips = h('div', 'success-pips');
    for (let i = 0; i < of; i++) pips.append(h('i', i < done ? (i === done - 1 || all ? 'on new' : 'on') : ''));
    if (all) [...pips.children].forEach((pip, i) => ((pip as HTMLElement).style.animationDelay = `${250 + i * 70}ms`));
    const card = h('div', 'success-card');
    card.append(h('div', 'success-mark', all ? '★' : '✓'), h('div', 'success-title', title), pips);
    this.el.replaceChildren(h('div', 'success-rays'), card);
    this.el.classList.remove('hidden');
    this.el.classList.toggle('all', all);
    const stay = all ? STAY_ALL_MS : STAY_MS;
    this.el.style.setProperty('--stay', `${stay}ms`);
    this.until = performance.now() + stay;
  }
}
