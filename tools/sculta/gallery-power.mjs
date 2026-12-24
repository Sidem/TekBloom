// Solar and grid gallery: five solar fields, each charging its own accumulator for a different time (empty to full), one
// more accumulator cut off from its field by an open Power Breaker and feeding a winch, breakers closed, open and on a
// channel between two poles, and two Long-Distance Poles wired across the whole yard and to a pole at their feet.
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {initSync, Game} from '../../web/src/wasm/engine.js';

export const powerGallery = 'artifacts/sculta/TekBloom-Power.ocworld';
export const powerFamilies = ['solar_panel', 'accumulator', 'power_breaker', 'long_pole'];
export const Y = 141;
/** Fields by the x of their accumulator `[x, share charged]`; the last one gives. */
export const fields = [[-26, 0], [-14, 0.25], [-2, 0.5], [10, 0.75], [22, 1], [34, 0.9]];
/** Breakers `[x, channel, closed]` in a row at `BREAKER_Z`. */
export const BREAKER_Z = 4;
export const breakers = [[-20, 0, true], [-8, 0, false], [4, 1, true], [16, 5, false]];
export const towers = [[-24, 18], [34, 18]];
/** Facing bit of a pole that is not wired to anything by itself (`pole::POLE_UNLINKED`). */
const UNLINKED = 0x80;
/** Ticks a full charge takes at 60 kW, with a little to spare for a sun that is not at its height. */
const FULL = 10400;

export function writePowerGallery() {
  initSync({module: readFileSync(new URL('../../web/src/wasm/engine_bg.wasm', import.meta.url))});
  const g = Game.new_creative(42, 4);
  const step = (n) => {
    for (let i = 0; i < n; i++) {
      g.update(1 / 60);
      g.begin_work();
      while (g.work_step()) {}
      while (g.next_event()) {}
      while (g.next_static_box_event()) {}
    }
  };
  for (let i = 0; i < 10000 && !g.ready(); i++) step(1);
  assert(g.ready());
  const blocks = new Map(Array.from({length: g.block_count()}, (_, i) => [g.block_name(i), i]));
  const block = (name) => {
    assert(blocks.has(name), name);
    return blocks.get(name);
  };
  const names = ['Solar Panel', 'Accumulator', 'Power Breaker', 'Long-Distance Pole', 'Power Pole', 'Hoist Winch', 'Sign'];
  const [solar, accumulator, breaker, tower, pole, winch, sign] = names.map(block);
  const put = (x, z, id, dir = 0, tier = 0) => {
    if (tier) g.place_item_at(x, Y, z, g.machine_item(id, tier), dir);
    else g.place_at(x, Y, z, id, dir);
    assert.equal(g.block_at(x, Y, z), id, `${g.block_name(id)} at ${x},${z}`);
  };
  const wire = (ax, az, bx, bz) => g.connect_at(ax, Y, az, bx, Y, bz);
  const label = (x, z, text) => {
    put(x, z, sign);
    g.edit_sign(x, Y, z, text, 0x17343b, 0xf2e6cf);
  };

  g.teleport(0.5, Y + 8, 0.5);
  step(120);
  g.fill_blocks(-34, Y, -32, 44, Y + 14, 32, block('Air'));
  g.fill_blocks(-34, Y - 3, -32, 44, Y - 2, 32, block('Dirt'));
  g.fill_blocks(-34, Y - 1, -32, 44, Y - 1, 32, block('Grass'));
  g.skip_time(((10.3 / 24 - g.time_of_day() + 1) % 1) * g.day_seconds());

  // Each field: eight panels (so 60 kW lasts past noon), a pole in reach of all, the accumulator before it.
  for (const [k, [x, share]] of fields.entries()) {
    const gives = k === fields.length - 1;
    put(x, -15, pole, UNLINKED, 3);
    for (let i = 0; i < 8; i++) {
      const [px, pz] = [x - 4 + (i % 4) * 2, -21 + Math.floor(i / 4) * 2];
      put(px, pz, solar, k % 4); // one heading a field: a heading moves a machine's cells about its anchor
      wire(x, -15, px, pz);
    }
    put(x, -11, accumulator, k % 4);
    label(x + 2, -9, `Charged\n${Math.round(share * 100)}%`);
    if (!gives) continue;
    put(x, -13, breaker);
    put(x + 4, -13, pole, UNLINKED, 1);
    put(x + 4, -10, winch);
    wire(x, -15, x, -13);
    wire(x, -13, x + 4, -13);
    wire(x + 4, -13, x, -11);
    wire(x + 4, -13, x + 4, -10);
  }
  // The fullest first, the others as their share of the time comes; the last one is on its grid from the start.
  let left = FULL;
  for (const [x, share] of fields.slice(1, -1).reverse()) {
    g.run_ticks(left - Math.round(share * FULL));
    left = Math.round(share * FULL);
    wire(x, -15, x, -11);
  }
  g.run_ticks(left);
  g.set_breaker(fields.at(-1)[0], Y, -13, 0, false);

  for (const [x, channel, closed] of breakers) {
    for (const side of [-4, 4]) put(x + side, BREAKER_Z, pole, UNLINKED, 1);
    put(x, BREAKER_Z, breaker);
    for (const side of [-4, 4]) wire(x, BREAKER_Z, x + side, BREAKER_Z);
    g.set_breaker(x, Y, BREAKER_Z, channel, closed);
  }

  for (const [x, z] of towers) {
    put(x, z, tower);
    put(x + 6, z + 5, pole, UNLINKED, 2);
    g.run_ticks(2);
    wire(x, z, x + 6, z + 5);
  }
  wire(...towers[0], ...towers[1]);
  g.run_ticks(5);

  for (const [x, share] of fields) {
    const status = g.machine_status(x, Y, -11), kj = Number(/Charge (\d+)/.exec(status)?.[1]);
    assert(Math.abs(kj / 10000 - (share === 0.9 ? 1 : share)) < 0.12, `Accumulator at ${x}: ${status}`);
  }
  assert(/giving 20 kW/.test(g.machine_status(fields.at(-1)[0], Y, -11)), 'The last accumulator feeds its winch');
  assert.equal(g.breaker_state(breakers[1][0], Y, BREAKER_Z)[0], 0, 'an open breaker');
  g.toggle_fly();
  g.teleport(4.5, Y + 8, 14.5);
  g.set_look(0, -0.4);
  step(20);
  mkdirSync('artifacts/sculta', {recursive: true});
  writeFileSync(powerGallery, gzipSync(g.save()));
  console.log('Saved', powerGallery);
  g.free();
}
