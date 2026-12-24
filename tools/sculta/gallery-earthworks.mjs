// Section 2 earthworks gallery: Quarry Mk1-Mk3 digging real pits side by side, a terraced and a hillside cut, and every
// Mk paused in all four headings. East of them foresters at work in woods of their own (Mk1 in all four headings), hoist
// winches round one deep shaft and at another, and silos from empty to full.
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {initSync, Game} from '../../web/src/wasm/engine.js';

export const earthworksGallery = 'artifacts/sculta/TekBloom-Earthworks.ocworld';
export const earthworksFamilies = ['quarry', 'forester', 'hoist_winch', 'silo'];
export const Y = 141;
/** Working quarries `[x, z, tier]`, facing -z; paused ones `[x, z, tier, facing]`. */
export const working = [0, 1, 2].map((tier) => [-12 + tier * 12, 10, tier]);
export const paused = [0, 1, 2].flatMap((tier) => [0, 1, 2, 3].map((dir) => [-15 + dir * 10, -12 - tier * 10, tier, dir]));

/** Foresters `[x, z, tier, facing]`, their patches on the side they face. */
export const foresters = [[75, -26, 0, 0], [81, -20, 0, 1], [75, -14, 0, 2], [69, -20, 0, 3], [96, 16, 1, 0], [122, 16, 2, 0]];
/** Winches `[x, z, facing]` round the shaft `shafts[0]`, and one beside `shafts[1]`; a shaft's top cell is at Y. */
export const shafts = [[64, 16], [74, 16]];
export const SHAFT_DEEP = 40;
export const winches = [[64, 15, 0], [65, 16, 1], [64, 17, 2], [63, 16, 3], [73, 16, 2]];
/** Silos `[x, z, facing, share full]`. */
export const silos = [0, 1, 2, 3].map((k) => [60 + k * 5, 4, (k + 2) % 4, k / 3]);

export function writeEarthworksGallery() {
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
  const [quarry, pole, gen, box, sign] = ['Quarry', 'Power Pole', 'Coal Generator', 'Storage Box', 'Sign'].map(block);
  const [forester, winch, shaft, silo] = ['Forester', 'Hoist Winch', 'Hoist Shaft', 'Silo'].map(block);
  const item = (name) => {
    const id = [...g.creative_items()].find((i) => g.item_name(i) === name);
    assert(id !== undefined, name);
    return id;
  };
  const put = (x, y, z, id, dir = 0, tier = 0) => {
    if (tier) g.place_item_at(x, y, z, g.machine_item(id, tier), dir);
    else g.place_at(x, y, z, id, dir);
    assert.equal(g.block_at(x, y, z), id, `${g.block_name(id)} at ${x},${y},${z}`);
  };
  const label = (x, z, text) => {
    put(x, Y, z, sign);
    g.edit_sign(x, Y, z, text, 0x17343b, 0xf2e6cf);
  };

  g.teleport(0.5, Y + 8, 0.5);
  step(120);
  g.fill_blocks(-24, Y, -40, 52, Y + 9, 22, block('Air'));
  g.fill_blocks(-24, Y - 14, -40, 52, Y - 2, 22, block('Stone'));
  g.fill_blocks(-24, Y - 1, -40, 52, Y - 1, 22, block('Dirt'));
  g.fill_blocks(53, Y, -44, 138, Y + 14, 26, block('Air'));
  g.fill_blocks(53, Y - SHAFT_DEEP - 1, 13, 80, Y - 3, 19, block('Stone'));
  g.fill_blocks(53, Y - 3, -44, 138, Y - 2, 26, block('Dirt'));
  g.fill_blocks(53, Y - 1, -44, 138, Y - 1, 26, block('Grass'));
  g.skip_time(((0.45 - g.time_of_day() + 1) % 1) * g.day_seconds());

  // Working: each on its own grid, digging into boxes on both sides.
  const run = (x, z, tier, size, depth, mode) => {
    put(x, Y, z, quarry, 0, tier);
    g.set_quarry(x, Y, z, size, depth, false, mode);
    for (const side of [-1, 1]) put(x + side, Y, z, box, 0, 4);
    put(x, Y, z + 3, pole, 0, 1);
    g.connect_at(x, Y, z + 3, x, Y, z);
    for (const side of [-2, 0, 2]) {
      put(x + side, Y, z + 6, gen, 0, 1);
      g.stock_at(x + side, Y, z + 6, coal, 400);
      g.connect_at(x, Y, z + 3, x + side, Y, z + 6);
    }
  };
  for (const [x, z, tier] of working) {
    run(x, z, tier, 7, 10, 0);
    label(x - 3, z + 2, `Quarry\nMk${tier + 1}`);
  }
  // A hill to cut into, and a stepped pit.
  g.fill_blocks(21, Y, -9, 27, Y + 5, -3, block('Stone'));
  run(24, -2, 1, 7, 5, 3);
  run(42, 12, 2, 13, 8, 1);

  for (const [x, z, tier, dir] of paused) {
    put(x, Y, z, quarry, dir, tier);
    g.set_quarry(x, Y, z, 3, 3, true, 0);
  }

  // Power for the machine at (x, z) from generators behind a pole at (px, pz).
  const power = (x, z, px, pz, gens) => {
    if (g.block_at(px, Y, pz) !== pole) put(px, Y, pz, pole, 0, 1);
    g.connect_at(px, Y, pz, x, Y, z);
    for (const [gx, gz] of gens) {
      put(gx, Y, gz, gen, 0, 1);
      g.stock_at(gx, Y, gz, coal, 400);
      g.connect_at(px, Y, pz, gx, Y, gz);
    }
  };
  // A young tree of the kind `wood` standing on the grass.
  const tree = (x, z, wood, high) => {
    const leaves = block(wood === 'Pine' ? 'Pine Needles' : wood ? wood + ' Leaves' : 'Leaves');
    g.fill_blocks(x - 1, Y + high - 2, z - 1, x + 1, Y + high, z + 1, leaves);
    g.fill_blocks(x, Y, z, x, Y + high - 1, z, block(wood ? wood + ' Log' : 'Log'));
  };
  const kinds = ['', 'Birch', 'Pine'];
  for (const [i, [x, z, tier, dir]] of foresters.entries()) {
    const [ax, az] = [[0, -1], [1, 0], [0, 1], [-1, 0]][dir];
    for (let ahead = 3; ahead <= 9 + tier * 3; ahead += 3) {
      for (const side of [-3 - tier, 0, 3 + tier]) tree(x + ax * ahead - az * side, z + az * ahead + ax * side, kinds[(i + ahead / 3) % 3], 5 + (ahead % 2));
    }
    put(x, Y, z, forester, dir, tier);
    g.stock_at(x, Y, z, item('Sapling'), 16);
    if (i < 4) power(x, z, 75, -20, i ? [] : [[74, -21], [76, -19]]);
    else power(x, z, x, z + 3, [[x - 2, z + 5], [x, z + 5], [x + 2, z + 5]]);
  }
  for (const [x, z] of shafts) {
    g.fill_blocks(x, Y - SHAFT_DEEP, z, x, Y, z, block('Air'));
    for (let y = Y - SHAFT_DEEP; y <= Y; y++) put(x, y, z, shaft);
  }
  for (const [x, z, dir] of winches) put(x, Y, z, winch, dir);
  power(64, 15, 67, 19, [[66, 21], [68, 21]]);
  for (const [x, z] of winches.slice(1)) g.connect_at(67, Y, 19, x, Y, z);
  // The fullest first: what it takes is a silo's whole stock.
  let holds = 0;
  for (const [x, z, dir, full] of [...silos].reverse()) {
    put(x, Y, z, silo, dir);
    if (full === 1) for (let n = 1; n > 0; holds += n) n = g.stock_at(x, Y, z, item('Iron Ingot'), 100);
    else g.stock_at(x, Y, z, item('Iron Ingot'), Math.round(full * holds));
  }
  g.run_ticks(3000);
  for (const [x, z, tier] of [...working, [24, -2, 1], [42, 12, 2]]) {
    const status = g.machine_status(x, Y, z);
    assert(status.startsWith('Digging'), `Quarry Mk${tier + 1} at ${x},${z}: ${status}`);
  }
  for (const [x, z, tier] of foresters) {
    const status = g.machine_status(x, Y, z);
    assert(!/power|uneven|way/i.test(status), `Forester Mk${tier + 1} at ${x},${z}: ${status}`);
  }
  for (const [x, z] of winches) assert(g.machine_status(x, Y, z).startsWith('Shaft running'), `Winch at ${x},${z}`);
  g.toggle_fly();
  g.teleport(0.5, Y + 6.5, 20.5);
  g.set_look(0, -0.42);
  step(20);
  mkdirSync('artifacts/sculta', {recursive: true});
  writeFileSync(earthworksGallery, gzipSync(g.save()));
  console.log('Saved', earthworksGallery);
  g.free();
}
