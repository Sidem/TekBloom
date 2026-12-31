// Eyes, hands and legs of the scripted new player (scripts/new-player.mjs). The eyes read what the page shows (the tip, the
// floating prompt, the ring, the quest card, the outlines, the blocks around); the hands only send mouse and key events.
// Nothing here calls an engine method that changes the game: a step a player can't do with mouse and keys fails here too.
// To let it see more: a field in `EYES` (getters only).

import { wait } from './browser.mjs';

const KEYS = { ' ': ['Space', 32], Shift: ['ShiftLeft', 16], Escape: ['Escape', 27], Enter: ['Enter', 13] };
const RADIANS_PER_PIXEL = 0.0022; // at 100% mouse sensitivity (main.ts)

const EYES = `(() => {
  const shown = (el) => !!el && !el.closest('.hidden') && el.getClientRects().length > 0;
  const box = (el) => { const b = el.getBoundingClientRect(); return [b.left, b.top, b.width, b.height].map(Math.round); };
  const text = (sel) => { const el = [...document.querySelectorAll(sel)].find(shown); return el ? el.innerText.replace(/\\s+/g, ' ').trim() : ''; };
  const s = { title: shown(document.querySelector('#title .title-body')) && !window.tekbloom, loader: text('#loader'), end: text('.tutorial-end') };
  if (!window.tekbloom) return s;
  const { game: g, menu } = tekbloom;
  const eye = [g.eye_x(), g.eye_y(), g.eye_z()];
  // A prompt hangs 0.85 above the bottom of its cell's middle (api/opening.rs).
  const cells = (m) => { const out = []; for (let i = 0; i + 3 < m.length; i += 4) out.push({ cell: [m[i] + eye[0] - 0.5, m[i + 1] + eye[1] - 0.85, m[i + 2] + eye[2] - 0.5].map(Math.round), kind: m[i + 3] }); return out; };
  const step = g.opening_step();
  const prompt = [...document.querySelectorAll('.key-prompt')].filter(shown).map((el) => ({ says: el.innerText.trim(), at: box(el) }));
  const outlines = [], b = g.placement_box();
  for (let i = 0; i + 6 < b.length; i += 7) outlines.push({ from: [...b.slice(i, i + 3)], to: [...b.slice(i + 3, i + 6)], colour: b[i + 6] });
  const slots = [];
  for (let i = 0; i < g.inventory_size(); i++) if (g.slot_count(i) > 0) slots.push({ slot: i, item: g.item_name(g.slot_item(i)), n: g.slot_count(i) });
  const ring = [...document.querySelectorAll('.guide-ring')].find(shown), key = [...document.querySelectorAll('.guide-key')].find(shown);
  const tip = [...document.querySelectorAll('.hint')].find(shown), quest = [...document.querySelectorAll('.qh-card')].find(shown);
  return { ...s, step, head: text('.hint-count'), tip: text('.hint-text'), tipAt: tip && box(tip), card: text('.qh-action'), quest: text('.qh-title'), chips: [...document.querySelectorAll('.qh-chip')].filter(shown).map((el) => el.innerText.trim()), quests: Array.from({ length: g.quest_count() }, (_, i) => i).filter((i) => g.quest_is_done(i)), cardNote: text('.qh-context'), cardAt: quest && box(quest),
    marks: cells(step > 0 ? g.opening_marker() : g.hint_marker()), chop: [...g.chop_mark_at()], prompt, outlines, slots, selected: g.selected_slot(), left: g.offhand_count() ? g.item_name(g.offhand_item()) : '',
    ring: ring ? box(ring) : null, key: key ? key.innerText.trim() : '', wants: g.guide_target(), locked: !!document.pointerLockElement, menu: menu.isOpen, resume: shown(document.getElementById('resume-hint')),
    panel: tekbloom.inventory.isOpen ? tekbloom.inventory.guidePanel() : null, panelTitle: text('#inv-title'), glancing: g.glancing(),
    eye, at: [g.player_x(), g.player_y(), g.player_z()], yaw: g.camera_yaw(), pitch: g.camera_pitch(), ground: g.on_ground(),
    aim: g.has_target() ? [g.target_x(), g.target_y(), g.target_z()] : null, aimName: g.has_target() ? g.target_name() : '', line: g.line_label(),
    crafts: g.craft_queue().length, day: g.day_number(), hour: g.time_of_day() * 24, played: g.play_seconds(), rest: [...g.rest_state()],
    view: [innerWidth, innerHeight], loose: g.target_item_state() === 5 ? g.target_item_name() : '', fps: tekbloom.frames.fps ?? 0 };
})()`;

/** A path over the blocks in sight, a block up or three down at a time: the player looks where the ground is. */
const PATH = (from, to, reach) => `(() => {
  const g = tekbloom.game, from = ${JSON.stringify(from)}, to = ${JSON.stringify(to)}, reach = ${reach};
  const open = window.__open ??= (() => {
    const pass = new Map();
    return (x, y, z) => { const b = g.block_at(x, y, z); let p = pass.get(b); if (p === undefined) pass.set(b, (p = b === 0 || /sapling|torch|rope|open .*door|power line/i.test(g.block_name(b)))); return p; };
  })();
  const wet = (x, y, z) => /water|lava|oil/i.test(g.block_name(g.block_at(x, y, z)));
  const stands = (x, y, z) => !open(x, y - 1, z) && !wet(x, y - 1, z) && open(x, y, z) && open(x, y + 1, z);
  const near = (x, y, z) => Math.hypot(x - to[0], z - to[2]) <= reach && Math.abs(y - to[1]) <= 3;
  const far = Math.hypot(from[0] - to[0], from[2] - to[2]) + 40, key = (x, y, z) => x + ',' + y + ',' + z;
  let start = from;
  for (const dy of [0, 1, -1]) if (stands(from[0], from[1] + dy, from[2])) { start = [from[0], from[1] + dy, from[2]]; break; }
  const back = new Map([[key(...start), null]]), buckets = [];
  let best = null, bestFar = Infinity, seen = 0, i = 0;
  // Never into a bucket already emptied: rounding can put a step towards the goal one lower.
  const push = (c, cost) => (buckets[Math.max(i, Math.round(cost + Math.hypot(c.at[0] - to[0], c.at[2] - to[2])))] ??= []).push(c);
  push({ at: start, cost: 0 }, 0);
  for (; i < buckets.length && seen < 60000; i++) {
    while (buckets[i]?.length) {
      const { at: [x, y, z], cost } = buckets[i].pop();
      seen++;
      const d = Math.hypot(x - to[0], z - to[2]) + Math.abs(y - to[1]);
      if (d < bestFar) [best, bestFar] = [[x, y, z], d];
      if (near(x, y, z)) { i = buckets.length; best = [x, y, z]; break; }
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, nz = z + dz;
        if (Math.hypot(nx - to[0], nz - to[2]) > far) continue;
        for (const dy of [0, 1, -1, -2, -3]) {
          if (!stands(nx, y + dy, nz)) continue;
          if (dy === 1 && !open(x, y + 2, z)) continue;
          if (dy < 0 && !open(nx, y + 1, nz)) continue;
          const k = key(nx, y + dy, nz);
          if (!back.has(k)) { back.set(k, [x, y, z]); push({ at: [nx, y + dy, nz], cost: cost + 1 + (dy ? 0.5 : 0) }, cost + 1); }
          break;
        }
      }
    }
  }
  const path = [];
  for (let c = best; c; c = back.get(key(...c))) path.unshift(c);
  return { path, there: best ? near(...best) : false };
})()`;

export class Player {
  constructor(browser) {
    this.browser = browser;
    this.held = new Set();
  }

  see() {
    return this.browser.run(EYES);
  }

  /** The names of the blocks in a box of cells, as { cell, name } for those `pattern` matches. */
  look(from, to, pattern) {
    return this.browser.run(`(() => { const g = tekbloom.game, out = [], f = ${JSON.stringify(from)}, t = ${JSON.stringify(to)}, names = new Map();
      for (let x = f[0]; x <= t[0]; x++) for (let y = f[1]; y <= t[1]; y++) for (let z = f[2]; z <= t[2]; z++) { const b = g.block_at(x, y, z); if (!b) continue;
        let n = names.get(b); if (n === undefined) names.set(b, (n = g.block_name(b))); if (${pattern}.test(n)) out.push({ cell: [x, y, z], name: n, under: g.block_at(x, y + 1, z) !== 0 }); }
      return out; })()`);
  }

  // ---- hands
  async key(name, down) {
    const [code, vk] = KEYS[name] ?? (/^\d$/.test(name) ? [`Digit${name}`, name.charCodeAt(0)] : [`Key${name}`, name.charCodeAt(0)]);
    down ? this.held.add(name) : this.held.delete(name);
    await this.browser.send('Input.dispatchKeyEvent', { type: down ? 'rawKeyDown' : 'keyUp', code, key: name.length === 1 ? name.toLowerCase() : name, windowsVirtualKeyCode: vk, modifiers: this.held.has('Shift') ? 8 : 0 });
  }

  async press(name, ms = 60) {
    await this.key(name, true);
    await wait(ms);
    await this.key(name, false);
    await wait(120);
  }

  async letGo() {
    for (const k of [...this.held]) await this.key(k, false);
  }

  async mouse(type, x, y, button = 'none') {
    await this.browser.send('Input.dispatchMouseEvent', { type, x, y, button, clickCount: type === 'mouseMoved' ? 0 : 1 });
  }

  /** Clicks a point of the page. */
  async clickAt(x, y) {
    await this.mouse('mouseMoved', x, y);
    await wait(80);
    await this.mouse('mousePressed', x, y, 'left');
    await wait(60);
    await this.mouse('mouseReleased', x, y, 'left');
    await wait(250);
  }

  /** Clicks the shown element whose text matches; false when there is none, or when something lies over it. */
  async clickText(selector, pattern) {
    const at = await this.browser.run(`(() => { const el = [...document.querySelectorAll(${JSON.stringify(selector)})].find((e) => e.getClientRects().length && ${pattern}.test(e.innerText || e.title)); if (!el) return null;
      el.scrollIntoView({ block: 'nearest' }); const b = el.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2, top = document.elementFromPoint(x, y);
      return { x, y, free: el.contains(top), over: top?.className ?? '' }; })()`);
    if (!at?.free) return at ? `covered by ${at.over}` : false;
    await this.clickAt(at.x, at.y);
    return true;
  }

  async button(which, ms) {
    const [w, hgt] = this.middle ??= await this.browser.run('[innerWidth / 2, innerHeight / 2]');
    await this.mouse('mousePressed', w, hgt, which);
    await wait(ms);
    await this.mouse('mouseReleased', w, hgt, which);
    await wait(120);
  }

  rightClick() {
    return this.button('right', 70);
  }

  // ---- head
  /** Turns until the view points at `p`, in a few strokes as a hand would. */
  async aim(p) {
    for (let i = 0; i < 6; i++) {
      const s = await this.see();
      const d = p.map((v, k) => v - s.eye[k]), len = Math.hypot(...d);
      if (await this.turn(Math.atan2(d[0], -d[2]), Math.asin(d[1] / len), s)) return this.see();
    }
    return this.see();
  }

  /** One stroke towards a yaw and pitch; true once there. */
  async turn(yaw, pitch, s) {
    let dy = yaw - s.yaw;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    const dp = pitch - s.pitch;
    if (Math.abs(dy) < 0.006 && Math.abs(dp) < 0.006) return true;
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(dy), Math.abs(dp)) / 0.35));
    for (let i = 0; i < n; i++) {
      await this.browser.run(`__look(${dy / n / RADIANS_PER_PIXEL}, ${-dp / n / RADIANS_PER_PIXEL})`);
      await wait(20);
    }
    await wait(45);
    return false;
  }

  // ---- legs
  /** Walks to within `reach` blocks of `to` (level distance), round what stands in the way. True once there. */
  async walkTo(to, reach = 2.5, seconds = 60, run = false) {
    const end = Date.now() + seconds * 1000;
    let s = await this.see(), stuck = 0;
    while (Date.now() < end) {
      const feet = [Math.floor(s.at[0]), Math.floor(s.at[1] + 0.01), Math.floor(s.at[2])];
      const { path, there } = await this.browser.run(PATH(feet, to, reach));
      if (path.length < 2) {
        await this.letGo();
        return there;
      }
      let i = 1, last = [...s.at], moved = Date.now(), blocked = false;
      await this.key('W', true);
      if (run) await this.key('Shift', true);
      while (i < path.length && Date.now() < end) {
        s = await this.see();
        if (!s.locked) break;
        while (i < path.length && Math.hypot(path[i][0] + 0.5 - s.at[0], path[i][2] + 0.5 - s.at[2]) < (run ? 0.7 : 0.45)) i++;
        if (i >= path.length) break;
        const next = path[i];
        const yaw = Math.atan2(next[0] + 0.5 - s.at[0], -(next[2] + 0.5 - s.at[2]));
        // A sharp turn on the spot: at full speed it would circle the next cell for ever.
        const sharp = Math.cos(yaw - s.yaw) < 0.7;
        if (sharp) await this.key('W', false);
        await this.turn(yaw, -0.25, s);
        if (sharp) await this.key('W', true);
        const up = path.slice(i, i + 2).some((c) => c[1] > s.at[1] + 0.3);
        if (up && !this.held.has(' ')) await this.key(' ', true);
        else if (!up && this.held.has(' ')) await this.key(' ', false);
        await wait(25);
        if (Math.hypot(s.at[0] - last[0], s.at[2] - last[2]) > 0.05) [last, moved] = [[...s.at], Date.now()];
        if ((blocked = Date.now() - moved > 900)) break;
      }
      await this.letGo();
      await wait(120);
      s = await this.see();
      if (i >= path.length && there) return true;
      if (blocked && ++stuck > 5) return false;
      if (blocked) { // step back and look again
        await this.press('S', 250);
        s = await this.see();
      }
      if (i >= path.length && !there) return false;
    }
    await this.letGo();
    return false;
  }

  /** Stands where `point` can be hit and aims at it until `hit(aimed cell)` holds. Returns what is seen then, or null. */
  async reach(point, hit, stand = 2.6) {
    const cell = point.map(Math.floor);
    for (const [dx, dz, r] of [[0, 0, stand], [0, 2, 0.8], [2, 0, 0.8], [0, -2, 0.8], [-2, 0, 0.8], [2, 2, 0.8], [-2, 2, 0.8], [2, -2, 0.8], [-2, -2, 0.8], [0, 1, 0.6], [1, 0, 0.6], [0, -1, 0.6], [-1, 0, 0.6]]) {
      if (!(await this.walkTo([cell[0] + dx, cell[1], cell[2] + dz], r, 60)) && r !== stand) continue;
      const s = await this.aim(point);
      if (s.aim && hit(s.aim, s)) return s;
    }
    return null;
  }
}
