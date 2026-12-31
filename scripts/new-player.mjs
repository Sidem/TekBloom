// A scripted new player: from the title screen through the Basics tutorial into a new world, to its first powered miner, first
// evening, night and morning, with mouse and keys only (docs/specs/beginner.md, section 13). It proves that no step dead-ends
// and says when each came, where the next action was not in sight or out of reach, and what the console complained about. It is
// no person: it reads every tip at once and never explores, so its times are the shortest a newcomer could need.
//   npm run build            (or: npx vite build --outDir <dist>, after npm run build:wasm)
//   node scripts/new-player.mjs [dist] [out dir]
// `FROM=world` skips the tutorial with the title screen's own button, `FROM=<file>.ocworld` goes on from a world an earlier
// run kept (in the tutorial if its name says so); `ROOMS=3` stops after three rooms, `UNTIL=world` once
// the new world opens (that and `FROM=world` side by side take half the time); `SIZE=1280x720` sets the window;
// `KEEP=1` keeps the world at every step, not only at the milestones. Writes report.json, report.md and a picture of every
// step to the out dir (artifacts/new-player). Exit code 1 when it did not reach the morning. Headless Chrome on the GPU, no
// dependencies; about 15 minutes, as the game runs in real time.
// The parts: new-player/browser.mjs (Chrome), player.mjs (eyes, hands, legs), guide.mjs (follows the tips),
// grid.mjs (the quests, with the hands in hands.mjs).

import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { open, wait } from './new-player/browser.mjs';
import { Grid } from './new-player/grid.mjs';
import { Guide } from './new-player/guide.mjs';
import { Player } from './new-player/player.mjs';

const [dist = 'dist', out = 'artifacts/new-player'] = process.argv.slice(2);
if (!existsSync(path.join(dist, 'index.html'))) throw new Error(`no build in ${dist}: npm run build`);
const [width, height] = (process.env.SIZE || '1536x760').split('x').map(Number);
const ROOMS = Number(process.env.ROOMS || 99);
/** A step that shows the same words and changes nothing for this long is a dead end. */
const STUCK_MS = 150_000;
mkdirSync(out, { recursive: true });

const started = Date.now();
const clock = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

/** What happened: steps with their times, milestones, and findings (each kind and text once, with how often). */
const journal = {
  steps: [], milestones: [], findings: [], current: '',
  async step(name, words, s) {
    const at = Date.now() - started, last = this.steps[this.steps.length - 1];
    if (last) last.took = at - last.at;
    const [w, h] = s.view ?? [width, height];
    const inSight = !s.marks?.length || s.prompt.some((p) => p.at[0] >= 0 && p.at[1] >= 0 && p.at[0] + p.at[2] <= w && p.at[1] + p.at[3] <= h);
    const step = { at, name, words, inSight, did: [], shot: `${String(this.steps.length).padStart(3, '0')}.jpg` };
    this.steps.push(step);
    this.current = name;
    console.log(`${clock(at)}  ${name}: ${words}${inSight ? '' : '  [its prompt is off screen]'}`);
    await wait(250);
    writeFileSync(path.join(out, step.shot), await browser.shot());
    if (process.env.KEEP && s.locked) keep(step.shot.slice(0, 3));
  },
  did(what) {
    const step = this.steps[this.steps.length - 1];
    if (!what || !step) return;
    step.did.push(what);
    console.log(`${clock(Date.now() - started)}      ${what}`);
  },
  mark(name, s) {
    if (this.milestones.some((m) => m.name === name)) return;
    this.milestones.push({ name, at: Date.now() - started, played: s?.played, day: s?.day, hour: s?.hour });
    console.log(`${clock(Date.now() - started)}  == ${name}`);
    if (s?.step !== undefined) keep(`${String(this.milestones.length).padStart(2, '0')}-${name.replace(/\W+/g, '-')}`);
  },
  find(kind, text) {
    const old = this.findings.find((f) => f.kind === kind && f.text === text);
    if (old) return void old.times++;
    this.findings.push({ kind, text, times: 1, at: Date.now() - started, during: this.current });
    console.log(`${clock(Date.now() - started)}  !! ${kind}: ${text}`);
    const shot = `finding-${this.findings.length}.jpg`;
    this.findings[this.findings.length - 1].shot = shot;
    void browser.shot().then((jpg) => writeFileSync(path.join(out, shot), jpg)).catch(() => {});
  },
};

/** Writes the world as it stands beside the report: to look at it, or to go on from there with FROM. */
const keep = (name) => void browser.run(`(() => { const b = tekbloom.game.save(); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); })()`)
  .then((b) => writeFileSync(path.join(out, `${name}.ocworld`), Buffer.from(b, 'base64'))).catch(() => {});

/** Brings a world file in through the title screen's Worlds panel and presses its Play. */
async function resume(file) {
  await player.clickText('#title button', /import a world/i);
  await wait(500);
  const input = await browser.send('Runtime.evaluate', { expression: `document.querySelector('#worlds input[type=file]')` });
  await browser.send('DOM.setFileInputFiles', { files: [path.resolve(file)], objectId: input.result.result.objectId });
  await wait(2500);
  return player.clickText('.world button', /^Play$/);
}

const browser = await open(dist, { width, height });
const player = new Player(browser);
const guide = new Guide(player, journal);
const grid = new Grid(player, guide, journal);

/** Plays on with `act` until `done` says so. False at a dead end. */
async function play(act, done, label) {
  let words = '', since = Date.now(), state = '';
  for (;;) {
    const s = await player.see();
    if (await done(s)) return true;
    // The camera shows something: the cards are away and the player watches.
    if (s.glancing) {
      since = Date.now();
      await wait(300);
      continue;
    }
    const now = s.loader ? `Loading|${s.loader}` : s.step > 0 ? `${s.head}|${s.tip}` : `${s.quest || label}|${s.card}`;
    const plain = now.replace(/\d+( of \d+)?/g, (m) => (m.includes('of') ? m : '#')).replace(/# blocks [a-z-]+ of/, '# blocks off');
    if (plain !== words) {
      words = plain;
      await journal.step(now.slice(0, now.indexOf('|')), now.slice(now.indexOf('|') + 1), s);
    }
    const next = JSON.stringify([plain, s.slots, s.crafts, s.at?.map(Math.round), Math.floor((s.hour ?? 0) * 2)]);
    if (next !== state) [state, since] = [next, Date.now()];
    if (Date.now() - since > STUCK_MS) {
      journal.find('dead end', `nothing changes for ${STUCK_MS / 1000} s at "${now.replace('|', ': ')}"`);
      console.log(JSON.stringify(s));
      return false;
    }
    journal.did(await act(s));
    await wait(150);
  }
}

async function journey() {
  await browser.send('Page.navigate', { url: browser.url });
  for (let i = 0; !(await player.see().catch(() => ({}))).title; i++) {
    if (i > 100) throw new Error('no title screen');
    await wait(200);
  }
  await journal.step('Title screen', 'Play the tutorial', { marks: [] });
  journal.mark('title screen');
  await wait(500);

  const from = process.env.FROM ?? '', file = from.endsWith('.ocworld'), skip = from === 'world' || (file && !/tutorial/.test(from));
  const picked = file ? await resume(from) : await player.clickText('#title button', skip ? /Start your own world/ : /Play the tutorial/);
  if (picked !== true) return void journal.find('dead end', `the title screen's button can't be clicked: ${picked}`);
  if (!skip) {
    await wait(800);
    const room = (s) => Number(/lesson (\d+) of/i.exec(s.head ?? '')?.[1] ?? 0);
    const finished = await play((s) => guide.act(s), async (s) => {
      if (s.locked && s.step) journal.mark('playing the tutorial', s);
      for (let r = 2; r <= room(s); r++) journal.mark(`tutorial: room ${r - 1} done`, s);
      return room(s) > ROOMS || !!s.end;
    }, 'Tutorial');
    if (!finished || ROOMS < 99) return;
    const s = await player.see();
    journal.mark('tutorial done');
    await journal.step('Tutorial end', s.end, s);
    const go = await player.clickText('.tutorial-end button', /Start a new world/);
    if (go !== true) return void journal.find('dead end', `"Start a new world" can't be clicked: ${go}`);
    journal.did('clicked Start a new world');
    await wait(3000);
    if (process.env.UNTIL === 'world') {
      let v = {};
      for (let i = 0; i < 100 && !v.at; i++) {
        await wait(500);
        v = await player.see().catch(() => ({}));
      }
      journal.mark(v.at ? 'the new world opens' : 'no new world came');
    }
    const asked = browser.complaints.find((c) => c.kind === 'dialog');
    if (asked) journal.find('unclear', `"Start a new world" makes the browser ask whether to leave the site (${asked.text}); the script says yes`);
    if (process.env.UNTIL === 'world') return;
  }
  await play((s) => (s.step > 0 || !s.locked || s.loader ? guide.act(s) : grid.act(s)), async (s) => {
    if (s.locked && s.step) journal.mark('playing the new world', s);
    return grid.watch(s);
  }, 'New world');
}

try {
  await journey();
} catch (err) {
  journal.find('script', err.stack);
}
const last = await player.see().catch(() => ({}));
writeFileSync(path.join(out, 'last.jpg'), await browser.shot());
const steps = journal.steps;
if (steps.length) steps[steps.length - 1].took = Date.now() - started - steps[steps.length - 1].at;
const complaints = browser.complaints.map((c) => ({ ...c, at: c.at - started }));
const reached = journal.milestones.some((m) => m.name === 'first morning');
writeFileSync(path.join(out, 'report.json'), JSON.stringify({ reached, size: [width, height], milestones: journal.milestones, findings: journal.findings, complaints, steps, last }, null, 1));
const hour = (h) => (h === undefined ? '' : `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`);
writeFileSync(path.join(out, 'report.md'), `# Scripted new player: ${reached ? 'reached the first morning' : 'did not reach the first morning'}

| Milestone | Since the title screen | In the game |
|---|---|---|
${journal.milestones.map((m) => `| ${m.name} | ${clock(m.at)} | ${m.day ? `day ${m.day}, ${hour(m.hour)}` : ''} |`).join('\n')}

## Findings

${journal.findings.map((f) => `- ${clock(f.at)} ${f.kind} (${f.times}×), during "${f.during}": ${f.text}`).join('\n') || '- none'}

## Console

${complaints.map((c) => `- ${clock(c.at)} ${c.kind}: ${c.text}`).join('\n') || '- nothing'}

## Steps

| At | Took | Step | Words | Prompt in sight | Done | Picture |
|---|---|---|---|---|---|---|
${steps.map((s) => `| ${clock(s.at)} | ${Math.round(s.took / 1000)} s | ${s.name} | ${s.words.replace(/\|/g, '/')} | ${s.inSight ? 'yes' : 'no'} | ${s.did.join('; ')} | ${s.shot} |`).join('\n')}
`);
await browser.close();
console.log(`${reached ? 'reached the first morning' : 'did NOT reach the first morning'}; report in ${out}`);
const part = ROOMS < 99 || journal.milestones.some((m) => m.name === 'the new world opens');
process.exit(reached || part ? 0 : 1);
