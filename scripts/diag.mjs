// Reads a diagnostic file a player sent (Settings > Picture > "Record 60 seconds of play", web/src/diagnostics/):
//   node scripts/diag.mjs <tekbloom-diagnostics-….json>
// Prints the computer, how frames ran, what a typical frame spends its time on, what the slow ones had in common, memory and
// events, and at the end the likely causes in words. The file is a stranger's: it is only parsed and printed. `analyze` is
// pure and tested (web/test/diagnostics.test.mjs). To judge something more: a check in `verdicts`.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { FLAG, STAGES } from '../web/src/diagnostics/flight-log.ts';

const FORMAT = 1;
/** The development machine's speed test, to compare with (2026-12-26; Chrome and Firefox agree). Measure again if `speedTest` changes. */
const REFERENCE = { mathMs: 16, copyMs: 4.4 };
const WHAT = {
  controls: 'input and camera', engine: 'the simulation (game.update)', events: 'panels and sounds', stream: 'generating and meshing chunks',
  upload: 'sending meshes to the graphics card', scenery: 'weather, grass, animals, far terrain', draw: 'issuing draw calls (long too when the card is behind)',
  interface: 'HUD and panels', maps: 'minimap and world map', wait: 'outside the game\'s frame: graphics card, screen, browser, other programs',
  'leaving the menu': 'the first second after it closes: the first start after loading always pauses once, about half a second',
};
const SMOOTH_MS = 18; // a 60 Hz frame with some room
const SLOW_MS = 25;
const MANY_PIXELS = 5e6;
const LEAVING_MS = 1000;

const sorted = (list) => Float64Array.from(list).sort();
const quantile = (list, q) => {
  const s = sorted(list);
  return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : 0;
};
const median = (list) => quantile(list, 0.5);
const sum = (list) => list.reduce((a, b) => a + b, 0);
const mean = (list) => (list.length ? sum(list) / list.length : 0);
const f1 = (v) => v.toFixed(1);

/** One object per frame of play (the menu and times in the background left out). `wait` is what no stage accounts for. */
function playedFrames({ at, until, stages, ticks, flags }) {
  const frames = [];
  let menuEnd = -Infinity;
  for (let i = 0; i < at.length; i++) {
    if (flags[i] & FLAG.menu) menuEnd = at[i] + until[i];
    if (flags[i] & (FLAG.menu | FLAG.hidden)) continue;
    const parts = Object.fromEntries(STAGES.map((s) => [s, stages[s][i]]));
    const script = sum(Object.values(parts));
    frames.push({ at: at[i], ms: until[i], script, ticks: ticks[i], flags: flags[i], leaving: at[i] - menuEnd < LEAVING_MS, parts: { ...parts, wait: Math.max(0, until[i] - script) } });
  }
  return frames;
}

/** What made a frame slow: an event that ran in it and explains a good part, else the part furthest over its usual time. */
function causeOf(frame, usual, events) {
  if (frame.leaving) return 'leaving the menu';
  const over = frame.ms - usual.ms;
  const during = events.filter((e) => e.at + (e.ms ?? 0) > frame.at && e.at < frame.at + frame.ms);
  const save = during.find((e) => e.kind === 'autosave' && e.ms > over * 0.4);
  if (save) return 'autosave';
  const [part] = Object.entries(frame.parts).map(([p, ms]) => [p, ms - usual[p]]).sort((a, b) => b[1] - a[1])[0];
  if (part !== 'wait') return part;
  const long = during.find((e) => e.kind === 'long frame');
  if (long?.layout > over * 0.4) return 'page layout';
  // A script of the page that isn't the frame loop: a timer, a listener, a download being unpacked.
  const script = long?.scripts.find((s) => s.ms > over * 0.4 && s.by !== 'FrameRequestCallback');
  if (script) return `script ${script.fn || script.by} in ${script.file}`;
  return 'wait';
}

export function analyze(file) {
  if (file?.app !== 'TekBloom diagnostics') throw new Error('not a TekBloom diagnostic file');
  if (file.format !== FORMAT) throw new Error(`file format ${file.format}, this script reads ${FORMAT}: use the script of version ${file.version}`);
  const all = playedFrames(file.frames), events = file.events;
  const recorded = all.filter((f) => f.flags & FLAG.recording);
  const clean = all.filter((f) => !(f.flags & FLAG.gpuTimed)); // the pass timer costs a little, so it stays out of the figures
  const timed = all.filter((f) => f.flags & FLAG.gpuTimed);
  const times = clean.map((f) => f.ms);
  const parts = [...STAGES, 'wait'];
  const usual = { ms: median(times), script: median(clean.map((f) => f.script)) };
  for (const p of parts) usual[p] = median(clean.map((f) => f.parts[p]));
  const slowOver = Math.max(SLOW_MS, usual.ms * 1.8);
  const slow = clean.filter((f) => f.ms > slowOver).map((f) => ({ ...f, over: f.ms - usual.ms, cause: causeOf(f, usual, events) }));
  const causes = {};
  for (const s of slow) {
    const c = (causes[s.cause] ??= { frames: 0, over: 0, worst: 0 });
    c.frames++;
    c.over += s.over;
    c.worst = Math.max(c.worst, s.ms);
  }
  const passes = {};
  for (const window of file.gpuPasses) for (const [pass, ms] of Object.entries(window.mean)) (passes[pass] ??= []).push(ms);
  const gpu = Object.fromEntries(Object.entries(passes).map(([pass, ms]) => [pass, mean(ms)]));
  const out = { file, all, recorded, clean, timed, times, parts, usual, slowOver, slow, causes, gpu, events };
  return { ...out, verdicts: verdicts(out) };
}

function verdicts({ file, clean, usual, slow, causes, gpu, events }) {
  const { graphics, machine, speed } = file, said = [];
  if (clean.length === 0) return ['No frames of play in the file: the player never left the menu.'];
  if (graphics.kind === 'software') said.push(`The browser draws without the graphics card (${graphics.name}). Fix this first: nothing else matters until it is on.`);
  const { fast, frugal } = graphics.cards ?? {};
  if (fast && frugal && fast !== frugal && !graphics.name.toLowerCase().includes(fast.split(' ')[0].toLowerCase())) {
    said.push(`The computer has two graphics cards and the game runs on the slower one: ${graphics.name}, not ${fast}.`);
  }
  const last = file.samples.at(-1), field = (name) => last?.[file.sampleFields.indexOf(name)] ?? 0;
  const pixels = field('drawnWidth') * field('drawnHeight');
  if (usual.ms > SMOOTH_MS) {
    const share = (ms) => ms / usual.ms;
    const top = STAGES.map((s) => [s, usual[s]]).sort((a, b) => b[1] - a[1])[0];
    if (gpu.frame && share(gpu.frame) > 0.7) {
      const heavy = Object.entries(gpu).filter(([p]) => p !== 'frame').sort((a, b) => b[1] - a[1]).slice(0, 3);
      said.push(`Slow all the time because of the graphics card: ${f1(gpu.frame)} ms of a ${f1(usual.ms)} ms frame, mostly ${heavy.map(([p, ms]) => `${p} ${f1(ms)}`).join(', ')}.`);
    } else if (share(usual.script) > 0.7) {
      said.push(`Slow all the time because of the processor: the game's script takes ${f1(usual.script)} ms of a ${f1(usual.ms)} ms frame, most of it ${top[0]} (${WHAT[top[0]]}), ${f1(top[1])} ms.`);
    } else if (gpu.frame) {
      said.push(`Neither the script (${f1(usual.script)} ms) nor the graphics card (${f1(gpu.frame)} ms) fills the ${f1(usual.ms)} ms frame: something holds the frame rate down, e.g. the browser's energy saver, a frame limit in the driver, the screen's own rate, or another program using the graphics card.`);
    } else {
      said.push(`Slow all the time but not because of the script (${f1(usual.script)} of ${f1(usual.ms)} ms). This browser doesn't time the graphics card, so it is that or a frame limit: compare with a lower Sharpness.`);
    }
    if (pixels > MANY_PIXELS) said.push(`It draws ${f1(pixels / 1e6)} million pixels a frame (${field('drawnWidth')}x${field('drawnHeight')}): a lower Sharpness helps a lot.`);
  } else {
    said.push(`The typical frame is fine (${f1(usual.ms)} ms).`);
  }
  const steps = mean(clean.map((f) => f.ticks));
  if (steps > 1.5) said.push(`Each frame catches up on ${f1(steps)} engine steps of ${f1(mean(clean.map((f) => f.parts.engine)) / steps)} ms: the slower the frames, the more the engine has to do in each.`);
  const seconds = sum(clean.map((f) => f.ms)) / 1000;
  const ranked = Object.entries(causes).sort((a, b) => b[1].over - a[1].over);
  if (slow.length === 0) said.push('No frame drops in this file.');
  for (const [cause, c] of ranked.slice(0, 3)) {
    said.push(`Frame drops from ${cause}${WHAT[cause] ? ` (${WHAT[cause]})` : ''}: ${c.frames} in ${f1(seconds)} s of play, worst ${c.worst.toFixed(0)} ms.`);
  }
  if (speed.before && speed.after && speed.after.mathMs > speed.before.mathMs * 1.25 + 1) {
    said.push(`The processor was ${Math.round((speed.after.mathMs / speed.before.mathMs - 1) * 100)}% slower after the recording: it throttles (heat, power saving) or other programs were busy.`);
  }
  if (REFERENCE.mathMs && speed.before?.mathMs > REFERENCE.mathMs * 2) said.push(`The processor is ${f1(speed.before.mathMs / REFERENCE.mathMs)} times slower than the development machine.`);
  if (REFERENCE.copyMs && speed.before?.copyMs > REFERENCE.copyMs * 2.5) said.push(`Memory copies are ${f1(speed.before.copyMs / REFERENCE.copyMs)} times slower than on the development machine.`);
  if (machine.battery && typeof machine.battery.percent === 'number' && !machine.battery.charging) said.push(`On battery (${machine.battery.percent}%): laptops and browsers slow down then. Ask for a recording while plugged in.`);
  const loads = events.filter((e) => e.kind === 'processor load' && ['serious', 'critical'].includes(e.state));
  if (loads.length) said.push(`The whole computer's processor was under ${loads.at(-1).state} load at times: ask what else was running.`);
  if (events.some((e) => e.kind === 'graphics lost')) said.push('The browser lost the graphics card during play: a driver crash or too little graphics memory.');
  const heap = file.sampleFields.indexOf('scriptHeapMb'), heaps = file.samples.map((s) => s[heap]).filter((v) => v > 0);
  const third = Math.floor(heaps.length / 3);
  if (third >= 20 && mean(heaps.slice(-third)) > mean(heaps.slice(0, third)) * 1.5 + 50) said.push(`Script memory kept growing (${heaps[0].toFixed(0)} to ${heaps.at(-1).toFixed(0)} MB): look for a leak.`);
  const errors = events.filter((e) => e.kind === 'error');
  if (errors.length) said.push(`${errors.length} errors, the latest: ${errors.at(-1).text}`);
  return said;
}

function print(a) {
  const { file, usual, clean, timed, slow } = a, { machine: m, graphics: g } = file;
  const say = (title, lines) => console.log(`\n${title}\n${lines.map((l) => `  ${l}`).join('\n')}`);
  console.log(`TekBloom ${file.version}, recorded ${file.made}`);
  say('Computer', [
    `${g.name || 'graphics card not named'} (${g.kind}); cards: ${g.cards.fast || 'not said'} / ${g.cards.frugal || 'not said'}`,
    ...(g.name.includes(', or similar') ? ['  Firefox gives a stand-in for the card, only its maker and rough class are true: ask the player which card it is'] : []),
    `${m.cores} cores, ${m.memoryGb ? `at least ${m.memoryGb} GB` : 'memory not said'}, ${m.battery ? `battery ${m.battery.percent}%${m.battery.charging ? ', plugged in' : ''}` : 'no battery information'}`,
    m.browser, `system ${m.system ? JSON.stringify(m.system) : 'not said'}`,
    `screen ${m.screen.join('x')} at ${m.pixelRatio}${m.severalScreens ? ', more than one screen' : ''}; ${m.site}${m.embedded ? ' (embedded)' : ''}; page open ${m.pageOpenMinutes} min`,
    `speed test: arithmetic ${file.speed.before?.mathMs} ms before, ${file.speed.after?.mathMs} after; copying ${file.speed.before?.copyMs}, ${file.speed.after?.copyMs}${REFERENCE.mathMs ? ` (development machine ${REFERENCE.mathMs} and ${REFERENCE.copyMs})` : ''}`,
  ]);
  say('Report', file.summary);
  say('World', [JSON.stringify(file.world)]);
  const line = (name, frames) => {
    const ms = frames.map((f) => f.ms);
    return `${name}: ${ms.length} frames, ${f1(sum(ms) / 1000)} s; median ${f1(median(ms))} ms, p95 ${f1(quantile(ms, 0.95))}, p99 ${f1(quantile(ms, 0.99))}, worst ${f1(quantile(ms, 1))}; over 25/50/100 ms: ${[25, 50, 100].map((t) => ms.filter((v) => v > t).length).join(' / ')}`;
  };
  say('Frames of play', [line('before the recording', a.all.filter((f) => !(f.flags & FLAG.recording))), line('recording', a.recorded), line('  of it with the pass timer on', timed)]);
  const coarse = clean.length > 0 && clean.every((f) => Number.isInteger(f.ms)); // Firefox's clock
  say(`A frame, in ms (median, mean, p95, worst)${coarse ? '; this browser rounds times to 1 ms, so go by the mean' : ''}`, a.parts.map((p) => {
    const ms = clean.map((f) => f.parts[p]);
    return `${p.padEnd(10)} ${[usual[p], mean(ms), quantile(ms, 0.95), quantile(ms, 1)].map((v) => f1(v).padStart(7)).join('')}  ${WHAT[p]}`;
  }));
  const passes = Object.entries(a.gpu).sort((x, y) => y[1] - x[1]);
  say('Graphics card, mean ms a frame', [passes.length ? passes.map(([p, ms]) => `${p} ${f1(ms)}`).join(', ') : file.graphicsTimer ? 'recording too short to time it' : 'this browser does not time it']);
  say(`Slow frames (over ${f1(a.slowOver)} ms): ${slow.length}`, [...slow].sort((x, y) => y.ms - x.ms).slice(0, 12).map((s) =>
    `at ${(s.at / 1000).toFixed(1)} s: ${f1(s.ms)} ms, ${s.cause} (${a.parts.filter((p) => s.parts[p] >= 2).map((p) => `${p} ${f1(s.parts[p])}`).join(', ')}; ${s.ticks} ticks)`));
  const column = (name) => file.samples.map((s) => s[file.sampleFields.indexOf(name)]);
  say('Second by second (first, lowest, highest, last)', file.sampleFields.slice(1).filter((n) => !n.startsWith('eye') && column(n).some((v) => v >= 0)).map((n) => {
    const v = column(n);
    return `${n.padEnd(18)} ${[v[0], Math.min(...v), Math.max(...v), v.at(-1)].join(' / ')}`;
  }));
  const kinds = {};
  for (const e of a.events) (kinds[e.kind] ??= []).push(e);
  say('Events', Object.entries(kinds).map(([kind, list]) => {
    const { at, kind: _, ...detail } = [...list].sort((x, y) => (x.ms ?? 0) - (y.ms ?? 0)).at(-1);
    return `${kind} x${list.length}, ${list[0].ms === undefined ? 'last' : 'longest'} at ${(at / 1000).toFixed(1)} s: ${JSON.stringify(detail)}`;
  }));
  say('Likely causes', a.verdicts.map((v) => `- ${v}`));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.argv[2]) throw new Error('usage: node scripts/diag.mjs <tekbloom-diagnostics.json>');
  print(analyze(JSON.parse(readFileSync(process.argv[2], 'utf8'))));
}
