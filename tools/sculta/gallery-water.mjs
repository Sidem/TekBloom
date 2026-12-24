// Section 2 water gallery: three live loops (Pump Mk1-Mk3 lifting a pool to an outlet whose fall turns a Water Wheel),
// then idle rows: pumps, outlets and wheels in every heading, and pipework in all three fluids (water, steam on a
// boiler's outlet, and the red-collared fault of an outlet on that same steam line).
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {initSync, Game} from '../../web/src/wasm/engine.js';

export const waterGallery = 'artifacts/sculta/TekBloom-Water.ocworld';
export const waterFamilies = ['pump', 'pipe', 'outlet', 'water_wheel'];
export const Y = 141;
export const waterCentre = [5.5, Y + 8, 4.5];

export function writeWaterGallery() {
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
  const coal = [...g.creative_items()].find((i) => g.item_name(i) === 'Charcoal');
  const [pump, pipe, outlet, wheel, pole, gen, boiler, sign] =
    ['Pump', 'Pipe', 'Outlet', 'Water Wheel', 'Power Pole', 'Coal Generator', 'Boiler', 'Sign'].map(block);
  const put = (x, y, z, id, dir = 0, tier = 0) => {
    if (tier) g.place_item_at(x, y, z, g.machine_item(id, tier), dir);
    else g.place_at(x, y, z, id, dir);
    assert.equal(g.block_at(x, y, z), id, `${g.block_name(id)} at ${x},${y},${z}`);
  };
  const label = (x, z, text) => {
    put(x, Y, z, sign);
    g.edit_sign(x, Y, z, text, 0x17343b, 0xf2e6cf);
  };

  g.teleport(...waterCentre);
  step(120);
  g.fill_blocks(-18, Y, -14, 32, Y + 9, 24, block('Air'));
  g.fill_blocks(-18, Y - 3, -14, 32, Y - 1, 24, block('Concrete'));
  g.skip_time(((0.45 - g.time_of_day() + 1) % 1) * g.day_seconds());

  // Live loops: pool under the floor, pump on it, riser, outlet pouring back down the wheel's side at x0.
  const loops = [0, 1, 2].map((tier) => ({tier, x0: -12 + tier * 10}));
  for (const {tier, x0} of loops) {
    g.fill_blocks(x0 - 1, Y - 2, -3, x0 + 4, Y - 1, 1, block('Water'));
    put(x0, Y, -2, pump, 0, tier);
    for (let y = Y + 1; y <= Y + 3; y++) put(x0, y, -2, pipe);
    put(x0, Y + 3, -1, outlet, 2);
    // Water falls down the left side of the first two wheels and the right side of the last, which faces about.
    const about = tier === 2;
    put(about ? x0 + 3 : x0 + 1, Y, 0, wheel, about ? 2 : 0);
    put(x0 + 2, Y, -5, pole, 0, 1);
    for (const gx of [x0 + 1, x0 + 3]) {
      put(gx, Y, -7, gen, 0, 1);
      g.stock_at(gx, Y, -7, coal, 400);
      g.connect_at(x0 + 2, Y, -5, gx, Y, -7);
    }
    g.connect_at(x0 + 2, Y, -5, x0, Y, -2);
    g.connect_at(x0 + 2, Y, -5, about ? x0 + 3 : x0 + 1, Y, 0);
    label(x0 - 2, 3, `Pump Mk${tier + 1}\nand wheel`);
  }

  // Idle rows.
  for (let tier = 0; tier < 3; tier++) put(-14 + tier * 2, Y, 8, pump, 0, tier);
  for (let dir = 0; dir < 4; dir++) {
    put(-5 + dir * 3, Y, 8, outlet, dir);
    put(-12 + dir * 8, Y, 18, wheel, dir);
  }
  label(-14, 10, 'Pump\nMk1-Mk3');
  label(-5, 10, 'Outlet');
  label(-12, 21, 'Water\nWheel');

  // Pipework: a six-way junction with a run on every arm, then steam, then steam with an outlet on it (a fault).
  for (let d = -2; d <= 2; d++) {
    put(12 + d, Y + 2, 8, pipe, 1);
    if (d) put(12, Y + 2 + d, 8, pipe);
    if (d) put(12, Y + 2, 8 + d, pipe);
  }
  for (const [x, faulty] of [[18, false], [25, true]]) {
    put(x, Y, 6, boiler);
    for (const [dx, dz] of [[0, 1], [0, 2], [0, 3], [1, 3], [2, 3]]) put(x + dx, Y, 6 + dz, pipe);
    if (faulty) put(x + 3, Y, 9, outlet, 1);
  }
  label(12, 12, 'Pipe');
  label(18, 12, 'Steam');
  label(25, 12, 'Mixed\n(fault)');

  // A pumped fall comes in pulses the wheel coasts through: over ten seconds each must be driven a fair share, and the
  // world is saved while the slowest is.
  const driven = [0, 0, 0];
  const falling = () => loops.map(({tier, x0}) => g.machine_status(tier === 2 ? x0 + 3 : x0 + 1, Y, 0).startsWith('Falling'));
  g.run_ticks(300);
  for (let i = 0; i < 100; i++) {
    g.run_ticks(6);
    falling().forEach((on, k) => (driven[k] += on));
  }
  console.log('Wheels driven, % of samples:', driven);
  driven.forEach((n, k) => assert(n >= 20, `Pump Mk${k + 1}'s wheel stands still (${n}%)`));
  for (let i = 0; i < 200 && !falling()[0]; i++) g.run_ticks(1);
  g.toggle_fly();
  g.teleport(4.5, Y + 7, 26);
  g.set_look(0, -0.3);
  step(20);
  mkdirSync('artifacts/sculta', {recursive: true});
  writeFileSync(waterGallery, gzipSync(g.save()));
  console.log('Saved', waterGallery);
  g.free();
}
