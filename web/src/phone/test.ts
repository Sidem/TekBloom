// The phone test (`?touch`): how fast a saved world runs on a phone, and whether it has the memory. A readout of the whole
// run's numbers (run-stats.ts) over the game that phone.ts makes playable, always with the picture at `PHONE`. It notices when
// the page before this one vanished without closing, which is how a phone ends a page that used too much memory.
// Also in the address: `save=<name>` fetches `saves/<name>.ocworld` and opens it; `log` sends the readout to the computer that
// serves the page every `LOG_MS` (both need `npm run phone`, scripts/phone.mjs). To show another number: a line in `text`.

import './test.css';
import type { Assets } from '../assets';
import type { FlightLog } from '../diagnostics/flight-log';
import { graphicsFacts, machineFacts, megabytes } from '../diagnostics/machine';
import type { Input } from '../input';
import type { Renderer } from '../render/renderer';
import { importWorld } from '../save/export';
import { unpack, type WorldStore } from '../save/store';
import { h } from '../ui/dom';
import type { Game } from '../wasm/engine';
import { judgeStart, type Mark, RunStats, type RunSummary } from './run-stats';

const MARK_KEY = 'tekbloom.phoneTest';
const SHOW_MS = 2000;
const LOG_MS = 10_000;
/** More rows than a fast screen draws between two readouts. */
const ROWS = 400;
/** What was agreed before measuring: half the frames within 33.3 ms (30 fps; a phone that caps at 30 reads a little over), the
 *  engine at full speed, and no crash in this many minutes. */
const GO = { p50: 34, ticksPerSecond: 57, minutes: 15 };
/** Seconds of play before the readout says how it looks: the first ones are all loading. */
const JUDGE_AFTER = 30;

export interface TestSources {
  game: Game;
  input: Input;
  renderer: Renderer;
  canvas: HTMLCanvasElement;
  memory: WebAssembly.Memory;
  log: () => FlightLog;
}

export class PhoneTest {
  private readonly el = h('pre', 'phone-readout');
  private readonly mark: Mark;
  private readonly run = new RunStats();
  private recent: RunSummary = this.run.summary();
  private src: TestSources | null = null;
  private graphics = '';
  private startedAt = 0;
  private shownAt = -Infinity;
  private loggedAt = -Infinity;
  private peakHeapMb = 0;

  constructor(private readonly params: URLSearchParams) {
    this.mark = judgeStart(readMark(), params.has('save'));
    this.keepMark();
    window.addEventListener('pagehide', () => this.setState('closed'));
    window.addEventListener('pageshow', () => this.mark.state === 'closed' && this.setState(this.src ? 'playing' : 'loading'));
    document.addEventListener('visibilitychange', () => {
      if (this.mark.state !== 'closed') this.setState(document.hidden ? 'hidden' : this.src ? 'playing' : 'loading');
    });
    document.body.append(this.el);
    this.el.textContent = ['Phone test', this.visits(), ...(this.mark.last ? [`before the crash:\n${this.mark.last}`] : [])].join('\n');
    if (this.mark.crashes || this.mark.dropped) this.send({ event: 'start', mark: this.mark });
  }

  /** `?save=`: stores that world and loads the page again into it, so reading the file doesn't count in the memory measured.
   *  True when the page is on its way. */
  async fetchWorld(store: WorldStore, loading: Promise<Assets>): Promise<boolean> {
    const name = this.params.get('save');
    if (!name) return false;
    await loading; // the engine reads the file
    const response = await fetch(`saves/${encodeURIComponent(name)}.ocworld`);
    if (!response.ok) throw new Error(`there is no saves/${name}.ocworld here`);
    const title = `Phone test ${name}`;
    for (const old of await store.list()) if (old.name === title) await store.delete(old.id);
    const world = await importWorld(store, await unpack(new Uint8Array(await response.arrayBuffer())), title);
    this.params.delete('save');
    this.params.set('play', world.id);
    location.replace(`?${this.params}`);
    return true;
  }

  /** A world is open: measuring starts with play. */
  play(src: TestSources): void {
    this.src = src;
    this.el.addEventListener('click', () => this.el.classList.toggle('brief'));
    this.setState('playing');
    const { gl } = src.renderer, layers = gl.getParameter(gl.MAX_ARRAY_TEXTURE_LAYERS) as number, error = gl.getError();
    this.graphics = `layers ${src.game.texture_layers()}/${layers}${error ? ` · GL error ${error}` : ''}`;
    void Promise.all([machineFacts(), graphicsFacts(gl)]).then(([machine, graphics]) => {
      this.graphics = `${(graphics as { name?: string }).name || 'graphics not named'} · ${this.graphics}`;
      this.send({ event: 'machine', machine, graphics, glError: error });
    });
  }

  /** Once per frame, after everything else. */
  update(now: number): void {
    const { src } = this;
    if (!src) return;
    this.el.classList.toggle('hidden', this.startedAt > 0 && !src.input.locked); // it would cover a panel's close button
    if (now - this.shownAt < SHOW_MS) return;
    this.shownAt = now;
    const rows = src.log().columns(ROWS);
    if (!this.startedAt) {
      if (src.input.locked) {
        this.startedAt = now;
        this.el.classList.add('brief', 'tappable');
      }
      return this.run.skip(rows);
    }
    this.run.add(rows);
    const recent = new RunStats();
    recent.add(rows);
    this.recent = recent.summary();
    this.el.textContent = this.mark.last = this.text(src);
    this.keepMark();
    if (now - this.loggedAt < LOG_MS) return;
    this.loggedAt = now;
    this.send({ event: 'numbers', run: this.run.summary(), recent: this.recent, text: this.mark.last.split('\n') });
  }

  private text({ memory, canvas }: TestSources): string {
    const r = this.run.summary(), n = this.recent, ms = (v: number) => v.toFixed(1);
    const heap = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory; // Chrome only
    if (heap) this.peakHeapMb = Math.max(this.peakHeapMb, megabytes(heap.usedJSHeapSize));
    const good = r.p50 <= GO.p50 && r.ticksPerSecond >= GO.ticksPerSecond && !this.mark.crashes;
    return [
      `${clock(r.seconds)} of ${GO.minutes}:00 · ${r.seconds < JUDGE_AFTER ? 'measuring' : good ? 'GO so far' : 'NO-GO so far'}`,
      `frame p50 ${ms(r.p50)} p95 ${ms(r.p95)} ms`,
      `just now  ${ms(n.p50)}     ${ms(n.p95)} ms`,
      `engine ${ms(r.engine)} draw ${ms(r.draw)} other ${ms(r.other)} wait ${ms(r.wait)}`,
      `ticks ${r.ticksPerSecond.toFixed(0)}/s · ${canvas.width}x${canvas.height}`,
      `wasm ${megabytes(memory.buffer.byteLength)} MB · js peak ${heap ? `${this.peakHeapMb} MB` : '?'}`,
      this.visits(),
      this.graphics,
    ].join('\n');
  }

  private visits(): string {
    const { loads, crashes, dropped } = this.mark;
    return `loads ${loads} · crashes ${crashes} · dropped in background ${dropped}`;
  }

  private setState(state: Mark['state']): void {
    this.mark.state = state;
    this.keepMark();
  }

  private keepMark(): void {
    try {
      localStorage.setItem(MARK_KEY, JSON.stringify(this.mark));
    } catch {
      // No storage: crashes go unnoticed.
    }
  }

  private send(what: object): void {
    if (!this.params.has('log')) return;
    void fetch('phone-log', { method: 'POST', body: JSON.stringify(what) }).catch(() => {});
  }
}

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

function readMark(): Mark | null {
  try {
    return JSON.parse(localStorage.getItem(MARK_KEY) ?? 'null') as Mark | null;
  } catch {
    return null;
  }
}
