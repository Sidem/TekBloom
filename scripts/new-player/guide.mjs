// How the scripted new player (scripts/new-player.mjs) follows the guide: reads the tip on screen and does what it, the
// floating prompt, the outlines and the ring say, and nothing the screen does not show. Used for the tutorial's rooms and for
// a new world's opening. A new kind of prompt: a case in `onPrompt`; words no prompt goes with: a row in `WORDS`.

import { wait } from './browser.mjs';

/** The prompts' numbers (`KINDS` in web/src/ui/key-prompt.ts). */
export const HOLD = 1, PLACE = 2, TURN = 3, OPEN = 4, COAL = 6, IRON = 7, COPPER = 8, WIRE = 12, BED = 13, DRAG = 14, ENTER = 19;

export const same = (a, b) => !!a && !!b && a.every((v, i) => v === b[i]);
const top = (c) => [c[0] + 0.5, c[1] + 0.02, c[2] + 0.5];
const mid = (c) => [c[0] + 0.5, c[1] + 0.4, c[2] + 0.5];
const under = (c) => [c[0], c[1] - 1, c[2]];
/** Whether the player stands clear of a cell, so that something can be set there. */
export const clear = (s, c) => Math.max(Math.abs(s.at[0] - c[0] - 0.5), Math.abs(s.at[2] - c[2] - 0.5)) > 0.9;

/** Tips that ask for keys, not for something in the world: the pattern and what a player then does. */
const WORDS = [
  [/^Run:/, async (p) => {
    await p.key('Shift', true);
    await p.key('W', true);
    await wait(900);
    await p.letGo();
    await p.key('S', true);
    await wait(900);
    await p.letGo();
    return 'ran a few steps';
  }],
  [/^Crouch:/, (p) => p.press('C', 900).then(() => 'crouched')],
  [/Free your hands first.*press \[?0/i, (p) => p.press('0').then(() => 'pressed 0')],
  [/^Light to carry:/, (p) => p.press('J').then(() => 'pressed J')],
];

export class Guide {
  constructor(player, journal) {
    this.p = player;
    this.journal = journal;
    /** Places the player saw marked, by what for: a person remembers them. */
    this.memory = {};
  }

  /** One thing the screen asks for. Returns what was done, or '' when there was nothing to do but watch. */
  async act(s) {
    const { p } = this;
    if (s.loader) {
      if (!/click/i.test(s.loader)) return '';
      await p.clickAt(...s.view.map((v) => v / 2));
      return 'clicked the loading screen';
    }
    if (s.glancing) return '';
    if (s.menu) return (await p.clickText('#menu button', /resume|^play/i)) === true ? 'resumed from the pause screen' : '';
    if (s.panel) return this.onPanel(s);
    if (!s.locked || s.resume) {
      await p.clickAt(...s.view.map((v) => v / 2));
      return 'clicked to play on';
    }
    const take = /press \[?(\d)\]? or \[?scroll/i.exec(s.tip) ?? /Take it in hand:.*press \[?(\d)/i.exec(s.tip);
    if (take) {
      await p.press(take[1]);
      return `pressed ${take[1]}`;
    }
    if (/is in the backpack: press/i.test(s.tip)) return p.press('E').then(() => 'opened the backpack');
    for (const [words, go] of WORDS) if (words.test(s.tip)) return go(p);
    if (/walk over (the|it)|came loose: walk/i.test(s.tip)) return this.collect(s);
    if (s.marks.length && s.marks[0].kind) return this.onPrompt(s, s.marks[0]);
    if (/[Pp]ress \[?E\]?/.test(s.tip) && !/being made|Crafting/.test(s.tip)) return p.press('E').then(() => 'pressed E');
    // Too far for a floating prompt (24 blocks) and no direction in the words: the player has to remember the place.
    const far = s.step > 0 && s.outlines[0]?.from, off = far && Math.hypot(far[0] - s.at[0], far[2] - s.at[2]);
    if (off > 20) {
      if (!/blocks [a-z-]+ of you/.test(s.tip)) this.journal.find('unclear', `the next place is ${Math.round(off)} blocks away and nothing on screen says where: "${s.tip}"`);
      return (await p.walkTo(far, 6, 90, true)) ? 'walked back to the place it remembers' : this.fail(`no way to ${far}`);
    }
    if (/look up/i.test(s.tip) && s.rest[0]) return this.lookUp();
    return '';
  }

  /** With a panel open: click what the ring shows, or what the words name, or close it. */
  async onPanel(s) {
    const { p } = this;
    // Two clicks on the same thing that changed nothing: a player lets it be.
    const state = JSON.stringify([s.wants, s.slots, s.crafts, s.panelTitle]);
    this.vain = state === this.vainAt ? this.vain + 1 : 0;
    this.vainAt = state;
    if (s.ring && this.vain >= 2) this.journal.find('unclear', `the ring is on ${s.wants} ("${await this.ringed(s)}"), clicking it does nothing, and the tip says "${s.tip || s.card || 'nothing'}"`);
    else if (s.ring) {
      const [x, y, w, h] = s.ring;
      if (y + h / 2 < 0 || y + h / 2 > s.view[1]) this.journal.find('hidden', `the ring for ${s.wants} is outside the screen`);
      // Out of the backpack: a Shift-click, as the words say.
      const pack = s.wants.startsWith('pack:');
      if (pack) await p.key('Shift', true);
      await p.clickAt(x + w / 2, y + h / 2);
      if (pack) await p.key('Shift', false);
      // Nobody clicks again before the screen has answered.
      for (let i = 0; i < 10; i++) {
        await wait(120);
        const v = await p.see();
        if (v.wants !== s.wants || v.tip !== s.tip) break;
      }
      return `clicked the ringed ${s.wants}`;
    }
    const choose = /Choose ([A-Z][a-z]+ [A-Z][a-z]+)/.exec(s.tip);
    if (choose) {
      const hit = await p.clickText('.rp-card', new RegExp(choose[1]));
      if (hit === true) return `chose ${choose[1]}`;
      this.journal.find('hidden', `"${choose[1]}" can't be clicked in the open "${s.panelTitle}" panel: ${hit || 'it is not there'}`);
    }
    if (/Watch it being made|being made/i.test(s.tip) && s.crafts) return '';
    await p.press('E');
    await wait(250);
    return 'closed the panel';
  }

  /** The words on what the ring is round. */
  ringed(s) {
    const [x, y, w, h] = s.ring;
    return this.p.browser.run(`(document.elementsFromPoint(${x + w / 2}, ${y + h / 2}).find((e) => e.innerText?.trim())?.innerText ?? '').replace(/\\s+/g, ' ').slice(0, 60)`);
  }

  async onPrompt(s, { cell, kind }) {
    const { p } = this;
    if (kind === ENTER) {
      // Straight on through the gateway: across its outline, away from where the player saw it open.
      if (!same(this.gate?.cell, cell)) {
        const o = s.outlines[0], axis = o && o.to[0] - o.from[0] > o.to[2] - o.from[2] ? 2 : 0;
        this.gate = { cell, axis, way: Math.sign(cell[axis] - s.at[axis]) || 1 };
      }
      const inside = [cell[0], Math.floor(s.at[1] + 0.01), cell[2]];
      inside[this.gate.axis] += 3 * this.gate.way;
      return (await p.walkTo(inside, 0.9, 30)) ? 'walked through the gate' : this.fail(`no way through the gate at ${cell}`);
    }
    if (kind === HOLD) return this.breakLoose(cell);
    if (kind === TURN) {
      const seen = await p.reach(mid(cell).map((v, i) => (i === 1 ? cell[1] + 0.1 : v)), (a) => same(a, cell));
      if (!seen) return this.fail(`can't aim at what is to be turned at ${cell}`);
      await p.press('R');
      return 'pressed R';
    }
    if (kind === OPEN || kind === WIRE || kind === BED) {
      const seen = (await p.reach(mid(cell), (a) => same(a, cell))) ?? (await p.reach([cell[0] + 0.5, cell[1] + 0.8, cell[2] + 0.5], (a) => same(a, cell)));
      if (!seen) return this.fail(`can't aim at the marked thing at ${cell}`);
      if (kind === BED) return this.lieDown();
      this.memory[seen.aimName] = cell;
      await p.rightClick();
      await wait(350);
      return kind === WIRE ? `wired ${seen.aimName}` : `right-clicked the ${seen.aimName}`;
    }
    if (kind === DRAG) return this.drag(s, cell);
    if (kind === COAL || kind === IRON || kind === COPPER) {
      this.memory[kind] = cell;
      return this.onOre(s, cell);
    }
    if (kind === PLACE) return this.place(cell);
    return '';
  }

  /** Right-clicks the ground (or ore) that carries the marked place. */
  async place(cell) {
    const { p } = this, before = await p.see();
    // The outline may lie on the ground block itself (the box beside the miner) or in the empty cell above it.
    const solid = (await p.look(cell, cell, /./)).length > 0;
    const ground = solid ? cell : under(cell), at = solid ? [cell[0], cell[1] + 1, cell[2]] : cell;
    const seen = await p.reach(top(at), (a, v) => same(a, ground) && clear(v, at));
    if (!seen) return this.fail(`can't aim at the outline at ${cell}`);
    await p.rightClick();
    await wait(350);
    const now = await p.see();
    const count = (v) => v.slots.reduce((n, i) => n + i.n, 0);
    if (count(now) === count(before) && now.tip === before.tip) return this.fail(`the right-click on the outline at ${cell} did nothing (aimed at ${now.aimName})`);
    return 'placed it on the outline';
  }

  /** Walks to an ore patch and sets the thing in hand on it. */
  async onOre(s, cell) {
    const { p } = this;
    if (Math.hypot(cell[0] - s.at[0], cell[2] - s.at[2]) > 6) {
      const near = await p.walkTo([cell[0], cell[1] + 1, cell[2]], 4, 90, true);
      return near ? 'walked to the ore' : this.fail(`no way to the ore at ${cell}`);
    }
    const seen = await p.reach([cell[0] + 0.5, cell[1] + 0.98, cell[2] + 0.5], (a, v) => same(a, cell) && clear(v, cell));
    if (!seen) return this.fail(`can't aim at the marked ore at ${cell}`);
    await p.rightClick();
    await wait(400);
    return 'placed it on the ore';
  }

  /** Holds the left button on a block until it is gone, then walks over what fell. */
  async breakLoose(cell, name = '', quiet = false, fetch = true) {
    const { p } = this;
    const seen = (await p.reach([cell[0] + 0.5, cell[1] + 0.12, cell[2] + 0.5], (a) => same(a, cell))) ?? (await p.reach(mid(cell), (a) => same(a, cell)));
    if (!seen) return quiet ? '' : this.fail(`can't aim at what is to be picked up at ${cell}`);
    const [w, h] = seen.view.map((v) => v / 2);
    await p.mouse('mousePressed', w, h, 'left');
    for (let i = 0; i < 100; i++) {
      await wait(100);
      if ((await p.look(cell, cell, /./)).length === 0) break;
    }
    await p.mouse('mouseReleased', w, h, 'left');
    if (fetch) {
      await wait(400);
      await p.walkTo(cell, 0.7, 8);
    }
    await wait(400);
    return `picked up the ${name || seen.aimName}`;
  }

  async collect(s) {
    const { p } = this, cell = this.memory.dropped ?? s.at.map(Math.floor);
    await p.walkTo(cell, 0.5, 8);
    for (const k of ['W', 'D', 'S', 'S', 'A', 'A', 'W']) await p.press(k, 180);
    return 'walked about to pick it up';
  }

  /** Holds the right button on the first outline, looks along the outlines to their far end and lets go. */
  async drag(s, cell) {
    const { p } = this, open = s.outlines.map((o) => o.from), has = (c) => open.some((o) => same(o, c));
    let line = [cell];
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const run = [cell];
      for (let c = cell; has((c = [c[0] + dx, c[1], c[2] + dz])); ) run.push(c);
      if (run.length > line.length) line = run;
    }
    const end = line[line.length - 1], half = line[Math.floor(line.length / 2)], across = end[0] === cell[0] ? [[2, 0], [-2, 0]] : [[0, 2], [0, -2]];
    let seen = null;
    for (const [dx, dz] of across) {
      if (!(await p.walkTo([half[0] + dx, half[1], half[2] + dz], 0.8, 20))) continue;
      seen = await p.aim(top(cell));
      if (same(seen.aim, under(cell))) break;
      seen = null;
    }
    if (!seen) return this.fail(`can't reach the start of the line at ${cell}`);
    const [w, h] = seen.view.map((v) => v / 2);
    await p.mouse('mousePressed', w, h, 'right');
    await wait(200);
    await p.aim(top(end));
    await wait(200);
    await p.mouse('mouseReleased', w, h, 'right');
    await wait(400);
    return `dragged a line over ${line.length} outlines`;
  }

  async lieDown() {
    const { p } = this;
    await p.rightClick();
    await wait(700);
    const s = await p.see();
    if (s.rest[0]) return 'lay down';
    // Too early: a player waits for the dark.
    await wait(1500);
    return '';
  }

  async lookUp() {
    const s = await this.p.see();
    if (s.pitch > 0.8) return wait(400).then(() => '');
    await this.p.turn(s.yaw, 1.1, s);
    return 'looked up';
  }

  fail(text) {
    this.journal.find('unreachable', text);
    return '';
  }
}
