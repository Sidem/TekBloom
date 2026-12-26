// Tests for the diagnostic recording: the flight log's bookkeeping (diagnostics/flight-log.ts), addresses kept out of it
// (watch.ts), and scripts/diag.mjs naming the cause of made-up recordings whose cause is known.

import assert from 'node:assert/strict';
import test from 'node:test';
import { analyze } from '../../scripts/diag.mjs';
import { FLAG, FlightLog, Recent, STAGE, STAGES } from '../src/diagnostics/flight-log.ts';
import { withoutAddresses } from '../src/diagnostics/watch.ts';

/** A log on a clock the test moves. */
function logged(rows) {
  let now = 0;
  const log = new FlightLog(rows, () => now);
  return { log, pass: (ms) => (now += ms) };
}

test('a frame is its stages, and its length runs to the next frame', () => {
  const { log, pass } = logged(10);
  assert.equal(log.begin(0), 0);
  pass(2);
  log.lap(STAGE.engine);
  pass(3);
  log.lap(STAGE.draw);
  pass(1);
  log.lap(STAGE.engine);
  log.end(2);
  pass(10);
  assert.equal(log.begin(FLAG.menu), 16);
  const c = log.columns();
  assert.deepEqual([c.at, c.until, c.ticks, c.flags], [[0], [16], [2], [0]], 'the frame still running is left out');
  assert.equal(c.stages.engine[0], 3);
  assert.equal(c.stages.draw[0], 3);
});

test('a lap outside a frame counts for nothing', () => {
  const { log, pass } = logged(10);
  log.begin(0);
  log.end(1);
  pass(500);
  log.lap(STAGE.engine);
  log.begin(0);
  assert.equal(log.columns().stages.engine[0], 0);
});

test('the oldest frames make room, and a reused row starts clean', () => {
  const { log, pass } = logged(4);
  for (let i = 0; i < 9; i++) {
    log.begin(0);
    pass(i);
    if (i < 5) log.lap(STAGE.draw);
    log.end(0);
  }
  const c = log.columns();
  assert.deepEqual(c.until, [5, 6, 7]);
  assert.deepEqual(c.stages.draw, [0, 0, 0]);
  const recent = new Recent(2);
  [1, 2, 3].forEach((v) => recent.add(v));
  assert.deepEqual(recent.list, [2, 3]);
});

test('no address gets into the file, so no co-op code either', () => {
  const text = withoutAddresses('Failed at https://example.org/TekBloom/assets/main.js?join=SECRET#x and blob:https://example.org/1234');
  assert.equal(text, 'Failed at main.js and 1234');
});

/** A recording of `n` frames: `frame(i)` gives stages in ms, and `ms` when it lasted longer than they did. */
function recording(n, frame, more = {}) {
  const frames = { at: [], until: [], stages: Object.fromEntries(STAGES.map((s) => [s, []])), ticks: [], flags: [] };
  let at = 1000;
  for (let i = 0; i < n; i++) {
    const { ms = 16.7, flags = FLAG.recording, ...stages } = frame(i);
    frames.at.push(at);
    frames.until.push(ms);
    frames.ticks.push(1);
    frames.flags.push(flags);
    for (const s of STAGES) frames.stages[s].push(stages[s] ?? 0);
    at += ms;
  }
  return {
    app: 'TekBloom diagnostics', format: 1, version: '0', made: '', summary: [], world: {}, graphicsTimer: true,
    machine: { battery: undefined },
    graphics: { name: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3080)', kind: 'hardware', cards: {} },
    speed: { before: { mathMs: 30, copyMs: 10 }, after: { mathMs: 30, copyMs: 10 } },
    gpuPasses: [], events: [], sampleFields: ['at', 'scriptHeapMb', 'drawnWidth', 'drawnHeight'], samples: [[0, 100, 1920, 1080]], frames, ...more,
  };
}
const said = (file) => analyze(file).verdicts.join('\n');

test('a smooth recording gets a clean bill', () => {
  const text = said(recording(600, () => ({ engine: 2, draw: 3 })));
  assert.match(text, /typical frame is fine/);
  assert.match(text, /No frame drops/);
});

test('slow all the time: the processor, the graphics card and a frame limit are told apart', () => {
  assert.match(said(recording(300, () => ({ ms: 40, engine: 30, draw: 4 }))), /because of the processor.*most of it engine/);
  const card = [{ at: 0, mean: { terrain: 20, shadows: 10, frame: 36 } }];
  assert.match(said(recording(300, () => ({ ms: 40, engine: 2, draw: 4 }), { gpuPasses: card })), /because of the graphics card.*terrain 20\.0, shadows/);
  const idle = [{ at: 0, mean: { terrain: 3, frame: 5 } }];
  assert.match(said(recording(300, () => ({ ms: 33.3, engine: 2, draw: 4 }), { gpuPasses: idle })), /holds the frame rate down/);
  assert.match(said(recording(300, () => ({ ms: 40, engine: 2 }))), /doesn't time the graphics card/);
});

test('frame drops are put down to the stage or event behind them', () => {
  const upload = analyze(recording(600, (i) => (i % 100 === 50 ? { ms: 70, engine: 2, upload: 55 } : { engine: 2, upload: 0.1 })));
  assert.deepEqual(Object.keys(upload.causes), ['upload']);
  assert.equal(upload.causes.upload.frames, 6);
  const save = recording(600, (i) => (i === 300 ? { ms: 120, engine: 2 } : { engine: 2 }));
  save.events.push({ at: save.frames.at[300] + 5, kind: 'autosave', ms: 95 });
  assert.deepEqual(Object.keys(analyze(save).causes), ['autosave']);
  const stall = analyze(recording(600, (i) => (i === 300 ? { ms: 120, engine: 2 } : { engine: 2 })));
  assert.deepEqual(Object.keys(stall.causes), ['wait'], 'nothing of ours was running');
  const timer = recording(600, (i) => (i === 300 ? { ms: 120, engine: 2 } : { engine: 2 }));
  timer.events.push({ at: timer.frames.at[300] + 5, kind: 'long frame', ms: 110, layout: 0, scripts: [{ by: 'TimerHandler:setTimeout', file: 'a.js', fn: 'tidy', ms: 100 }] });
  assert.deepEqual(Object.keys(analyze(timer).causes), ['script tidy in a.js']);
});

test('the menu, the background and the pass timer stay out of the figures', () => {
  const a = analyze(recording(300, (i) => (i < 100 ? { ms: 200, flags: FLAG.menu } : i < 110 ? { ms: 9000, flags: FLAG.hidden } : i < 150 ? { ms: 30, flags: FLAG.gpuTimed | FLAG.recording } : { engine: 2 })));
  assert.equal(a.clean.length, 150);
  assert.equal(a.slow.length, 0);
});

test('the pause as the menu closes is told apart from drops in play', () => {
  const a = analyze(recording(300, (i) => (i < 10 ? { ms: 1500, flags: FLAG.menu } : i === 12 || i === 250 ? { ms: 400 } : { engine: 2 })));
  assert.deepEqual(Object.entries(a.causes).map(([cause, c]) => [cause, c.frames]), [['leaving the menu', 1], ['wait', 1]]);
});

test('software drawing, the slower card, throttling and battery are named', () => {
  const base = recording(60, () => ({}));
  assert.match(said({ ...base, graphics: { name: 'SwiftShader', kind: 'software', cards: {} } }), /without the graphics card/);
  assert.match(said({ ...base, graphics: { name: 'ANGLE (Intel, UHD 620)', kind: 'hardware', cards: { fast: 'nvidia ampere', frugal: 'intel gen-9' } } }), /slower one/);
  assert.match(said({ ...base, speed: { before: { mathMs: 30 }, after: { mathMs: 60 } } }), /100% slower after/);
  assert.doesNotMatch(said({ ...base, speed: { before: { mathMs: 3 }, after: { mathMs: 4 } } }), /slower after/, 'one step of a clock that rounds to 1 ms');
  assert.match(said({ ...base, machine: { battery: { charging: false, percent: 40 } } }), /On battery \(40%\)/);
});

test('another kind of file or a newer format is refused in words', () => {
  assert.throws(() => analyze({}), /not a TekBloom/);
  assert.throws(() => analyze({ app: 'TekBloom diagnostics', format: 99, version: '9' }), /format 99/);
});
