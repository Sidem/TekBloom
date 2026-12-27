// Streaming work (generating and meshing chunks) within the frame's budget: it gets what a 60 fps frame has left after
// `game.update`, at most WORK_BUDGET_MS and at least WORK_MIN_MS. A step is not started when the slowest recent one would
// overrun it. Only the first load, before the world is ready once, may take LOADING_WORK_BUDGET_MS a frame.
// main.ts calls `run` once per frame; scripts/bench-flight.mjs and the engine's spike tests
// (tests/fire_spikes.rs, tree_spikes.rs) mirror the budget headlessly.

import type { Game } from './wasm/engine.js';

const WORK_BUDGET_MS = 6;
const WORK_MIN_MS = 2.5;
const FRAME_ENGINE_MS = 13; // update + streaming work together
const LOADING_WORK_BUDGET_MS = 28;

export class StreamWork {
  /** What a frame spends here, smoothed. */
  ms = 0;
  private stepMs = 0; // the slowest recent step, slowly forgotten
  private loaded = false; // the world has been ready once: from then on it never takes a loading-screen budget

  run(game: Game, updateMs: number): void {
    this.loaded ||= game.ready();
    // Skip background meshing/relighting on frames where `game.update` already filled the CPU budget.
    if (this.loaded && updateMs >= FRAME_ENGINE_MS && game.chunks_pending() === 0) {
      this.ms *= 0.9;
      return;
    }
    const budget = this.loaded ? Math.min(WORK_BUDGET_MS, Math.max(WORK_MIN_MS, FRAME_ENGINE_MS - updateMs)) : LOADING_WORK_BUDGET_MS;
    const start = performance.now();
    game.begin_work();
    for (let more = true, from = start; more; ) {
      more = game.work_step();
      const now = performance.now();
      this.stepMs = Math.max(this.stepMs * 0.995, now - from);
      from = now;
      if (now - start + (this.loaded ? this.stepMs * 0.5 : 0) >= budget) break;
    }
    this.ms = this.ms * 0.9 + (performance.now() - start) * 0.1;
  }
}
