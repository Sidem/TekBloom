// A gallery for the families named on the command line. Every tier, four rotations, an idle row and a
// working row. Belts are a 3-cell run (the working ones fed with iron). Machines get power; the working
// row is stocked and the idle row is not. A research center forces a research world, because a creative
// world has already finished the tree and its shutters stay shut.
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {initSync, Game} from '../../web/src/wasm/engine.js';
import {families} from './registry.mjs';

const STEP = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const GAP = 6;
// A coal generator supplies 60 kW and a Mk1 pole reaches 5. Three of them cover the hungriest current tier (160 kW).
const GENERATORS = 3;

function namesFromArgv(argv) {
  const eq = argv.find((a) => a.startsWith('--families='));
  const at = argv.indexOf('--families');
  const raw = eq ? eq.slice('--families='.length) : at >= 0 ? argv[at + 1] : '';
  const names = (raw && !raw.startsWith('--') ? raw : '').split(',').map((s) => s.trim()).filter(Boolean);
  assert(names.length, '--families needs names, for example belt,smelter');
  return names;
}

export async function writeFamilyGallery() {
  const names = namesFromArgv(process.argv);
  const selected = names.map((name) => {
    const family = families.find((f) => f.name === name);
    assert(family, 'No Sculta family ' + name + ' (' + families.map((f) => f.name).join(', ') + ')');
    assert(!['LIFT','UNDERPASS_IN'].includes(family.block),'Use --belt-shapes for paired or stacked conveyors');
    assert(!['SPLITTER','MERGER','FILTER','BELT_EJECTOR'].includes(family.block),'Use --routers for working routing assemblies');
    assert(!['POWER_BELT','COAL_MINER','MINER','STORAGE'].includes(family.block),'Use --starter for Power Belt, Miners and Storage Boxes');
    assert(!['POLE','CABLE','GENERATOR','LAB','CONSTRUCTOR'].includes(family.block),'Use --starter-power for Pole, Cable, Coal Generator, Research Lab and Constructor');
    assert(!['TORCH','SIGN','STOVE','BED'].includes(family.block),'Use --camp for Torch, Sign, Camp Stove and Bed');
    assert(!['BLAST_FURNACE','CRUSHER','WASHER','BOILER','TURBINE'].includes(family.block),'Use --industry for Blast Furnace, Crusher, Ore Washer, Boiler and Steam Turbine');
    return family;
  });
  const research = process.argv.includes('--research') || selected.some((f) => f.block === 'RESEARCH_CENTER');
  initSync({module: readFileSync(new URL('../../web/src/wasm/engine_bg.wasm', import.meta.url))});
  const g = research ? new Game(42, 4) : Game.new_creative(42, 4);
  const y = 141;
  for (let i = 0; i < 10000 && !g.ready(); i++) {
    g.update(1 / 60);
    g.begin_work();
    while (g.work_step()) {}
    while (g.next_event()) {}
  }
  assert(g.ready(), 'World did not load');
  const blockId = (name) => {
    for (let i = 0; i < g.block_count(); i++) if (g.block_name(i).toLowerCase() === name.toLowerCase()) return i;
    throw Error('Block ' + name);
  };
  const catalog = Game.new_creative(42, 4);
  const items = [...catalog.creative_items()];
  const itemId = (name) => {
    const id = items.find((i) => g.item_name(i).toLowerCase() === name.toLowerCase());
    assert(id !== undefined, 'Missing item ' + name);
    return id;
  };
  const coal = itemId('Charcoal');
  const iron = itemId('Iron Ingot');
  let topic;
  if (research) {
    topic = Array.from({length: g.tech_count()}, (_, i) => i).find((i) => g.tech_name(i) === 'Space Elevator');
    assert(topic !== undefined && g.prepare_scene_research(topic), 'Cannot prepare live research topic');
  }

  const spots = [];
  let z = 0;
  for (const family of selected) {
    for (let tier = 0; tier < family.tiers; tier++) {
      for (const working of [true, false]) {
        for (let dir = 0; dir < 4; dir++) spots.push({family, tier, dir, working, x: dir * GAP, z});
        z += GAP;
      }
    }
    z += GAP;
  }
  // block_at only reads a loaded chunk. Past the spawn view an anchor on the next chunk looks like air
  // even though its footprint was written. Stand in the middle so the whole strip streams in first.
  g.teleport(GAP * 1.5 + 0.5, y + 8, z / 2);
  for (let i = 0; i < 20000; i++) {
    g.update(1 / 60);
    g.begin_work();
    while (g.work_step()) {}
    while (g.next_event()) {}
    if (i > 0 && g.chunks_pending() === 0) break;
    if (i === 19999) throw Error('Gallery chunks did not stream in');
  }
  // Hills still stand at this height, and a footprint refuses any cell that is not air.
  g.fill_blocks(-6, y, -6, 3 * GAP + 12, y + 3, z + 8, blockId('Air'));
  g.fill_blocks(-6, y - 1, -6, 3 * GAP + 12, y - 1, z + 8, blockId('Concrete'));
  g.skip_time(((0.45 - g.time_of_day() + 1) % 1) * g.day_seconds());

  const machines = [];
  const beltSources = [];
  for (const spot of spots) {
    const {family, tier, dir, working, x} = spot;
    const bid = blockId(family.label);
    const placed = g.machine_item(bid, tier);
    assert(placed > 0, family.label + ' has no Mk' + (tier + 1));
    const [dx, dz] = STEP[dir];
    if (family.block === 'BELT') {
      for (let k = -1; k <= 1; k++) {
        g.place_item_at(x + dx * k, y, spot.z + dz * k, placed, dir);
        assert.equal(g.block_at(x + dx * k, y, spot.z + dz * k), bid, family.label);
      }
      if (working) {
        for (const k of [-2, 2]) g.place_at(x + dx * k, y, spot.z + dz * k, blockId('Storage Box'), 0);
        beltSources.push([x - 2 * dx, spot.z - 2 * dz]);
      }
    } else {
      g.place_item_at(x, y, spot.z, placed, dir);
      assert.equal(g.block_at(x, y, spot.z), bid, family.label + ' at ' + x + ',' + spot.z);
      assert(g.machine_name(x, y, spot.z).includes('Mk' + (tier + 1)), g.machine_name(x, y, spot.z));
      g.place_at(x + 4, y, spot.z, blockId('Power Pole'), 0);
      g.connect_at(x + 4, y, spot.z, x, y, spot.z);
      for (let i = 0; i < GENERATORS; i++) {
        g.place_at(x + 4, y, spot.z + 2 + i, blockId('Coal Generator'), 0);
        g.stock_at(x + 4, y, spot.z + 2 + i, coal, 100);
        g.connect_at(x + 4, y, spot.z, x + 4, y, spot.z + 2 + i);
      }
      const recipes = g.machine_recipes(bid);
      if (family.block !== 'RESEARCH_CENTER' && recipes.length) g.set_machine_recipe(x, y, spot.z, recipes[0]);
      machines.push(spot);
    }
    g.place_at(x, y + 2, spot.z, blockId('Sign'), 0);
    const row = working ? 'working' : 'idle';
    g.edit_sign(x, y + 2, spot.z, family.label + '\nMk' + (tier + 1) + '\n' + row + '\n' + 'NESW'[dir], 0x17343b, 0xf2e6cf);
  }
  for (const [sx, sz] of beltSources) g.stock_at(sx, y, sz, iron, 1000);
  // Choosing a recipe is an action, so it applies on the next tick. A chosen-recipe machine refuses inputs until then.
  g.run_ticks(1);
  for (const spot of machines) {
    if (!spot.working || spot.family.block === 'RESEARCH_CENTER') continue;
    const recipes = g.machine_recipes(blockId(spot.family.label));
    if (!recipes.length) continue;
    const inputs = g.machine_recipe_inputs(recipes[0]);
    for (let i = 0; i < inputs.length; i += 2) g.stock_at(spot.x, y, spot.z, inputs[i], 1000);
  }
  if (research) {
    for (const spot of machines) {
      if (spot.working && spot.family.block === 'RESEARCH_CENTER') {
        for (const id of g.tech_packs(topic)) g.stock_at(spot.x, y, spot.z, id, 1000);
      }
    }
  }
  if (!research) g.toggle_fly();
  g.teleport(GAP * 1.5 + 0.5, y + 8, z + 6);
  g.set_look(0, -0.55);
  g.run_ticks(20);
  for (const spot of machines) {
    if (!spot.working) continue;
    if (g.machine_status(spot.x, y, spot.z).toLowerCase().includes('fuel')) g.stock_at(spot.x, y, spot.z, coal, 1000);
  }
  g.run_ticks(30);
  // The tick a batch finishes has no batch yet, so the readout falls through to the idle line for that one tick.
  const running = (s) => /^(smelting|assembling|researching)\b/i.test(s);
  for (let i = 0; i < 12; i++) {
    if (machines.every((m) => !m.working || running(g.machine_status(m.x, y, m.z)))) break;
    g.run_ticks(1);
  }
  const head = (s) => s.split(' ')[0];
  for (const spot of machines) {
    const status = g.machine_status(spot.x, y, spot.z);
    console.log(spot.family.label, 'Mk' + (spot.tier + 1), 'NESW'[spot.dir], spot.working ? 'working' : 'idle', status);
    if (!spot.working) {
      const twin = machines.find((m) => m.working && m.family === spot.family && m.tier === spot.tier && m.dir === spot.dir);
      if (twin) assert.notEqual(head(status), head(g.machine_status(twin.x, y, twin.z)), 'idle is working: ' + status);
      continue;
    }
    assert(!/fuel|power|recipe/i.test(status), status);
  }
  const bytes = g.save();
  const back = Game.load(bytes, 4);
  for (const spot of machines) assert(back.machine_name(spot.x, y, spot.z).includes('Mk' + (spot.tier + 1)), spot.family.label);
  mkdirSync('artifacts/sculta', {recursive: true});
  const file = 'TekBloom-Family-' + names.join('-') + (research ? '-Research' : '') + '.ocworld';
  writeFileSync('artifacts/sculta/' + file, gzipSync(bytes));
  console.log('Gallery saved', file);
}
