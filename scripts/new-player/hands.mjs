// What the scripted new player (scripts/new-player.mjs) does with its hands for a quest card: open a machine and use its
// buttons, take an item in hand, craft what glows, set a thing down, dig stone, climb out and fell a tree. `grid.mjs` extends
// it and decides when. A method answers with what it did, or '' (after a finding in the journal) when it could not.

import { wait } from './browser.mjs';
import { clear, same } from './guide.mjs';

/** The hotbar's slots; the backpack's follow, and the bare hand is selected as the first number after the hotbar. */
const BAR = 9;
const SOIL = /grass|dirt|soil|^stone$|sand|gravel|clay/i;

export const count = (s, name) => s.slots.filter((i) => i.item === name).reduce((n, i) => n + i.n, 0);
export const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);

export class Hands {
  constructor(player, guide, journal) {
    this.p = player;
    this.guide = guide;
    this.journal = journal;
    /** The furnace of the line the world began with, or where a kept world's player stood. */
    this.home = null;
    /** The card's words and the line under them, as last read. */
    this.card = this.note = '';
    /** Stone the player could not get at, as its cell's text. */
    this.bad = new Set();
  }

  guess(what) {
    this.journal.find('guessed', what);
  }

  async openAt(cell, what) {
    const { p } = this;
    const seen = (await p.reach([cell[0] + 0.5, cell[1] + 0.6, cell[2] + 0.5], (a) => same(a, cell))) ?? (await p.reach([cell[0] + 0.5, cell[1] + 0.2, cell[2] + 0.5], (a) => same(a, cell)));
    if (!seen) {
      this.journal.find('unreachable', `can't aim at the ${what} at ${cell}`);
      return false;
    }
    await this.freeHand(seen);
    await p.rightClick();
    await wait(400);
    const s = await p.see();
    if (!s.panel) this.journal.find('unreachable', `right-clicking the ${what} opened nothing (hand: ${this.held(seen)?.item ?? 'empty'})`);
    return !!s.panel;
  }

  held(s) {
    return s.selected < BAR ? s.slots.find((i) => i.slot === s.selected) : undefined;
  }

  async freeHand(s) {
    if (this.held(s)) await this.p.press('0');
  }

  async close() {
    await this.p.press('E');
    await wait(300);
  }

  /** Takes `name` in hand: its hotbar key, or Shift-click it out of the backpack first. */
  async hold(name) {
    const { p } = this;
    for (let i = 0; i < 3; i++) {
      const s = await p.see(), at = s.slots.find((x) => x.item === name);
      if (!at) return false;
      if (this.held(s) === at) return true;
      if (at.slot < BAR) {
        await p.press(String(at.slot + 1));
        continue;
      }
      if (!/in the backpack/.test(this.card)) this.guess(`${name} lay in the backpack, not the hotbar, and the card says "${this.card.replace(/\d+/g, '#')}"`);
      await p.press('E');
      await wait(300);
      await p.key('Shift', true);
      await p.clickAt(...await this.packSlot(at.slot));
      await p.key('Shift', false);
      if ((await p.see()).slots.find((x) => x.item === name)?.slot >= BAR) this.journal.find('hidden', `a Shift-click does not move ${name} to the hotbar`);
      await this.close();
    }
    return false;
  }

  packSlot(slot) {
    return this.p.browser.run(`(() => { const b = document.querySelector('[data-guide="pack:${slot}"]').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; })()`);
  }

  /** Puts `names` into the open machine with its buttons. */
  async putIn(...names) {
    const done = [];
    for (const name of names) {
      const hit = await this.p.clickText('.mp-insert:not(.mp-insert-one)', new RegExp(`${name} ×`));
      if (hit === true) done.push(name);
      else if (hit) this.journal.find('hidden', `the put-in button for ${name} is ${hit}`);
    }
    return done;
  }

  async takeOut() {
    const { p } = this;
    const hit = (await p.clickText('.mp-take:not(:disabled)', /Take output/)) || (await p.clickText('[data-guide="take-all:0"]', /Take all/));
    return hit === true;
  }

  async craft(s) {
    const { p } = this;
    if (s.crafts) return wait(500).then(() => '');
    await p.press('E');
    await wait(400);
    let what = '';
    for (let i = 0; i < 4; i++) { // the tab, then the tile, then perhaps its Mk
      const r = await p.see(), at = r.ring ? [r.ring[0] + r.ring[2] / 2, r.ring[1] + r.ring[3] / 2] : await this.glowing();
      if (!at || r.crafts) break;
      what = r.wants || 'the glowing tile';
      await p.clickAt(...at);
      await wait(400);
    }
    if (!what) this.journal.find('unclear', `"${s.card}": nothing in the build menu is ringed or glows`);
    const queued = (await p.see()).crafts;
    await this.close();
    return queued ? `crafted ${what}` : what && `clicked ${what}, nothing queued`;
  }

  /** The middle of the glowing tile, or of its tab while another page is open. */
  glowing() {
    return this.p.browser.run(`(() => { const el = [...document.querySelectorAll('.craft-goal')].filter((e) => e.getClientRects().length).pop(); if (!el) return null; const b = el.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; })()`);
  }

  /** Sets `name` on open ground `near` a cell and returns where it stands. */
  async setDown(name, near, r) {
    const { p } = this, s = await p.see();
    const ground = await p.look([near[0] - r, near[1] - 3, near[2] - r], [near[0] + r, near[1] + 3, near[2] + r], /grass|dirt|stone|sand|gravel|clay/i);
    const roomy = (c) => ground.some((g) => same(g.cell, c) && !g.under);
    const spots = ground.filter((g) => !g.under && [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([x, z]) => roomy([g.cell[0] + x, g.cell[1], g.cell[2] + z])) && flat(g.cell, near) >= 1.5);
    spots.sort((x, y) => flat(x.cell, near) - flat(y.cell, near));
    for (const { cell } of spots.slice(0, 8)) {
      const seen = await p.reach([cell[0] + 0.5, cell[1] + 0.98, cell[2] + 0.5], (a, v) => same(a, cell) && clear(v, cell), 3);
      if (!seen || !(await this.hold(name))) continue;
      await p.rightClick();
      await wait(400);
      if (count(await p.see(), name) < count(s, name)) return [cell[0], cell[1] + 1, cell[2]];
    }
    return null;
  }

  async clickOn(cell, what) {
    const { p } = this;
    const seen = (await p.reach([cell[0] + 0.5, cell[1] + 0.5, cell[2] + 0.5], (a) => same(a, cell), 3.2)) ?? (await p.reach([cell[0] + 0.5, cell[1] + 0.15, cell[2] + 0.5], (a) => same(a, cell)));
    if (!seen) {
      this.journal.find('unreachable', `can't aim at the ${what} at ${cell}`);
      return false;
    }
    await p.rightClick();
    await wait(400);
    return true;
  }

  /** Digs one stone near the line, the highest first: straight down would leave the player in a hole. */
  async stone(s) {
    const { p } = this, h = this.home;
    if (flat(h, s.at) > 9) return (await p.walkTo(h, 5, 90, true)) ? 'walked back to the line for stone' : this.climbOut();
    const all = (await p.look([h[0] - 14, h[1] - 6, h[2] - 14], [h[0] + 14, h[1] + 2, h[2] + 14], /^Stone$/)).filter((b) => !b.under && !this.bad.has(String(b.cell)));
    all.sort((a, b) => b.cell[1] - a.cell[1] || flat(a.cell, s.at) - flat(b.cell, s.at));
    if (!all.length) {
      if (s.card) this.guess(`the pit of open stone beside the line is empty when the card says "${s.card.replace(/\d+/g, '#')}": the player has to dig down through soil`);
      return this.digDown();
    }
    const { cell } = all[0], got = await this.guide.breakLoose(cell, 'stone', true);
    if (got) return got;
    this.bad.add(String(cell));
    return this.climbOut();
  }

  /** Below the pit: down through the soil, then the stone on all four sides of where the player stands. */
  async digDown() {
    const { p } = this, s = await p.see(), [x, y, z] = [Math.floor(s.at[0]), Math.floor(s.at[1] + 0.01), Math.floor(s.at[2])];
    const near = (await p.look([x - 1, y, z - 1], [x + 1, y + 1, z + 1], /^Stone$/)).filter((b) => (b.cell[0] === x) !== (b.cell[2] === z));
    for (const { cell } of [...near, { cell: [x, y - 1, z] }]) {
      if (await this.guide.breakLoose(cell, 'stone', true, false)) return `dug at ${y - cell[1]} below the feet`;
    }
    return this.climbOut();
  }

  /** Out of a hole: clears what is above a step on one side and goes up on it. */
  async climbOut() {
    const { p } = this, s = await p.see(), [x, y, z] = [Math.floor(s.at[0]), Math.floor(s.at[1] + 0.01), Math.floor(s.at[2])];
    let best = null;
    const open = [];
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const wall = await p.look([x + dx, y, z + dz], [x + dx, y + 2, z + dz], /./);
      if (!wall.some((b) => b.cell[1] <= y + 1)) open.push([x + dx, y, z + dz]);
      if (!wall.some((b) => b.cell[1] === y) || wall.some((b) => !SOIL.test(b.name))) continue;
      const over = wall.filter((b) => b.cell[1] > y); // the lower one first: it hides the upper
      if (!best || over.length < best.over.length) best = { over, step: [x + dx, y + 1, z + dz] };
    }
    // In the middle of a dug-out room: to its wall first.
    if (!best) {
      for (const cell of open) if (await p.walkTo(cell, 0.4, 4)) return 'stepped to the wall of the hole';
      return '';
    }
    const roof = await p.look([x, y + 2, z], [x, y + 2, z], /./);
    for (const { cell } of [...roof, ...best.over]) await this.guide.breakLoose(cell, 'soil', true, false);
    return (await p.walkTo(best.step, 0.5, 6)) ? 'climbed a step out of the hole' : '';
  }

  async chop(s) {
    const { p } = this, a = s.at.map(Math.floor);
    const logs = await p.look([a[0] - 28, a[1] - 5, a[2] - 28], [a[0] + 28, a[1] + 5, a[2] + 28], /log|trunk/i);
    // The lowest log of each trunk, nearest first.
    const feet = logs.filter((l) => !logs.some((o) => o.cell[0] === l.cell[0] && o.cell[2] === l.cell[2] && o.cell[1] < l.cell[1]) && Math.abs(l.cell[1] - a[1]) < 5);
    feet.sort((x, y) => flat(x.cell, s.at) - flat(y.cell, s.at));
    for (const { cell, name } of feet.slice(0, 5)) {
      const seen = await p.reach([cell[0] + 0.5, cell[1] + 1.2, cell[2] + 0.5], (_, v) => v.chop.length > 0 || /log|trunk|tree/i.test(v.aimName), 2.2);
      if (!seen) continue;
      const [w, h] = seen.view.map((v) => v / 2);
      await p.mouse('mousePressed', w, h, 'left');
      for (let i = 0; i < 120; i++) {
        const v = await p.see();
        if (v.chop.length) await p.aim(v.chop.slice(0, 3));
        if (!(await p.look(cell, cell, /./)).length) break;
        await wait(120);
      }
      await p.mouse('mouseReleased', w, h, 'left');
      await wait(2400);
      const had = s.slots.reduce((n, i) => n + i.n, 0);
      for (const r of [1.5, 3, 4.5, 6]) for (let k = 0; k < 8; k++) {
        const t = (k * Math.PI) / 4;
        await p.walkTo([Math.round(cell[0] + Math.cos(t) * r), cell[1], Math.round(cell[2] + Math.sin(t) * r)], 0.9, 4);
        const v = await p.see();
        if (v.slots.some((i) => /log|stick/i.test(i.item)) && v.slots.reduce((n, i) => n + i.n, 0) > had + 3) return `felled a tree (${name})`;
      }
      return 'felled a tree';
    }
    return this.guide.fail('no tree within 28 blocks');
  }
}
