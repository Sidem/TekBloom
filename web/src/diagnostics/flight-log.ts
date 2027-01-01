// The flight recorder: where every frame of the last minutes went, always on so a hitch is on record before anyone asks.
// The frame loop (main.ts) calls `begin`, then `lap(STAGE.x)` after each stage (it takes the time since the lap before),
// then `end`. A row holds one frame's stages and `until`: the time from its start to the next frame's, so what is left of
// `until` after the stages was spent waiting for the graphics card, the screen or the browser. Fixed arrays, no
// allocation while playing; pure (web/test/diagnostics.test.mjs). To time a new stage: a name in `STAGES` and a `lap`.

/** In the order the frame runs them. `scripts/diag.mjs` explains each. */
export const STAGES = ['controls', 'engine', 'events', 'stream', 'upload', 'scenery', 'draw', 'interface', 'maps'] as const;
export type Stage = (typeof STAGES)[number];
export const STAGE = Object.fromEntries(STAGES.map((s, i) => [s, i])) as Record<Stage, number>;

/** Bits of a row's `flags`. */
export const FLAG = { menu: 1, panel: 2, gpuTimed: 4, recording: 8, hidden: 16 } as const;

/** Five minutes at 60 fps. */
const ROWS = 18_000;

export interface FrameColumns {
  at: number[];
  until: number[];
  stages: Record<Stage, number[]>;
  ticks: number[];
  flags: number[];
}

const tenth = (v: number) => Math.round(v * 10) / 10;

export class FlightLog {
  private readonly at: Float64Array;
  private readonly until: Float32Array;
  private readonly laps: Float32Array;
  private readonly ticks: Uint8Array;
  private readonly flags: Uint8Array;
  private readonly rows: number;
  private readonly clock: () => number;
  private row = -1;
  private count = 0;
  private lapFrom = 0;
  private open = false;

  constructor(rows = ROWS, clock = () => performance.now()) {
    this.rows = rows;
    this.clock = clock;
    this.at = new Float64Array(rows);
    this.until = new Float32Array(rows);
    this.laps = new Float32Array(rows * STAGES.length);
    this.ticks = new Uint8Array(rows);
    this.flags = new Uint8Array(rows);
  }

  /** Starts a frame's row and closes the one before. Returns how long that one lasted (0 for the first). */
  begin(flags: number): number {
    const now = this.clock();
    const lasted = this.row < 0 ? 0 : now - this.at[this.row];
    if (this.row >= 0) this.until[this.row] = lasted;
    this.row = (this.row + 1) % this.rows;
    this.count = Math.min(this.count + 1, this.rows);
    this.at[this.row] = this.lapFrom = now;
    this.until[this.row] = 0;
    this.laps.fill(0, this.row * STAGES.length, (this.row + 1) * STAGES.length);
    this.ticks[this.row] = 0;
    this.flags[this.row] = flags;
    this.open = true;
    return lasted;
  }

  /** The time since the lap before belongs to `stage`. Outside a frame (a co-op tab ticking on, hidden) it does nothing. */
  lap(stage: number): void {
    if (!this.open) return;
    const now = this.clock();
    this.laps[this.row * STAGES.length + stage] += now - this.lapFrom;
    this.lapFrom = now;
  }

  /** Closes the frame's script; `ticks` is how many 60 Hz engine steps it ran. */
  end(ticks: number): void {
    this.ticks[this.row] = Math.min(255, Math.max(0, ticks));
    this.open = false;
  }

  /** Marks the latest frame, e.g. as followed by a time in the background, when browsers stop drawing. */
  flag(bit: number): void {
    if (this.row >= 0) this.flags[this.row] |= bit;
  }

  /** The finished rows (the newest `most` of them), oldest first, in ms rounded to a tenth. */
  columns(most = Infinity): FrameColumns {
    const out: FrameColumns = { at: [], until: [], stages: {} as Record<Stage, number[]>, ticks: [], flags: [] };
    for (const s of STAGES) out.stages[s] = [];
    for (let i = Math.min(this.count - 1, most); i > 0; i--) {
      const r = (this.row - i + this.rows) % this.rows;
      out.at.push(tenth(this.at[r]));
      out.until.push(tenth(this.until[r]));
      STAGES.forEach((s, k) => out.stages[s].push(tenth(this.laps[r * STAGES.length + k])));
      out.ticks.push(this.ticks[r]);
      out.flags.push(this.flags[r]);
    }
    return out;
  }
}

/** The newest `cap` entries of something logged now and then (events, samples). */
export class Recent<T> {
  readonly list: T[] = [];
  private readonly cap: number;

  constructor(cap: number) {
    this.cap = cap;
  }

  add(item: T): void {
    this.list.push(item);
    if (this.list.length > this.cap) this.list.shift();
  }
}
