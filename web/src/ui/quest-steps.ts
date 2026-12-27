// The quest card as a small log (QUEST-LOG, `quest-steps.css`): the steps of the chapter the current quest belongs to, one
// dot each in the head, and round the open quest the one just done, ticked, and what comes next, dim. The order is the
// engine's quest order; names and icons never change, so they are read once. The card itself is `quest-hud.ts`.

import './quest-steps.css';
import type { Game } from '../wasm/engine.js';
import { h } from './dom';
import { parseQuestSnapshot } from './quest-model';

/** How many steps after the open one are shown. */
const AHEAD = 2;

interface Step {
  id: number;
  chapter: number;
  title: string;
  icon: number;
}

export class QuestSteps {
  readonly dots = h('span', 'qs-dots');
  /** Above and below the open quest. */
  readonly before = h('div', 'qs-list');
  readonly after = h('div', 'qs-list');
  private readonly steps: Step[] = [];
  private shown = '';

  constructor(
    game: Game,
    private readonly icon: (item: number, cls: string) => HTMLCanvasElement,
  ) {
    for (let id = 0; id < game.quest_count(); id++) {
      const s = parseQuestSnapshot(game.quest_snapshot(id));
      if (s) this.steps.push({ id, chapter: s.chapter, title: s.title, icon: s.icon });
    }
  }

  /** Shows the chapter round the open quest `id`; `done` are the finished ones. */
  update(id: number, done: Set<number>): void {
    const open = this.steps.find((s) => s.id === id);
    const chapter = this.steps.filter((s) => s.chapter === open?.chapter);
    const key = `${id}:${chapter.filter((s) => done.has(s.id)).map((s) => s.id)}`;
    if (!open || key === this.shown) return;
    this.shown = key;
    this.dots.replaceChildren(
      ...chapter.map((s) => h('i', s.id === id ? 'qs-now' : done.has(s.id) ? 'qs-done' : '')),
    );
    this.dots.title = `${chapter.filter((s) => done.has(s.id)).length} of ${chapter.length} steps done`;
    const finished = chapter.filter((s) => done.has(s.id) && s.id !== id);
    const last = finished[finished.length - 1];
    this.before.replaceChildren(...(last ? [this.row(last, true, finished.length > 1 ? `+${finished.length - 1}` : '')] : []));
    const next = chapter.filter((s) => s.id > id && !done.has(s.id));
    this.after.replaceChildren(...next.slice(0, AHEAD).map((s) => this.row(s, false, '')));
  }

  private row(s: Step, done: boolean, more: string): HTMLElement {
    const el = h('div', done ? 'qs-row qs-row-done' : 'qs-row');
    el.append(done ? h('span', 'qs-tick', '✓') : this.icon(s.icon, 'qs-ico'), h('span', 'qs-title', s.title));
    if (more) el.append(h('span', 'qs-more', more));
    return el;
  }
}
