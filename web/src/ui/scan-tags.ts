// Tags in the world over the deposits a scan lit up (scan-echo.ts), each at the top of its beam: the ore, how big it is
// and how far away. The one looked at opens: its full name, how deep it lies, what an advanced scanner knows of it (the
// ore left and how long a full-speed mine lasts on it) and the key that marks it, or takes the mark away. Tags that would cover each other make
// way for the better one (marked, looked at, then nearest). Text is written only when it changes, tags are reused.

import './scan-tags.css';
import type { ScanDeposit } from '../render/scan-pass';
import type { Renderer } from '../render/renderer';
import type { Game } from '../wasm/engine.js';
import { h } from './dom';
import { cssColour, depth, duration, type Icon, oreIcon, setText, sizeBar, units } from './scan-bits';
import { type ScanEcho, tagRise } from './scan-echo';
import { renderControlChip } from './target-controls';

/** The most tags shown at once, nearest first (the looked-at and the marked one always are). */
const MOST = 10;
/** The room a closed tag takes on the screen, for keeping them apart (px). */
const ROOM_X = 130;
const ROOM_Y = 34;
/** Tags stay below this line (px), under the readouts at the top: one whose beam ends above it slides down the beam. */
const TOP = 150;

interface Tag {
  el: HTMLElement;
  mark: HTMLElement;
  marked: boolean | null;
  away: HTMLElement;
  deep: HTMLElement;
}

export class ScanTags {
  private readonly el = h('div', 'scan-tags');
  private readonly tags = new Map<string, Tag>();

  constructor(private readonly game: Game, private readonly renderer: Renderer, private readonly icon: Icon) {
    document.getElementById('hud')!.prepend(this.el); // behind every card
  }

  /** Call after rendering, every frame. */
  update(echo: ScanEcho, now: number): void {
    const g = this.game;
    const marked = echo.chosen ? echo.tracked?.deposit : null;
    const shown = new Set<string>();
    if (echo.lit(now) || marked) {
      const eye = [g.eye_x(), g.eye_y(), g.eye_z()];
      const first = [marked, echo.focus].filter((d): d is ScanDeposit => !!d);
      const near = echo.candidates.map((d) => ({ d, away: Math.hypot(d.x - eye[0], d.z - eye[2]) })).sort((a, b) => a.away - b.away);
      const taken: [number, number][] = [];
      for (const d of [...first, ...near.map((n) => n.d)]) {
        if (shown.has(d.id) || shown.size >= MOST) continue;
        const away = Math.hypot(d.x - eye[0], d.z - eye[2]);
        const glow = echo.glow(d, now, away);
        if (glow < 0.05) continue;
        const at = this.place(d, away, eye);
        if (!at) continue;
        const open = first.includes(d);
        if (!open && taken.some(([x, y]) => Math.abs(x - at[0]) < ROOM_X && Math.abs(y - at[1]) < ROOM_Y)) continue;
        taken.push(at);
        shown.add(d.id);
        const tag = this.tag(d, echo.advanced);
        tag.el.classList.toggle('open', open);
        tag.el.classList.toggle('marked', d === marked);
        if (tag.marked !== (d === marked)) {
          tag.marked = d === marked;
          tag.mark.replaceChildren(renderControlChip({ spec: 'U', label: tag.marked ? 'Unmark' : 'Mark' }));
        }
        tag.el.classList.toggle('looked', d === echo.focus);
        tag.el.style.opacity = String(Math.round(glow * 20) / 20);
        tag.el.style.transform = `translate(${Math.round(at[0])}px, ${Math.round(at[1])}px) translate(-50%, -100%)`;
        setText(tag.away, `${Math.round(away)} m`);
        setText(tag.deep, depth(g.player_y(), d.y));
      }
    }
    for (const [id, tag] of this.tags) {
      if (shown.has(id)) continue;
      tag.el.remove();
      this.tags.delete(id);
    }
  }

  /** Where on the screen `d`'s tag stands: the top of its beam, or as far down it as `TOP` asks. */
  private place(d: ScanDeposit, away: number, eye: number[]): [number, number] | null {
    const x = d.x - eye[0], z = d.z - eye[2];
    const top = this.renderer.project(x, d.ground + tagRise(away) - eye[1], z);
    if (top && top[1] >= TOP) return top;
    const foot = this.renderer.project(x, d.y - eye[1], z);
    if (!foot || foot[1] <= TOP) return top;
    if (!top) return [foot[0], TOP]; // right under the player, looking down: the top is behind the camera
    const t = (TOP - top[1]) / (foot[1] - top[1]);
    return [top[0] + (foot[0] - top[0]) * t, TOP];
  }

  private tag(d: ScanDeposit, advanced: boolean): Tag {
    let tag = this.tags.get(d.id);
    if (tag) return tag;
    const el = h('div', 'scan-tag');
    el.style.setProperty('--ore', cssColour(d.colour));
    const away = h('span', 'scan-figure'), deep = h('span', 'scan-figure scan-depth');
    const head = h('div', 'scan-tag-head');
    head.append(oreIcon(this.game, this.icon, d.ore), h('span', 'scan-tag-ore', this.game.ore_name(d.ore)), h('span', 'scan-tag-name', d.name), sizeBar(d.rank), away, deep);
    el.append(head);
    const more = h('div', 'scan-tag-more');
    if (advanced) more.append(h('span', 'scan-figure', `${units(d.units)} ore`), h('span', 'scan-figure', `⏱ ${duration(d.minutes)}`));
    const mark = h('span', 'scan-tag-mark');
    more.append(mark);
    el.append(more);
    this.el.append(el);
    this.tags.set(d.id, (tag = { el, mark, marked: null, away, deep }));
    return tag;
  }
}
