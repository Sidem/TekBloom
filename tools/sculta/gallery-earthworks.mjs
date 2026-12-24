// Section 2 earthworks gallery: Quarry Mk1-Mk3 digging real pits side by side, a terraced and a hillside cut, and every
// Mk paused in all four headings. The hoist winch, forester and silo join here as they are authored.
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {initSync, Game} from '../../web/src/wasm/engine.js';

export const earthworksGallery = 'artifacts/sculta/TekBloom-Earthworks.ocworld';
export const earthworksFamilies = ['quarry'];
export const Y = 141;
/** Working quarries `[x, z, tier]`, facing -z; paused ones `[x, z, tier, facing]`. */
export const working = [0, 1, 2].map((tier) => [-12 + tier * 12, 10, tier]);
export const paused = [0, 1, 2].flatMap((tier) => [0, 1, 2, 3].map((dir) => [-15 + dir * 10, -12 - tier * 10, tier, dir]));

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

  g.run_ticks(3000);
  for (const [x, z, tier] of [...working, [24, -2, 1], [42, 12, 2]]) {
    const status = g.machine_status(x, Y, z);
    assert(status.startsWith('Digging'), `Quarry Mk${tier + 1} at ${x},${z}: ${status}`);
  }
  g.toggle_fly();
  g.teleport(0.5, Y + 6.5, 20.5);
  g.set_look(0, -0.42);
  step(20);
  mkdirSync('artifacts/sculta', {recursive: true});
  writeFileSync(earthworksGallery, gzipSync(g.save()));
  console.log('Saved', earthworksGallery);
  g.free();
}
