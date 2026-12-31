// How the scripted new player (scripts/new-player.mjs) follows the quest card past the opening: gather for the first grid,
// build and wire it, then the first night's torch and bed. Each row of `CARD` is the card's words and what a player does on
// reading them, at the place the marker shows and nowhere else: words without the marker they need are a finding. What the
// card leaves open (which spot beside the copper) is chosen here. `watch` marks the milestones and says when the morning is there.

import { wait } from './browser.mjs';
import { BED, clear, HOLD, same } from './guide.mjs';
import { count, flat, Hands } from './hands.mjs';

/** The card's words, and the method that answers them. The first that fits counts. */
const CARD = [
  [/^Take it in hand: press/, 'pickSlot'],
  [/is in the backpack: press/, 'openPack'],
  [/^Free your hands first/, 'emptyHand'],
  [/^Being made|is digging|is melting|is still melting|ride the belt|^Place a Miner Mk1 on/, 'watchIt'],
  [/^Refuel the Smelter|^Put your \d+ \w+ Ore in the Smelter|has no fuel: \[?Right-click|Coal Generator and add coal/, 'feedMarked'],
  [/take Coal from your coal box|piece of Coal from your coal box|^Take Coal along|^Collect /, 'fetchMarked'],
  [/^Set your Burner Miner on/, 'setMiner'],
  [/^Move a Burner Miner to/, 'moveMiner'],
  [/^Mine \d+ Stone/, 'digMarked'],
  [/^Chop a tree/, 'chop'],
  [/^Press \[?E\]? and craft/, 'craft'],
  [/^Place your Coal Generator/, 'placeGenerator'],
  [/^Place a Power Pole/, 'placePole'],
  [/^Aim at the|then \[?Right-click\]? the (Coal Generator|Miner)/, 'wireMarked'],
  [/^Place your Miner Mk1/, 'placeMiner'],
  [/^Place a Torch/, 'placeTorch'],
  [/^Press \[?J\]? to hold/, 'torchLeft'],
  [/^Wait here until it is dark/, 'watchIt'],
  [/^The sun goes down|^Follow the lights/, 'bed'],
  [/^Look up/, 'lookUp'],
];

export class Grid extends Hands {
  generator = null;
  pole = null;
  copperAt = null;

  /** Milestones from what the screen shows; true once the first morning has come. */
  async watch(s) {
    if (!s.quests) return false;
    if (!this.home && s.locked) {
      await this.findHome(s);
      await this.findGrid();
    }
    const mark = (name, on) => on && this.journal.mark(name, s);
    mark('line mended', s.step === 5 || s.step > 5);
    mark('first burner miner lit', s.step === 12 || s.quests.includes(1));
    mark('opening done', s.quests.includes(1) && s.step === 0);
    mark('ore and stone for the grid', /^Chop a tree/.test(s.card) && s.step === 0);
    mark('materials for the grid', s.quests.includes(2));
    mark('first powered miner', s.quests.includes(3));
    mark('sunset', s.hour >= 18 && s.quests.includes(1));
    mark('in bed', s.rest[0] === 1);
    const morning = s.day > 1 && s.hour >= 5 && s.hour < 12;
    mark('first morning', morning);
    return morning;
  }

  async act(s) {
    if (!s.locked || s.panel || s.menu || s.resume || s.glancing) return this.guide.act(s);
    if (s.card) [this.card, this.note] = [s.card, s.cardNote];
    if (/^Climbing out/.test(s.tip)) {
      this.guess(`the player sits in a hole after "${this.words(s)}" and the tip says "${s.tip}"`);
      const out = await this.climbOut();
      if (out) return out;
    }
    const row = CARD.find(([words]) => words.test(s.card));
    if (!row) {
      if (s.card) this.journal.find('unclear', `no idea what to do at "${s.quest}: ${s.card}"`);
      return '';
    }
    return this[row[1]](s);
  }

  words(s) {
    return s.card.replace(/\d+/g, '#');
  }

  /** The place the marker shows for the card; a finding when it shows none. */
  marked(s) {
    const cell = s.marks[0]?.cell;
    if (!cell) this.guide.fail(`"${this.words(s)}" marks no place`);
    return cell;
  }

  // ---- what the card asks for
  /** The line with its furnace, where the world began (or near a kept world's player). */
  async findHome(s) {
    const a = s.at.map(Math.floor), all = await this.p.look([a[0] - 45, a[1] - 8, a[2] - 45], [a[0] + 45, a[1] + 8, a[2] + 45], /^smelter/i);
    this.home = all.sort((x, y) => flat(x.cell, a) - flat(y.cell, a))[0]?.cell ?? a;
  }

  /** What already stands of the grid in a kept world. */
  async findGrid() {
    const h = this.home, one = async (name, by = h) =>
      (await this.p.look([h[0] - 45, h[1] - 8, h[2] - 45], [h[0] + 45, h[1] + 8, h[2] + 45], name)).sort((x, y) => flat(x.cell, by) - flat(y.cell, by))[0]?.cell ?? null;
    [this.generator, this.pole] = [await one(/^coal generator/i), await one(/^power pole/i)];
    this.copperAt = this.generator && ((await one(/^copper ore/i, this.generator)) ?? this.generator);
  }

  pickSlot(s) {
    const key = /press \[?(\d)/.exec(s.card)[1];
    if (s.key !== key) this.journal.find('unclear', `"${s.card}" and the hotbar shows ${s.key ? `the key ${s.key}` : 'no key'}`);
    return this.p.press(key).then(() => `pressed ${key}`);
  }

  openPack() {
    return this.p.press('E').then(() => 'opened the backpack');
  }

  emptyHand() {
    return this.p.press('0').then(() => 'pressed 0');
  }

  watchIt() {
    return wait(1500).then(() => '');
  }

  async feedMarked(s) {
    const at = this.marked(s);
    if (!at || !(await this.openAt(at, 'marked machine'))) return '';
    let v = await this.p.see();
    for (let i = 0; i < 10 && !v.ring; i++) v = await wait(100).then(() => this.p.see()); // a late frame is no missing ring
    if (!v.ring) this.journal.find('unclear', `the open "${v.panelTitle}" rings no button while the words say "${v.tip || this.words(s)}"`);
    // What the card names, and nothing else that happens to fit.
    const put = await this.putIn(/(Iron|Copper) Ore/.exec(s.card)?.[0] ?? 'Coal Ore');
    if (!put.length && v.ring) { // something else that burns
      await this.p.clickAt(v.ring[0] + v.ring[2] / 2, v.ring[1] + v.ring[3] / 2);
      put.push(`the ringed ${v.wants}`);
    }
    await this.close();
    if (!put.length) this.journal.find('unreachable', `"${this.words(s)}": no button to put anything in`);
    return put.length ? `put in ${put.join(' and ')}` : '';
  }

  async fetchMarked(s) {
    const at = this.marked(s);
    if (!at || !(await this.openAt(at, 'marked thing'))) return '';
    const took = await this.takeOut();
    await this.close();
    if (!took) this.journal.find('unclear', `"${this.words(s)}": the marked place has nothing to take`);
    return took ? 'emptied what was marked' : '';
  }

  async setMiner(s) {
    const at = this.marked(s);
    if (!at) return '';
    if (flat(at, s.at) > 6) return this.guide.onOre(s, at);
    if (!(await this.hold('Burner Miner'))) return this.guide.fail('no Burner Miner to set down');
    const did = await this.guide.onOre(await this.p.see(), at);
    if (/Copper/.test(s.card)) this.journal.mark('miner moved to copper', await this.p.see());
    return did;
  }

  async moveMiner(s) {
    const at = this.marked(s);
    return at ? this.guide.breakLoose(at, 'burner miner') : '';
  }

  async digMarked(s) {
    const at = s.marks.find((m) => m.kind === HOLD)?.cell;
    if (!at) return this.stone(s);
    const got = await this.guide.breakLoose(at, 'stone', true);
    if (got) return got;
    this.journal.find('unreachable', `can't get at the marked stone at ${at}`);
    return (await this.climbOut()) || this.stone(s);
  }

  async placeGenerator(s) {
    const near = this.marked(s);
    if (!near) return '';
    this.copperAt = near;
    if (flat(near, s.at) > 8) return (await this.p.walkTo([near[0], near[1] + 1, near[2]], 4, 90, true)) ? 'walked to the copper' : this.guide.fail('no way to the copper patch');
    this.generator = await this.setDown('Coal Generator', near, 5);
    return this.generator ? 'placed the generator' : this.guide.fail('found no place for the generator near the copper');
  }

  async placePole() {
    // Two steps from the generator towards the ore: the card says within 5 blocks.
    const g = this.generator, c = this.copperAt, k = Math.min(1, 2 / (flat(g, c) || 1));
    this.pole = await this.setDown('Power Pole', [Math.round(g[0] + (c[0] - g[0]) * k), g[1], Math.round(g[2] + (c[2] - g[2]) * k)], 3);
    return this.pole ? 'placed the pole' : this.guide.fail('found no place for the pole');
  }

  async wireMarked(s) {
    const at = this.marked(s);
    if (!at) return '';
    return (await this.clickOn(at, 'marked end of the wire')) ? 'clicked the marked end of the wire' : '';
  }

  async placeMiner(s) {
    const { p } = this, c = this.marked(s);
    if (!c) return '';
    if (flat(c, s.at) > 8) return (await p.walkTo([c[0], c[1] + 1, c[2]], 4, 90, true)) ? 'walked to the copper' : this.guide.fail('no way to the copper patch');
    const ores = (await p.look([c[0] - 4, c[1] - 2, c[2] - 4], [c[0] + 4, c[1] + 2, c[2] + 4], /copper ore/i)).filter((o) => !o.under);
    ores.sort((x, y) => flat(x.cell, this.pole) - flat(y.cell, this.pole));
    for (const { cell } of ores.slice(0, 6)) {
      const seen = await p.reach([cell[0] + 0.5, cell[1] + 0.98, cell[2] + 0.5], (a, v) => same(a, cell) && clear(v, cell), 3);
      if (!seen || !(await this.hold('Miner Mk1'))) continue;
      await p.rightClick();
      await wait(400);
      if (count(await p.see(), 'Miner Mk1') < count(s, 'Miner Mk1')) return 'placed the electric miner';
    }
    return this.guide.fail('found no open copper ore for the electric miner');
  }

  async placeTorch(s) {
    const at = await this.setDown('Torch', s.at.map(Math.floor), 3);
    return at ? 'placed a torch' : this.guide.fail('found no place for a torch');
  }

  torchLeft() {
    return this.p.press('J').then(() => 'pressed J');
  }

  async bed(s) {
    const mark = s.marks.find((m) => m.kind === BED);
    if (!mark) return this.guide.fail(`"${this.words(s)}" does not show the bed`);
    if (/Right-click/i.test(s.card)) {
      await this.freeHand(s);
      return this.guide.onPrompt(s, mark);
    }
    return (await this.p.walkTo(mark.cell, 3, 120, true)) ? 'walked to the bed' : this.guide.fail('no way home to the bed');
  }

  lookUp() {
    return this.guide.lookUp();
  }
}
