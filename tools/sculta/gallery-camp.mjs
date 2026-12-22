// Camp & starter fixtures gallery: Torch (floor socket + all 4 wall sconces), Sign (standing + wall-mounted
// in all 4 facings), Camp Stove (cooking with simmering lid & smoke + idle, all 4 facings), and Bed (all 4 facings).
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {initSync, Game} from '../../web/src/wasm/engine.js';

export const campGallery = 'artifacts/sculta/TekBloom-Camp.ocworld';
export const campFamilies = ['torch', 'sign', 'camp_stove', 'bed'];
export const Y = 141;
export const campCentre = [2.5, Y + 6, -4];

const DIRS = [
  [0, -1], // 0: North (-Z)
  [1, 0],  // 1: East (+X)
  [0, 1],  // 2: South (+Z)
  [-1, 0], // 3: West (-X)
];

export function writeCampGallery() {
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

  const block = (name) => {
    const id = Array.from({length: g.block_count()}, (_, i) => i).find((i) => g.block_name(i) === name);
    assert(id !== undefined, name);
    return id;
  };
  const creativeItems = [...g.creative_items()];
  const item = (name) => {
    const id = creativeItems.find((i) => g.item_name(i) === name);
    assert(id !== undefined, name);
    return id;
  };

  const air = block('Air');
  const concrete = block('Concrete');
  const floorTorch = block('Torch');
  const wallTorches = Array.from({length: g.block_count()}, (_, i) => i).filter(
    (i) => i !== floorTorch && g.block_name(i) === 'Torch',
  );
  assert.equal(wallTorches.length, 4, 'Expected 4 directional wall torch block IDs');
  const sign = block('Sign');
  const stove = block('Camp Stove');
  const bed = block('Bed');
  const bedItem = item('Bed');
  const coal = item('Charcoal');

  g.teleport(...campCentre);
  step(120);
  g.fill_blocks(-14, Y, -24, 18, Y + 5, 14, air);
  g.fill_blocks(-14, Y - 1, -24, 18, Y - 1, 14, concrete);
  g.skip_time((((0.45 - g.time_of_day() + 1) % 1) * g.day_seconds()));

  // Row 1 (z = 5): Floor Torch + all 4 cardinal Wall Torches mounted on Concrete pillars.
  g.place_at(-8, Y, 5, floorTorch, 0);
  assert.equal(g.block_at(-8, Y, 5), floorTorch);
  for (let dir = 0; dir < 4; dir++) {
    const x = -2 + dir * 4;
    const z = 5;
    const [wx, wz] = DIRS[dir];
    g.fill_blocks(x + wx, Y, z + wz, x + wx, Y + 2, z + wz, concrete);
    g.fill_blocks(x, Y + 1, z, x, Y + 1, z, wallTorches[dir]);
    assert.equal(g.block_at(x, Y + 1, z), wallTorches[dir]);
  }
  g.place_at(-8, Y, 8, sign, 0);
  g.edit_sign(-8, Y, 8, 'Torch\nFloor &\n4 Walls', 0x17343b, 0xf2e6cf);

  // Row 2 (z = 0 standing, z = -4 wall-mounted): Signs in all 4 facings.
  for (let dir = 0; dir < 4; dir++) {
    const x = -8 + dir * 5;
    g.place_at(x, Y, 0, sign, dir);
    assert.equal(g.block_at(x, Y, 0), sign);
    g.edit_sign(x, Y, 0, 'Standing\nSign ' + 'NESW'[dir], 0x17343b, 0xf2e6cf);

    // Wall-mounted sign: place solid concrete backing behind both cells along DIRS[dir].
    const wz = -4;
    const [bx, bz] = DIRS[dir];
    const [rx, rz] = DIRS[(dir + 1) % 4];
    g.fill_blocks(x + bx, Y, wz + bz, x + bx, Y + 1, wz + bz, concrete);
    g.fill_blocks(x + rx + bx, Y, wz + rz + bz, x + rx + bx, Y + 1, wz + rz + bz, concrete);
    g.place_at(x, Y, wz, sign, dir);
    assert.equal(g.block_at(x, Y, wz), sign);
    g.edit_sign(x, Y, wz, 'Wall\nSign ' + 'NESW'[dir], 0x17343b, 0xf2e6cf);
  }

  // Row 3 (z = -9 working, z = -12 idle): Camp Stove in all 4 facings.
  const stoveRecipe = g.machine_recipes(stove)[0];
  assert(stoveRecipe !== undefined, 'Camp Stove cooking recipe missing');
  const stoveInputs = [...g.machine_recipe_inputs(stoveRecipe)];
  for (let dir = 0; dir < 4; dir++) {
    const x = -8 + dir * 4;
    g.place_at(x, Y, -9, stove, dir);
    assert.equal(g.block_at(x, Y, -9), stove);
    g.set_machine_recipe(x, Y, -9, stoveRecipe);

    g.place_at(x, Y, -12, stove, dir);
    assert.equal(g.block_at(x, Y, -12), stove);
  }
  g.run_ticks(2);
  for (let dir = 0; dir < 4; dir++) {
    const x = -8 + dir * 4;
    for (let i = 0; i < stoveInputs.length; i += 2) g.stock_at(x, Y, -9, stoveInputs[i], 400);
    g.stock_at(x, Y, -9, coal, 400);
  }
  g.run_ticks(30);
  for (let dir = 0; dir < 4; dir++) {
    const x = -8 + dir * 4;
    const st = g.machine_status(x, Y, -9);
    assert(st.startsWith('Cooking'), 'Camp Stove dir ' + dir + ' not cooking: ' + st);
  }

  // Row 4 (z = -17): Bed in all 4 facings.
  for (let dir = 0; dir < 4; dir++) {
    const x = -8 + dir * 5;
    g.place_item_at(x, Y, -17, bedItem, dir);
    assert.equal(g.block_at(x, Y, -17), bed, 'Bed dir ' + dir);
  }

  g.toggle_fly();
  g.teleport(1.5, Y + 4.5, 11.5);
  g.set_look(0, -0.35);
  step(20);
  mkdirSync('artifacts/sculta', {recursive: true});
  writeFileSync(campGallery, gzipSync(g.save()));
  console.log('Saved', campGallery, 'with Torch (floor + 4 walls), Sign (standing + wall), Camp Stove (cooking + idle), and Bed');
  g.free();
}
