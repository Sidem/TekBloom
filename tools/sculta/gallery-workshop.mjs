// Workshop gallery: Upgraders raising a pole, a smelter and a drone port, one without power and one without a recipe;
// Recyclers eating, full and without power; Glass Kilns melting five colours, firing clay, without fuel and empty; and
// every one of the three idle in all four headings.
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {initSync, Game} from '../../web/src/wasm/engine.js';

export const workshopGallery = 'artifacts/sculta/TekBloom-Workshop.ocworld';
export const workshopFamilies = ['upgrader', 'recycler', 'glass_kiln'];
export const Y = 141;
/** Upgraders `[x, makes, power]` at z 18; an empty `makes` has no recipe chosen. */
export const UPGRADER_Z = 18;
export const upgraders = [[-20, 'Power Pole Mk4', true], [-10, 'Smelter Mk5', true], [0, 'Drone Port Mk4', true], [10, 'Power Pole Mk4', false], [20, '', true]];
/** Recyclers `[x, food, state]` at z 2. */
export const RECYCLER_Z = 2;
export const recyclers = [[-20, 'Gear', 'working'], [-10, 'Stone Bricks', 'working'], [0, 'Iron Plate', 'power'], [10, 'Drone Port Mk5', 'full'], [20, '', 'empty']];
/** Glass Kilns `[x, inputs, state]` at z -14. */
export const KILN_Z = -14;
export const kilns = [
  [-21, ['Glass', 'Red Pigment'], 'glass'], [-15, ['Sand', 'Green Pigment'], 'glass'], [-9, ['Glass', 'Blue Pigment'], 'glass'],
  [-3, ['Sand', 'Yellow Pigment'], 'glass'], [3, ['Glass', 'White Pigment'], 'glass'], [9, ['Clay'], 'firing'], [15, ['Glass', 'Red Pigment'], 'fuel'], [21, [], 'empty'],
];
/** Idle machines, one a heading: `[block, x, z, dir]`. */
export const headings = [0, 1, 2, 3].flatMap((dir) => [['Upgrader', 30, -12 + dir * 8, dir], ['Recycler', 36, -12 + dir * 8, dir], ['Glass Kiln', -30, -12 + dir * 4, dir]]);
const UNLINKED = 0x80;
/** Belt headings: towards -z, +x and -x. */
const [AWAY, EAST, WEST] = [0, 1, 3];

/** Fills every working machine again, so it works on for a while. */
export function feed(g) {
  const items = new Map([...g.creative_items()].map((i) => [g.item_name(i), i]));
  const id = (name) => {
    assert(items.has(name), name);
    return items.get(name);
  };
  const upgrader = Array.from({length: g.block_count()}, (_, i) => i).find((i) => g.block_name(i) === 'Upgrader');
  for (const [x, makes] of upgraders) {
    if (!makes) continue;
    const row = [...g.machine_recipes(upgrader)].find((r) => g.item_name(g.machine_recipe_output(r)[0]) === makes);
    assert(row !== undefined, makes);
    const inputs = g.machine_recipe_inputs(row);
    for (let k = 0; k < inputs.length; k += 2) g.stock_at(x, Y, UPGRADER_Z, inputs[k], inputs[k + 1] * 20);
  }
  for (const [x, food] of recyclers) if (food) for (let k = 0; k < 6; k++) g.stock_at(x, Y, RECYCLER_Z, id(food), 200);
  for (const [x, inputs, state] of kilns) {
    for (const name of inputs) g.stock_at(x, Y, KILN_Z, id(name), 64);
    if (state !== 'fuel' && inputs.length) g.stock_at(x, Y, KILN_Z, id('Charcoal'), 64);
  }
}

export function writeWorkshopGallery() {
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
  const item = (name) => [...g.creative_items()].find((i) => g.item_name(i) === name);
  const coal = item('Charcoal');
  const put = (x, z, name, dir = 0, tier = 0) => {
    if (tier) g.place_item_at(x, Y, z, g.machine_item(block(name), tier), dir);
    else g.place_at(x, Y, z, block(name), dir);
    assert.equal(g.block_at(x, Y, z), block(name), `${name} at ${x},${z}`);
  };
  const wire = (ax, az, bx, bz) => g.connect_at(ax, Y, az, bx, Y, bz);
  /** A pole behind the machine at (x, z) with `n` generators on it. */
  const power = (x, z, n) => {
    put(x - 3, z - 4, 'Power Pole', UNLINKED, 2);
    wire(x - 3, z - 4, x, z);
    for (let k = 0; k < n; k++) {
      put(x - 2 + k, z - 5, 'Coal Generator');
      g.stock_at(x - 2 + k, Y, z - 5, coal, 400);
      wire(x - 3, z - 4, x - 2 + k, z - 5);
    }
  };

  g.teleport(0.5, Y + 8, 0.5);
  step(120);
  g.fill_blocks(-40, Y, -32, 42, Y + 14, 46, block('Air'));
  g.fill_blocks(-40, Y - 3, -32, 42, Y - 2, 46, block('Dirt'));
  g.fill_blocks(-40, Y - 1, -32, 42, Y - 1, 46, block('Grass'));
  g.skip_time(((10.3 / 24 - g.time_of_day() + 1) % 1) * g.day_seconds());

  for (const [x, , state] of recyclers) {
    put(x, RECYCLER_Z, 'Recycler');
    if (state !== 'power') power(x, RECYCLER_Z, 4);
  }
  // Dear food fills the tray of the one that is to be full, before the others start.
  const [fullX, dear] = recyclers.find((r) => r[2] === 'full');
  for (let k = 0; k < 60 && !/full/i.test(g.machine_status(fullX, Y, RECYCLER_Z)); k++) {
    g.stock_at(fullX, Y, RECYCLER_Z, item(dear), 20);
    g.run_ticks(120);
  }
  for (const [x, makes, on] of upgraders) {
    put(x, UPGRADER_Z, 'Upgrader');
    if (on) power(x, UPGRADER_Z, 2);
    const row = [...g.machine_recipes(block('Upgrader'))].find((r) => g.item_name(g.machine_recipe_output(r)[0]) === makes);
    if (makes) g.set_machine_recipe(x, Y, UPGRADER_Z, row);
  }
  // A belt behind each kiln takes its goods to a box and one on each side brings an input from one, so it burns on.
  for (const [x, inputs] of kilns) {
    put(x, KILN_Z, 'Glass Kiln');
    put(x, KILN_Z - 1, 'Conveyor Belt', AWAY, 3);
    put(x, KILN_Z - 2, 'Storage Box');
    for (const [k, name] of inputs.entries()) {
      const side = k ? 1 : -1;
      put(x + side * 2, KILN_Z, 'Storage Box');
      put(x + side, KILN_Z, 'Conveyor Belt', k ? WEST : EAST);
      for (let n = 0; n < 12; n++) g.stock_at(x + side * 2, Y, KILN_Z, item(name), 64);
    }
  }
  for (const [name, x, z, dir] of headings) put(x, z, name, dir);
  g.run_ticks(5);
  feed(g);
  g.run_ticks(3000);
  feed(g);
  g.run_ticks(200);
  checkWorkshop(g);
  g.toggle_fly();
  g.teleport(0.5, Y + 9, 30.5);
  g.set_look(0, -0.4);
  step(20);
  mkdirSync('artifacts/sculta', {recursive: true});
  writeFileSync(workshopGallery, gzipSync(g.save()));
  console.log('Saved', workshopGallery);
  g.free();
}

/** Every machine is doing what its row says. */
export function checkWorkshop(g) {
  const status = (x, z) => g.machine_status(x, Y, z);
  for (const [x, makes, on] of upgraders) assert.match(status(x, UPGRADER_Z), !makes ? /recipe|choose/i : on ? /Upgrading/ : /power|pole/i);
  const eats = {working: /^Recycling/, power: /power|pole/i, full: /full/i, empty: /Waiting/};
  for (const [x, , state] of recyclers) assert.match(status(x, RECYCLER_Z), eats[state], `recycler at ${x}`);
  const burns = {glass: /Melting/, firing: /Melting|Firing/, fuel: /fuel/i, empty: /Waiting/};
  for (const [x, , state] of kilns) assert.match(status(x, KILN_Z), burns[state], `kiln at ${x}`);
}
