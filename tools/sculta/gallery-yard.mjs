// Yards: one world a batch of machines, each row a machine at a tier, powered and fed so that it really works, some left
// without power. `npm run art:gallery -- --yard=<name>` writes artifacts/sculta/TekBloom-Yard-<name>.ocworld and fails when a
// machine does not say what its row wants. Add a batch to `yards`; layout, poles, generators and feeding follow from it.
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {initSync, Game} from '../../web/src/wasm/engine.js';

export const Y = 141;
/**
 * A row: `name` the block, `tier` zero-based, `dir` its heading, `wide` its footprint, `kw` what it needs (0: no pole),
 * `makes` the recipe chosen by what it makes (its inputs are stocked), `feed` more item names stocked, `want` what its status must match, `set(g, x, z)` anything
 * else it needs. A Town Depot, Fishing Platform and Elevator Anchor stand only by a real shore or town: not here. `z` starts a new line of machines there.
 */
const tiers = (n, row) => Array.from({length: n}, (_, tier) => ({...row, tier}));
/** Track along x with both docks in it and a train of a locomotive and `wagons` at its start. */
const track = (at, wagons) => (g, x, z, all) => {
  g.give(all.get('Rail'), 200);
  for (const d of at) g.place_item_at(x + d, Y, z, all.get('Rail'), 64);
  [0, ...at].slice(1).forEach((d, i) => g.connect_at(x + [0, ...at][i], Y, z, x + d, Y, z));
  g.place_item_at(x + at[0], Y, z, all.get('Loading Dock'), 1);
  g.place_item_at(x + at[1], Y, z, all.get('Unloading Dock'), 1);
  g.stock_at(x + at[0], Y, z, all.get('Iron Ingot'), 400);
  g.train_at(x, Y, z, all.get('Locomotive'));
  for (let i = 0; i < wagons; i++) g.train_at(x, Y, z, all.get('Wagon'));
};

export const yards = {
  farm: [
    {z: 10, name: 'Mill', wide: 2, kw: 40, makes: 'Flour'},
    {name: 'Dairy', wide: 2, kw: 60, makes: 'Cheese'},
    {name: 'Abattoir', wide: 2, kw: 60, makes: 'Beef'},
    {name: 'Fish House', wide: 2, kw: 60, makes: 'Fish Fillet'},
    {name: 'Grain Silo', wide: 2, feed: ['Wheat']},
    {z: -6, name: 'Farm Depot', wide: 2, kw: 60},
    {name: 'Grow Light', wide: 1, kw: 20},
    {name: 'Greenhouse Heater', wide: 1, kw: 60},
    {name: 'Sprinkler', wide: 1},
    {name: 'Pasture Gate', wide: 1},
    {name: 'Camp Stove', wide: 1, makes: 'Packed Meal'},
  ],
  town: [
    {z: 12, name: 'Swarm Hub', wide: 2, kw: 60},
    {name: 'Belt Ejector', wide: 1, kw: 20},
    {name: 'Silo', wide: 2, feed: ['Iron Ingot']},
    {z: -4, name: 'Rail', dir: 64, wide: 30, set: track([14, 20, 30], 3)},
  ],
  plant: [
    {z: 26, name: 'Refinery', wide: 3, kw: 180, makes: 'Naphtha Barrel'},
    {name: 'Refinery', tier: 2, wide: 3, kw: 300, makes: 'Naphtha Barrel'},
    ...tiers(3, {name: 'Cracker', wide: 2, kw: 240, makes: 'Ethylene Barrel'}),
    {z: 12, name: 'Chemical Plant', wide: 3, kw: 180, makes: 'Plastic'},
    {name: 'Chemical Plant', tier: 2, wide: 3, kw: 300, makes: 'Acid Barrel'},
    {name: 'Electrolyser', wide: 2, kw: 300, makes: 'Hydrogen Barrel'},
    ...tiers(3, {name: 'Electrolytic Cell', wide: 3, kw: 300, makes: 'Aluminium Ingot'}),
    {z: -2, name: 'Gas Plant', wide: 3, kw: 240, makes: 'Methane Barrel'},
    {name: 'Steam Reformer', wide: 2, kw: 240, makes: 'Hydrogen Barrel'},
    {name: 'Centrifuge', wide: 2, kw: 300, makes: 'Fuel Cell'},
    ...tiers(3, {name: 'Arc Furnace', wide: 2, kw: 300, makes: 'Silicon'}),
    {z: -18, name: 'Gas Well', wide: 2},
    {name: 'Wellhead Separator', wide: 3},
    {name: 'Gas Turbine', wide: 3, feed: ['Methane Barrel']},
    {name: 'Diesel Generator', wide: 2, feed: ['Diesel Barrel']},
    {name: 'Nuclear Reactor', wide: 3, feed: ['Fuel Cell', 'Pure Water Barrel']},
    {name: 'Cooling Tower', wide: 3},
    {name: 'Boiler', wide: 2, feed: ['Charcoal']},
    {name: 'Steam Turbine', wide: 3},
    ...tiers(2, {name: 'Pumpjack', wide: 2}),
  ],
  tech: [
    {z: 26, name: 'Chip Fab', wide: 4, kw: 480, makes: 'Wafer'},
    {name: 'AI Lab', wide: 2, kw: 300},
    {name: 'Optimizer', wide: 2, kw: 120},
    {name: 'Datacenter', wide: 4, kw: 480},
    {name: 'Ground Station', wide: 3, kw: 120},
    {z: 10, name: 'Fibre Node', wide: 1},
    {name: 'Data Receiver', wide: 1, kw: 20},
    {name: 'Laser Emitter', wide: 1, kw: 60},
    {name: 'Laser Mirror', wide: 1},
    {name: 'Laser Receiver', wide: 1},
    {name: 'Pod Launcher', wide: 3, kw: 120},
    {name: 'Landing Pad', wide: 3},
    {name: 'Rectenna', wide: 5},
    {z: -8, name: 'Assembler', wide: 2, kw: 120, makes: 'Motor'},
    {name: 'Assembler', tier: 2, wide: 2, kw: 240, makes: 'Circuit'},
    {name: 'Assembler', tier: 4, wide: 2, kw: 300, makes: 'Processor'},
    ...tiers(3, {name: 'Crusher', wide: 1, kw: 120, makes: 'Crushed Iron'}),
    {name: 'Research Center', wide: 2, kw: 240},
    {name: 'Research Center', tier: 4, wide: 2, kw: 300},
    {name: 'Drone Port', tier: 4, wide: 2, kw: 60, feed: ['Drone']},
    {z: -26, name: 'Launch Site', wide: 7, kw: 300, feed: ['Science Satellite']},
  ],
  instruments: [
    {z: 10, name: 'Weather Station', wide: 1, kw: 20, want: /Measuring/},
    {name: 'Weather Station', wide: 1, dir: 1, want: /power/i},
    ...[0, 1, 2].map((tier) => ({name: 'Seismic Thumper', tier, wide: 2, kw: 100, want: /Seismic/})),
    {name: 'Seismic Thumper', tier: 1, dir: 1, wide: 2, want: /power/i},
    ...[0, 1, 2, 3].map((dir) => ({name: 'Street Lamp', dir, wide: 1})),
    {z: -8, name: 'Site Grader', wide: 3, kw: 60, want: /./, set: (g, x, z) => {
      g.fill_blocks(x - 5, Y, z - 14, x + 5, Y + 2, z - 6, 3);
      g.set_grader(x, Y, z, false, new Uint16Array(0), 11, 12, 0);
    }},
  ],
};

export const items = (g) => new Map([...g.creative_items()].map((i) => [g.item_name(i), i]));
const file = (name) => `artifacts/sculta/TekBloom-Yard-${name}.ocworld`;

/** The rows of a yard with their places filled in. */
export function placed(name) {
  let x = 0, z = 0;
  const lines = [];
  for (const row of yards[name]) {
    if (row.z !== undefined) { z = row.z; x = 0; lines.push([]); }
    lines.at(-1).push({...row, x, z, tier: row.tier ?? 0, dir: row.dir ?? 0});
    x += row.wide + (row.kw ? 5 : 3);
  }
  // Each line centred on x 0.
  return lines.flatMap((line) => { const mid = Math.round(line.at(-1).x / 2); return line.map((r) => ({...r, x: r.x - mid})); });
}

/** What a row's machine is stocked with: `feed`, and what its recipe takes. */
function stockOf(g, r, recipe) {
  const all = items(g);
  for (const f of r.feed ?? []) assert(all.has(f), f);
  const inputs = recipe === undefined ? [] : [...g.machine_recipe_inputs(recipe)].filter((_, i) => i % 2 === 0);
  return [...(r.feed ?? []).map((f) => all.get(f)), ...inputs];
}

/** The recipe of `block` that makes the row's `makes`. */
const recipeOf = (g, r, block) => [...g.machine_recipes(block)].find((i) => g.item_name(g.machine_recipe_output(i)[0]) === r.makes);

/** Fills every fed machine again. */
export function feedYard(g, name) {
  const blocks = new Map(Array.from({length: g.block_count()}, (_, i) => [g.block_name(i), i]));
  for (const r of placed(name)) {
    const recipe = r.makes ? recipeOf(g, r, blocks.get(r.name)) : undefined;
    for (const item of stockOf(g, r, recipe)) g.stock_at(r.x, Y, r.z, item, 200);
  }
}

export function writeYard(name) {
  assert(yards[name], `no yard ${name}: ${Object.keys(yards)}`);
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
  const block = (n) => { assert(blocks.has(n), n); return blocks.get(n); };
  const all = items(g), rows = placed(name);
  const put = (x, z, n, dir = 0, tier = 0) => {
    if (tier) g.place_item_at(x, Y, z, g.machine_item(block(n), tier), dir);
    else g.place_at(x, Y, z, block(n), dir);
  };
  const reach = Math.max(...rows.map((r) => Math.abs(r.x) + r.wide)) + 8;
  const [near, far] = [Math.max(...rows.map((r) => r.z)) + 24, Math.min(...rows.map((r) => r.z)) - 24];
  g.teleport(0.5, Y + 8, 0.5);
  step(120);
  g.fill_blocks(-reach, Y, far, reach, Y + 24, near, block('Air'));
  g.fill_blocks(-reach, Y - 3, far, reach, Y - 2, near, block('Dirt'));
  g.fill_blocks(-reach, Y - 1, far, reach, Y - 1, near, block('Grass'));
  g.skip_time(((10.3 / 24 - g.time_of_day() + 1) % 1) * g.day_seconds());
  for (const r of rows) {
    put(r.x, r.z, r.name, r.dir, r.tier);
    if (r.kw) {
      // The generators stand in a line behind it.
      const back = r.z - r.wide - 2, left = r.x - Math.ceil(r.wide / 2) - 2;
      put(left, back + 1, 'Power Pole', 0x80, 2);
      g.connect_at(left, Y, back + 1, r.x, Y, r.z);
      for (let k = 0; k < Math.ceil(r.kw / 60); k++) {
        put(left + k, back, 'Coal Generator');
        for (let n = 0; n < 4; n++) g.stock_at(left + k, Y, back, all.get('Charcoal'), 100);
        g.connect_at(left, Y, back + 1, left + k, Y, back);
      }
    }
    if (r.makes) {
      const recipe = recipeOf(g, r, block(r.name));
      assert(recipe !== undefined, `${r.name}: ${r.makes}`);
      g.set_machine_recipe(r.x, Y, r.z, recipe);
    }
    r.set?.(g, r.x, r.z, all);
  }
  g.run_ticks(5);
  feedYard(g, name);
  g.run_ticks(200);
  const wrong = [];
  for (const r of rows) {
    const status = g.machine_status(r.x, Y, r.z);
    console.log(`${r.name} Mk${r.tier + 1} at ${r.x},${r.z}: ${status}`);
    if (r.want && !r.want.test(status)) wrong.push(`${r.name} at ${r.x},${r.z}: ${status}`);
  }
  g.toggle_fly();
  g.teleport(0.5, Y + 9, near + 4);
  g.set_look(0, -0.4);
  step(20);
  mkdirSync('artifacts/sculta', {recursive: true});
  writeFileSync(file(name), gzipSync(g.save()));
  console.log('Saved', file(name));
  g.free();
  assert(!wrong.length, wrong.join('\n'));
}
