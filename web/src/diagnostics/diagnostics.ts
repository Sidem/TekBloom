// The diagnostic recording a player makes when the game runs badly, and its file. The flight log (flight-log.ts), one sample
// a second (`SAMPLE_FIELDS`) and the events (watch.ts) are always on and cheap; `start` adds what costs something: the speed
// test (machine.ts) and, for GPU_ON_MS out of every GPU_EVERY_MS, the graphics card's time per pass (render/gpu-timer.ts,
// whose queries slow a frame a little, so most of the recording stays clean). After RECORD_MS of play, or at `finish`, the
// file is built and handed to `onFile`. The file holds no names, seed or save, and leaves the computer only if the player
// sends it. `node scripts/diag.mjs <file>` reads it. To record something more: a field here and a line there.

import type { FrameTimes } from '../render/frame-stats';
import type { QualityStore } from '../render/quality';
import type { Renderer } from '../render/renderer';
import type { SkyStore } from '../render/sky/settings';
import type { Session } from '../save/session';
import type { Game } from '../wasm/engine.js';
import { FLAG, FlightLog, Recent } from './flight-log';
import { graphicsFacts, machineFacts, megabytes, speedTest } from './machine';
import { type DiagEvent, watchBrowser } from './watch';

/** Raise when the file's shape changes; scripts/diag.mjs checks it. */
const FORMAT = 1;
export const RECORD_MS = 60_000;
const GPU_EVERY_MS = 15_000;
const GPU_ON_MS = 5000;
const SAMPLE_MS = 1000;
/** A stretch longer than this counts as this much of the recording, so a freeze or a break doesn't end it. */
const MAX_COUNTED_MS = 1000;

const SAMPLE_FIELDS = [
  'at', 'scriptHeapMb', 'scriptHeapTotalMb', 'engineMb', 'drawCalls', 'meshesVisible', 'meshes', 'quads', 'chunksLoaded', 'chunksQueued',
  'chunksUnmeshed', 'movingBoxes', 'looseItems', 'eyeX', 'eyeY', 'eyeZ', 'drawnWidth', 'drawnHeight',
] as const;

export interface DiagnosticSources {
  game: Game;
  renderer: Renderer;
  canvas: HTMLCanvasElement;
  memory: WebAssembly.Memory;
  frames: FrameTimes;
  quality: QualityStore;
  sky: SkyStore;
  session: Session | null;
  version: string;
  /** The short report's text (ui/perf-report.ts). */
  summary: () => string;
}

export interface DiagnosticFile {
  name: string;
  blob: Blob;
}

interface HeapInfo {
  usedJSHeapSize: number;
  totalJSHeapSize: number;
}

export class Diagnostics {
  readonly log = new FlightLog();
  /** Called with the finished file. */
  onFile: (file: DiagnosticFile) => void = () => {};
  /** Called when a recording starts, ends or its file is ready. */
  onChange: () => void = () => {};
  state: 'idle' | 'recording' | 'building' = 'idle';
  private readonly events = new Recent<DiagEvent>(400);
  private readonly samples = new Recent<number[]>(600);
  private gpuPasses: object[] = [];
  private sampledAt = -Infinity;
  private played = 0; // game seconds at the frame before
  private leftMs = 0;
  private startedAt = 0;
  private gpuOn = false;
  private speedBefore: object | null = null;

  constructor(private readonly src: DiagnosticSources) {
    const note = (e: DiagEvent) => this.events.add(e);
    watchBrowser(src.canvas, note);
    document.addEventListener('visibilitychange', () => document.hidden && this.log.flag(FLAG.hidden));
    src.quality.subscribe(() => this.note('settings', { ...src.quality.settings }));
    if (src.session) src.session.onPacked = (ms, bytes) => this.note('autosave', { ms: Math.round(ms * 10) / 10, mb: megabytes(bytes) });
    this.played = src.game.play_seconds();
  }

  get secondsLeft(): number {
    return Math.ceil(this.leftMs / 1000);
  }

  /** Something that happened now, with its details. */
  note(kind: string, detail: object = {}): void {
    this.events.add({ at: Math.round(performance.now() * 10) / 10, kind, ...detail });
  }

  /** The frame loop's first call. `menu`: the menu covers the game; `panel`: a screen is open. */
  begin(menu: boolean, panel: boolean): void {
    const recording = this.state === 'recording';
    const flags = (menu ? FLAG.menu : 0) | (panel ? FLAG.panel : 0) | (recording ? FLAG.recording : 0) | (this.gpuOn ? FLAG.gpuTimed : 0);
    const lasted = this.log.begin(flags);
    if (recording && !menu) this.countDown(Math.min(lasted, MAX_COUNTED_MS));
  }

  /** The frame loop's last call. */
  end(): void {
    const played = this.src.game.play_seconds(), now = performance.now();
    this.log.end(Math.round((played - this.played) * 60));
    this.played = played;
    if (now - this.sampledAt < SAMPLE_MS) return;
    this.sampledAt = now;
    this.samples.add(this.sample(now));
  }

  /** Starts a recording. Blocks for about 0.07 s (the speed test), so call it from the menu. */
  start(): void {
    if (this.state !== 'idle') return;
    this.speedBefore = speedTest();
    this.gpuPasses = [];
    this.leftMs = RECORD_MS;
    this.startedAt = performance.now();
    this.setState('recording');
  }

  /** Ends the recording, early or not, and builds the file. */
  async finish(): Promise<void> {
    if (this.state !== 'recording') return;
    this.timeGpu(false);
    const endedAt = performance.now();
    this.setState('building');
    try {
      const frames = this.log.columns(), events = [...this.events.list], speedAfter = speedTest();
      this.onFile(await this.file({ startedAt: this.startedAt, endedAt, playedMs: RECORD_MS - this.leftMs }, { frames, events, speedAfter }));
    } finally {
      this.setState('idle');
    }
  }

  private setState(state: Diagnostics['state']): void {
    this.state = state;
    this.onChange();
  }

  private countDown(ms: number): void {
    this.leftMs = Math.max(0, this.leftMs - ms);
    const into = (RECORD_MS - this.leftMs) % GPU_EVERY_MS;
    this.timeGpu(into >= GPU_EVERY_MS - GPU_ON_MS);
    if (this.leftMs === 0) void this.finish();
  }

  /** Turns the pass timer on, or off after noting what it measured. */
  private timeGpu(on: boolean): void {
    const { gpu } = this.src.renderer;
    if (on === this.gpuOn || !gpu.available) return;
    if (!on) this.gpuPasses.push({ at: Math.round(performance.now()), mean: gpu.report(), median: gpu.report('median') });
    this.gpuOn = on;
    gpu.enable(on);
  }

  /** In the order of `SAMPLE_FIELDS`. */
  private sample(now: number): number[] {
    const { game, renderer, canvas, memory } = this.src, s = renderer.stats;
    const heap = (performance as Performance & { memory?: HeapInfo }).memory; // Chrome only; -1 elsewhere
    return [
      Math.round(now), heap ? megabytes(heap.usedJSHeapSize) : -1, heap ? megabytes(heap.totalJSHeapSize) : -1, megabytes(memory.buffer.byteLength),
      s.drawCalls, s.visible, s.meshes, s.quads, game.chunks_loaded(), game.chunks_pending(),
      game.chunks_dirty(), game.instance_count(), game.item_entities(), Math.round(game.eye_x()), Math.round(game.eye_y()), Math.round(game.eye_z()),
      canvas.width, canvas.height,
    ];
  }

  private async file(recording: object, log: { frames: object; events: DiagEvent[]; speedAfter: object }): Promise<DiagnosticFile> {
    const { game, renderer, quality, sky, version, summary } = this.src;
    const made = new Date().toISOString();
    const content = {
      app: 'TekBloom diagnostics',
      format: FORMAT,
      version,
      made,
      summary: summary().split('\n'),
      machine: await machineFacts(),
      graphics: await graphicsFacts(renderer.gl),
      graphicsTimer: renderer.gpu.available,
      settings: { quality: quality.settings, sky: sky.settings },
      world: {
        hoursPlayed: Math.round(game.play_seconds() / 360) / 10,
        generator: game.worldgen_version(),
        creative: game.is_creative(),
        belts: game.belts(),
        miners: game.miners(),
        boxes: game.boxes(),
      },
      speed: { before: this.speedBefore, after: log.speedAfter },
      recording,
      gpuPasses: this.gpuPasses,
      events: log.events,
      sampleFields: SAMPLE_FIELDS,
      samples: this.samples.list,
      frames: log.frames,
    };
    const name = `tekbloom-diagnostics-${made.slice(0, 16).replace(/[T:]/g, '-')}.json`;
    return { name, blob: new Blob([JSON.stringify(content)], { type: 'application/json' }) };
  }
}
