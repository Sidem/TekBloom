// Playing on a phone: what its buttons press and how texts call them, and the phone test's arithmetic and crash detection.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { STAGES } from '../src/diagnostics/flight-log.ts';
import { Input } from '../src/input.ts';
import { judgeStart, RunStats } from '../src/phone/run-stats.ts';
import { sortChips } from '../src/phone/context.ts';
import { Presser, readSpec } from '../src/phone/press.ts';
import { layoutWidth } from '../src/phone/screen.ts';
import { TILES } from '../src/phone/tiles.ts';
import { speakTouch, touchText, WORDS } from '../src/phone/words.ts';
import { PHONE, QualityStore } from '../src/render/quality.ts';
import { BINDINGS } from '../src/ui/control-bindings.ts';

/** Controls of the keyboard and mouse that the thumbs, the HUD or a context button do without a tile, and how. */
const WITHOUT_TILE = {
  Mouse: 'drag',
  '{KeyW} {KeyA} {KeyS} {KeyD}': 'stick',
  '{Space}': 'Jump',
  '{ShiftLeft}': 'the stick all the way',
  '{KeyC} / {ControlLeft}': 'Down',
  'Hold left mouse': 'Mine',
  'Right mouse': 'Use, or a tap',
  'Right mouse on a box or machine': 'Use, or a tap',
  '{Digit1}–{Digit9} / wheel': 'hotbar',
  '{Digit0}': 'the chosen slot again',
  '{KeyJ}': 'the left hand in the hotbar',
  '{KeyG}': 'context button',
  '{KeyZ}': 'context button in ghost mode',
  'Hold {KeyZ}': 'context button in ghost mode',
  'Hold {KeyZ} + wheel': 'context buttons in ghost mode',
  '{ShiftLeft} + {KeyZ}': 'context button in ghost mode',
  '{ControlLeft} + {KeyZ}': 'context button in ghost mode',
  '{KeyO}': 'left out: the sound designer is for a computer',
  // Copying and pasting a blueprint as text needs pointer lock on any device (plan-keys.ts); the library has buttons for it.
  '{ControlLeft} + {KeyC}': 'blueprint library',
  '{ControlLeft} + {KeyV}': 'blueprint library',
};

/** A tile's keys as the Controls page writes them. */
const written = (spec) => spec.split('+').map((k) => `{${k === 'Shift' ? 'ShiftLeft' : /^[A-Z]$/.test(k) ? `Key${k}` : k}}`).join(' + ');

/** Rows 1/30 s apart: 10 ms of engine, 5 of drawing, 1 of interface each. */
function rows(from, count, flags = 0) {
  const used = { engine: 10, draw: 5, interface: 1 };
  const all = (v) => Array(count).fill(v);
  return {
    at: Array.from({ length: count }, (_, i) => from + i * 33.3),
    until: all(33.3),
    stages: Object.fromEntries(STAGES.map((s) => [s, all(used[s] ?? 0)])),
    ticks: all(2),
    flags: all(flags),
  };
}

test('a run counts every played frame once and splits its time', () => {
  const run = new RunStats();
  run.skip(rows(0, 10)); // the loading screen
  run.add(rows(0, 100));
  run.add(rows(33.3 * 50, 50)); // all seen before
  const s = run.summary();
  assert.equal(s.frames, 90);
  assert.equal(s.p50, 33.3);
  assert.equal(Math.round(s.ticksPerSecond), 60);
  assert.deepEqual([s.engine, s.draw, s.other, s.wait].map((v) => Math.round(v * 10) / 10), [10, 5, 1, 17.3]);
  run.add(rows(10_000, 50, 1));
  assert.equal(run.summary().frames, 90, 'menu frames are left out');
});

test('the 95th percentile finds the slow tail', () => {
  const run = new RunStats(), r = rows(0, 100);
  r.until.fill(80, 90);
  run.add(r);
  assert.deepEqual([run.summary().p50, run.summary().p95], [33.3, 80]);
  assert.equal(new RunStats().summary().p50, 0);
});

test('a page that vanished on screen is a crash, one dropped in the background is not', () => {
  const before = { loads: 2, crashes: 0, dropped: 0, last: 'numbers' };
  const after = (state, fresh = false) => judgeStart({ ...before, state }, fresh);
  assert.equal(after('playing').crashes, 1);
  assert.equal(after('playing').last, 'numbers');
  assert.equal(after('loading').crashes, 1);
  assert.deepEqual([after('hidden').crashes, after('hidden').dropped], [0, 1]);
  assert.deepEqual([after('closed').crashes, after('closed').loads], [0, 3]);
  assert.equal(after('closed', true).loads, 1, 'a new test starts over');
  assert.equal(after('loading', true).crashes, 1, 'unless the page is back after a crash');
  assert.equal(judgeStart(null, false).loads, 1);
});

test('a touch screen plays without pointer lock, a mouse still needs it', async (t) => {
  globalThis.window = new EventTarget();
  globalThis.document = new EventTarget(); // like a phone: no exitPointerLock
  t.after(() => { delete globalThis.window; delete globalThis.document; });
  const input = new Input(new EventTarget()), changes = [];
  input.onLockChange = (on) => changes.push(on);
  await input.lock();
  assert.equal(input.locked, false);
  input.touch = { forward: 0.5, strafe: 0, jump: false, sprint: false, crouch: false };
  await input.lock();
  assert.equal(input.locked, true);
  assert.equal(input.movement().forward, 0.5);
  input.addLook(3, 4);
  assert.deepEqual(input.takeLook(), [3, 4]);
  input.unlock();
  assert.deepEqual(changes, [true, false]);
});

test('every control of the game can be reached by touch', () => {
  const tiles = TILES.flatMap((g) => g.tiles), reached = new Set(tiles.map((t) => written(t.spec)));
  const plain = (label) => label.replace(/^Hold /, '').replace('{Slash} or {Backquote}', '{Slash}').replace(/^Middle mouse \/ /, '');
  const missing = BINDINGS.filter((b) => !WITHOUT_TILE[b.label] && !reached.has(plain(b.label))).map((b) => b.label);
  assert.deepEqual(missing, []);
  assert.deepEqual(Object.keys(WITHOUT_TILE).filter((label) => !BINDINGS.some((b) => b.label === label)), [], 'no longer a control');
  assert.equal(new Set(tiles.map((t) => t.word)).size, tiles.length, 'two tiles with one word');
});

test("a chip's keys become what a keyboard and mouse would send", () => {
  const press = (spec) => {
    const { body, code, shift, ctrl, wheel } = readSpec(spec);
    return [body.join(), code, shift, ctrl, wheel];
  };
  assert.deepEqual(press('R'), ['', 'KeyR', false, false, 0]);
  assert.deepEqual(press('Shift+R'), ['', 'KeyR', true, false, 0]);
  assert.deepEqual(press('Hold Ctrl'), ['crouch', null, false, true, 0]);
  assert.deepEqual(press('Ctrl+RMB/R'), ['use,crouch', null, false, true, 0]);
  assert.deepEqual(press('Shift+RMB'), ['use,sprint', null, true, false, 0]);
  assert.deepEqual(press('Space'), ['jump', null, false, false, 0]);
  assert.deepEqual(press('Z+Wheel'), ['', 'KeyZ', false, false, 0]);
  assert.deepEqual(press('Wheel up'), ['', null, false, false, -1]);
  assert.deepEqual(press('7'), ['', 'Digit7', false, false, 0]);
});

test('a quick tap lasts until the game has seen it, and two fingers on one button count as one', () => {
  const input = {}, p = new Presser(input);
  p.update();
  p.tap('RMB');
  assert.equal(input.using, true);
  p.update();
  assert.equal(input.using, true, 'one frame is not enough');
  p.update();
  assert.equal(input.using, false);
  const first = p.press('Ctrl'), second = p.press('Ctrl');
  for (let i = 0; i < 3; i++) p.update();
  first();
  first();
  assert.equal(input.touch.crouch, true);
  second();
  assert.equal(input.touch.crouch, false);
  p.tap('LMB');
  p.settle();
  assert.equal(input.mining, false);
});

test("the HUD's chips name the big buttons and add the rest once", () => {
  const sorted = sortChips([
    { spec: 'RMB', label: 'Open' },
    { spec: 'LMB', label: 'Chop' },
    { spec: 'R', label: 'Turn' },
    { spec: 'R', label: 'Turn' },
    { spec: 'Wheel', label: 'Size' },
  ]);
  assert.deepEqual([sorted.use, sorted.mine], ['Open', 'Chop']);
  assert.deepEqual(sorted.buttons.map((b) => b.spec), ['R', 'Wheel up', 'Wheel down']);
});

test('the page is wider than a phone, as far as it stays readable, and never narrower than the screen', () => {
  assert.equal(layoutWidth(892), 1144); // 412x892
  assert.equal(layoutWidth(640), 821);
  assert.equal(layoutWidth(1280), 1280);
});

test('a phone starts from its own settings and keeps what the player picks, except in the phone test', (t) => {
  const stored = {};
  globalThis.localStorage = { getItem: (k) => stored[k] ?? null, setItem: (k, v) => { stored[k] = v; } };
  t.after(() => { delete globalThis.localStorage; });
  const s = new QualityStore(null, PHONE, false);
  assert.deepEqual(s.settings, PHONE);
  s.set('scale', 100);
  assert.deepEqual(stored, {});
  assert.equal(new QualityStore(6, PHONE).settings.radius, 6);
  const played = new QualityStore(null, PHONE);
  assert.deepEqual(played.settings, PHONE);
  played.choose('radius', 8);
  assert.deepEqual(new QualityStore(null, PHONE).settings, { ...PHONE, radius: 8 });
  played.reset();
  assert.deepEqual(played.settings, PHONE);
});

test('a sentence that names a click names the button instead', () => {
  const says = {
    'Right-click to open it.': 'Press Use to open it.',
    'Hold kits and right-click a machine to upgrade it': 'Hold kits and press Use on a machine to upgrade it',
    'Hold right-click and drag to lay a line': 'Hold Use and drag to lay a line',
    'Aim at the pole and right-click': 'Aim at the pole and press Use',
    'Left-click to pin the ground': 'Press Mine to pin the ground',
    '[Right-click] the outline': '[Right-click] the outline', // a cap: WORDS
    '*Run:* hold [Shift] while you walk with [W] [A] [S] [D].': '*Run:* push your left thumb all the way.',
    'Then close the box with [E].': 'Then close the box with [✕].',
  };
  for (const [text, want] of Object.entries(says)) assert.equal(touchText(text), want);
  assert.equal(WORDS['Right-click'], 'Use');
  class Engine {
    constructor(name) { this.name = name; }
    tip() { return `Right-click the ${this.name}`; }
    count() { return 3; }
  }
  speakTouch(Engine.prototype);
  const engine = new Engine('bed');
  assert.deepEqual([engine.tip(), engine.count()], ['Press Use on the bed', 3]);
});

test('every key and mouse button in the texts of the engine has a word on a phone', () => {
  const missing = [], strings = /"(?:[^"\\\n]|\\.)*"/g;
  const key = /\[((?:Shift\+|Ctrl\+)?[A-Z]|Shift|Ctrl|Esc|Enter|Space|scroll|(?:left|right|middle)[- ](?:click|mouse))\]/gi;
  let seen = 0;
  const look = (dir) => {
    for (const f of readdirSync(dir, { withFileTypes: true })) {
      if (f.isDirectory()) look(`${dir}/${f.name}`);
      if (!f.name.endsWith('.rs') || f.name.startsWith('tests') || dir.endsWith('tests')) continue;
      // Without comments, and with a string's lines joined as Rust does.
      const text = readFileSync(`${dir}/${f.name}`, 'utf8').replaceAll('\r', '').replace(/^\s*\/\/.*$/gm, '').replace(/\\\n\s*/g, '');
      for (const [said] of text.matchAll(strings)) {
        for (const [, k] of touchText(said.replaceAll('[{}]', '[1]')).matchAll(key)) {
          seen++;
          if (!WORDS[k]) missing.push(`${f.name}: [${k}] in ${said}`);
        }
      }
    }
  };
  look(fileURLToPath(new URL('../../crates/engine/src', import.meta.url)));
  assert.ok(seen > 150, String(seen));
  assert.deepEqual(missing, []);
});
