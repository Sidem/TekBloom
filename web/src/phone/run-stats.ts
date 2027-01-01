// The whole phone test run in numbers: how long frames took (median, 95th percentile) and where the time went (engine,
// drawing, other script, waiting for the graphics chip or the screen), fed with rows of the flight log (diagnostics/flight-log.ts).
// Unlike frame-stats.ts it forgets nothing, so a phone that slows down when it gets hot shows. Also `judgeStart`, which tells
// from the mark the page before left whether that page crashed. Pure: web/test/phone.test.mjs.

import type { FrameColumns } from '../diagnostics/flight-log.ts';

/** Frames are counted per tenth of a millisecond, the flight log's own rounding, up to this long. */
const MAX_MS = 1000;
/** Flight log stages that are drawing: handing meshes and the scene to the graphics chip. */
const DRAWING = ['upload', 'scenery', 'draw'] as const;

export interface RunSummary {
  frames: number;
  seconds: number;
  p50: number;
  p95: number;
  /** Mean ms per frame. `wait` is what no script used. */
  engine: number;
  draw: number;
  other: number;
  wait: number;
  /** Engine steps per second: 60 is full speed. */
  ticksPerSecond: number;
}

export class RunStats {
  private readonly bins = new Uint32Array(MAX_MS * 10 + 1);
  private frames = 0;
  private ms = 0;
  private engine = 0;
  private draw = 0;
  private script = 0;
  private ticks = 0;
  private countedTo = -Infinity;

  /** Counts the rows newer than the last call's that were plain play (no flags: no menu, panel or hidden page). */
  add(rows: FrameColumns): void {
    rows.at.forEach((at, i) => {
      if (at <= this.countedTo) return;
      this.countedTo = at;
      if (rows.flags[i] !== 0) return;
      this.frames++;
      this.ms += rows.until[i];
      this.bins[Math.min(this.bins.length - 1, Math.round(rows.until[i] * 10))]++;
      this.ticks += rows.ticks[i];
      this.engine += rows.stages.engine[i];
      for (const s of DRAWING) this.draw += rows.stages[s][i];
      for (const s of Object.values(rows.stages)) this.script += s[i];
    });
  }

  /** Leaves out everything up to now, such as the loading screen. */
  skip(rows: FrameColumns): void {
    this.countedTo = rows.at[rows.at.length - 1] ?? this.countedTo;
  }

  summary(): RunSummary {
    const mean = (sum: number) => (this.frames ? sum / this.frames : 0);
    return {
      frames: this.frames,
      seconds: this.ms / 1000,
      p50: this.quantile(0.5),
      p95: this.quantile(0.95),
      engine: mean(this.engine),
      draw: mean(this.draw),
      other: mean(this.script - this.engine - this.draw),
      wait: mean(this.ms - this.script),
      ticksPerSecond: this.ms ? (this.ticks * 1000) / this.ms : 0,
    };
  }

  private quantile(q: number): number {
    const nth = Math.ceil(q * this.frames);
    let seen = 0;
    for (let i = 0; i < this.bins.length; i++) {
      seen += this.bins[i];
      if (seen >= nth) return i / 10;
    }
    return 0;
  }
}

/** What a page leaves behind for the next one: it rewrites this while it runs and says so when it closes properly. */
export interface Mark {
  state: 'loading' | 'playing' | 'hidden' | 'closed';
  /** Page loads, crashes (the page vanished while on screen) and times the phone dropped it in the background. */
  loads: number;
  crashes: number;
  dropped: number;
  /** The last numbers before it ended. */
  last: string;
}

/** The mark of a page that starts now, after one that left `before`. `fresh`: a new test, so the counts start over unless the
 *  page before crashed (then this is the browser loading the same address again). */
export function judgeStart(before: Mark | null, fresh: boolean): Mark {
  const crashed = before?.state === 'loading' || before?.state === 'playing';
  if (!before || (fresh && !crashed)) return { state: 'loading', loads: 1, crashes: 0, dropped: 0, last: '' };
  return {
    state: 'loading',
    loads: before.loads + 1,
    crashes: before.crashes + Number(crashed),
    dropped: before.dropped + Number(before.state === 'hidden'),
    last: crashed ? before.last : '',
  };
}
