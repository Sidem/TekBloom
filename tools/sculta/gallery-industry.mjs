// Section 2 Batch 1 gallery: Blast Furnace Mk1-Mk5 (working + idle, all 4 headings),
// Crusher Mk1-Mk3 (working + idle, all 4 headings), Ore Washer Mk1-Mk3 (water-piped working + idle,
// all 4 headings), and a live Boiler + Steam Turbine power plant (working + all 4 headings).
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {initSync, Game} from '../../web/src/wasm/engine.js';

export const industryGallery = 'artifacts/sculta/TekBloom-Industry.ocworld';
export const industryFamilies = ['blast_furnace', 'crusher', 'ore_washer', 'boiler', 'steam_turbine'];
export const Y = 141;
export const industryCentre = [8.5, Y + 8, -10];

export function writeIndustryGallery() {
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
  const water = block('Water');
  const blast = block('Blast Furnace');
  const crusher = block('Crusher');
  const washer = block('Ore Washer');
  const boiler = block('Boiler');
  const turbine = block('Steam Turbine');
  const pump = block('Pump');
  const pipe = block('Pipe');
  const pole = block('Power Pole');
  const gen = block('Coal Generator');
  const sign = block('Sign');
  const coal = item('Charcoal');
  const crusherRecipe = g.machine_recipes(crusher)[0];
  assert(crusherRecipe !== undefined, 'Crusher recipe missing');
  const crusherInputs = [...g.machine_recipe_inputs(crusherRecipe)];
  const washerRecipe = g.machine_recipes(washer)[0];
  assert(washerRecipe !== undefined, 'Ore Washer recipe missing');
  const washerInputs = [...g.machine_recipe_inputs(washerRecipe)];

  g.teleport(...industryCentre);
  step(120);
  g.fill_blocks(-18, Y, -44, 34, Y + 6, 18, air);
  g.fill_blocks(-18, Y - 2, -44, 34, Y - 1, 18, concrete);
  g.skip_time((((0.45 - g.time_of_day() + 1) % 1) * g.day_seconds()));

  // Sunken concrete-lined water basin (Y - 1) behind the Boiler & Ore Washers for real pumped water.
  g.fill_blocks(10, Y - 1, -6, 20, Y - 1, -3, water);
  // Dedicated Mk2 bootstrap power grid (link=16, reach=7) for the two water pumps at (11,-3) and (18,-3).
  g.place_item_at(15, Y, -8, g.machine_item(pole, 1), 0);
  for (const gx of [12, 13, 14, 16, 17]) {
    g.place_at(gx, Y, -8, gen, 0);
    g.stock_at(gx, Y, -8, coal, 400);
    g.connect_at(15, Y, -8, gx, Y, -8);
  }

  // --- Section A (z = 0..10): Live Steam Plant (Boiler + Steam Turbine) + all 4 headings ---
  // Pump 1 at (11, Y, -3) over the water basin, piped to Boiler's back water inlet at (5, Y, -2).
  g.place_at(11, Y, -3, pump, 0);
  g.connect_at(15, Y, -8, 11, Y, -3);
  for (let x = 5; x <= 10; x++) g.place_at(x, Y, -2, pipe, 0);
  g.place_at(11, Y, -2, pipe, 0);

  // Working Boiler at (4, Y, 0) dir=0 (occupies x=4..5, z=-1..0; back water inlet at (5, Y, -1) -> pipe (5, Y, -2);
  // front steam outlet at (4, Y, 0) -> pipe (4, Y, 1)).
  g.place_at(4, Y, 0, boiler, 0);
  assert.equal(g.block_at(4, Y, 0), boiler);
  g.stock_at(4, Y, 0, coal, 400);
  // Steam pipe line from Boiler front outlet (4, Y, 1) to Turbine right inlet at (-1, Y, 0) via (0, Y, 0).
  for (let x = 0; x <= 4; x++) g.place_at(x, Y, 1, pipe, 0);
  g.place_at(0, Y, 0, pipe, 0);

  // Working Steam Turbine at (-3, Y, 0) dir=0 (occupies x=-3..-1, z=-1..0; right steam inlet touches (0, Y, 0)).
  g.place_at(-3, Y, 0, turbine, 0);
  assert.equal(g.block_at(-3, Y, 0), turbine);
  // Isolated Mk2 pole at (-6, Y, 3) (dist > 23 from other poles so zero auto-linking!):
  // wired ONLY to the Turbine (-3, 0) + 3 Crushers (-10, 5), (-7, 5), (-4, 5) = 180 kW load!
  g.place_item_at(-6, Y, 3, g.machine_item(pole, 1), 0);
  g.connect_at(-6, Y, 3, -3, Y, 0);

  // Idle Boilers & Steam Turbines in the other 3 headings (dir = 1, 2, 3) along z = 8 and z = 13.
  for (const [idx, dir] of [[0, 1], [1, 2], [2, 3]]) {
    g.place_at(8 + idx * 6, Y, 8, boiler, dir);
    g.place_at(-10 + idx * 7, Y, 13, turbine, dir);
  }
  g.place_at(4, Y, 4, sign, 0);
  g.edit_sign(4, Y, 4, 'Boiler &\nSteam\nTurbine', 0x17343b, 0xf2e6cf);

  // --- Section B (z = 4..6, x = -12..-4): Crusher Mk1-Mk3 (working + idle, all 4 headings) ---
  // Dedicated Mk2 pole (link=16, reach=7, 8 slots) for the 3 Washers (360 kW) fed by 4 Coal Gen Mk2 (480 kW).
  const genMk2 = g.machine_item(gen, 1);
  g.place_item_at(17, Y, -14, g.machine_item(pole, 1), 0);
  for (let k = 0; k < 4; k++) {
    g.place_item_at(15 + k, Y, -16, genMk2, 0);
    g.stock_at(15 + k, Y, -16, coal, 400);
    g.connect_at(17, Y, -14, 15 + k, Y, -16);
  }
  const workingCrushers = [];
  for (let tier = 0; tier < 3; tier++) {
    const cItem = g.machine_item(crusher, tier);
    const wx = -10 + tier * 3;
    const wz = 5;
    g.place_item_at(wx, Y, wz, cItem, 0);
    assert.equal(g.block_at(wx, Y, wz), crusher);
    // Connect all 3 Crushers (30+60+90 = 180 kW) to the isolated Steam Turbine pole at (-6, Y, 3).
    g.connect_at(-6, Y, 3, wx, Y, wz);
    workingCrushers.push([wx, wz, tier]);
    // Idle headings (dir = 1, 2, 3) right behind on z = 7.
    for (let d = 1; d < 4; d++) {
      g.place_item_at(-14 + tier * 5 + d, Y, 8, cItem, d);
    }
  }
  g.place_at(-10, Y, 3, sign, 0);
  g.edit_sign(-10, Y, 3, 'Crusher\nMk1-Mk3', 0x17343b, 0xf2e6cf);

  // --- Section C (z = -6..-9, x = 10..24): Ore Washer Mk1-Mk3 (water-piped working + idle, all 4 headings) ---
  // Pump 2 at (18, Y, -3) over the water basin feeds a water header along z = -10 into each Washer's Left (-X) port.
  g.place_at(18, Y, -3, pump, 0);
  g.connect_at(15, Y, -8, 18, Y, -3);
  for (let z = -10; z <= -4; z++) g.place_at(18, Y, z, pipe, 0);
  for (let x = 11; x <= 23; x++) g.place_at(x, Y, -10, pipe, 0);
  const workingWashers = [];
  for (let tier = 0; tier < 3; tier++) {
    const wItem = g.machine_item(washer, tier);
    const wx = 12 + tier * 5;
    const wz = -11;
    // Branch pipe to (wx - 1, Y, wz) feeding the washer's Left (-X) water port for dir=0.
    g.place_at(wx - 1, Y, wz, pipe, 0);
    g.place_item_at(wx, Y, wz, wItem, 0);
    assert.equal(g.block_at(wx, Y, wz), washer);
    g.connect_at(17, Y, -14, wx, Y, wz); // 60+120+180 = 360 kW covered by 6 coal gens!
    workingWashers.push([wx, wz, tier]);
    // Idle headings (dir = 1, 2, 3) along z = -13.
    for (let d = 1; d < 4; d++) {
      g.place_item_at(11 + tier * 5 + d, Y, -13, wItem, d);
    }
  }
  g.place_at(24, Y, -11, sign, 0);
  g.edit_sign(24, Y, -11, 'Ore Washer\nMk1-Mk3', 0x17343b, 0xf2e6cf);

  // --- Section D (z = -20..-38): Blast Furnace Mk1-Mk5 (working + idle, all 4 headings per tier) ---
  const blastRecipe = g.machine_recipes(blast)[0];
  assert(blastRecipe !== undefined, 'Blast Furnace recipe missing');
  const blastInputs = [...g.machine_recipe_inputs(blastRecipe)];
  const workingBlasts = [];
  for (let tier = 0; tier < 5; tier++) {
    const z = -20 - tier * 5;
    const bItem = g.machine_item(blast, tier);
    for (let dir = 0; dir < 4; dir++) {
      const x = -12 + dir * 7;
      g.place_item_at(x, Y, z, bItem, dir);
      assert.equal(g.block_at(x, Y, z), blast, 'Blast Mk' + (tier + 1) + ' dir ' + dir);
      if (dir < 2) {
        workingBlasts.push([x, z, tier]);
      }
    }
    g.place_at(-15, Y, z, sign, 0);
    g.edit_sign(-15, Y, z, 'Blast\nFurnace\nMk' + (tier + 1), 0x17343b, 0xf2e6cf);
  }

  // Stage 1: warm up pumps, water pipes, boiler steam pressure, and ore-washer water tanks.
  g.run_ticks(220);

  // Stage 2: stock all recipe machines fresh right before save so fast Mk5 machines stay mid-batch with full buffers.
  for (const [x, z] of workingCrushers) {
    for (let i = 0; i < crusherInputs.length; i += 2) g.stock_at(x, Y, z, crusherInputs[i], 200);
  }
  for (const [x, z] of workingWashers) {
    for (let i = 0; i < washerInputs.length; i += 2) g.stock_at(x, Y, z, washerInputs[i], 200);
  }
  for (const [x, z] of workingBlasts) {
    // Blast Furnace has 3 input slots for 3 distinct ingredients; stock 50 each (1 stack) so all 3 fit!
    for (let i = 0; i < blastInputs.length; i += 2) g.stock_at(x, Y, z, blastInputs[i], 50);
  }
  g.run_ticks(17);

  // Step a few ticks if any fast tier just hit a single-tick batch boundary.
  for (let attempt = 0; attempt < 10; attempt++) {
    const allWorking =
      workingBlasts.every(([x, z]) => g.machine_status(x, Y, z).startsWith('Blasting')) &&
      workingCrushers.every(([x, z]) => g.machine_status(x, Y, z).startsWith('Crushing')) &&
      workingWashers.every(([x, z]) => g.machine_status(x, Y, z).startsWith('Washing'));
    if (allWorking) break;
    g.run_ticks(1);
  }

  for (const [x, z, tier] of workingBlasts) {
    const st = g.machine_status(x, Y, z);
    assert(st.startsWith('Blasting'), 'Blast Furnace Mk' + (tier + 1) + ' not working: ' + st);
  }
  for (const [x, z, tier] of workingCrushers) {
    const st = g.machine_status(x, Y, z);
    assert(st.startsWith('Crushing'), 'Crusher Mk' + (tier + 1) + ' not working: ' + st);
  }
  for (const [x, z, tier] of workingWashers) {
    const st = g.machine_status(x, Y, z);
    assert(st.startsWith('Washing'), 'Ore Washer Mk' + (tier + 1) + ' not working: ' + st);
  }
  const boilerSt = g.machine_status(4, Y, 0);
  assert(boilerSt.startsWith('Steam:'), 'Boiler not boiling: ' + boilerSt);
  const turbineSt = g.machine_status(-3, Y, 0);
  assert(turbineSt.startsWith('Giving'), 'Steam Turbine not giving power: ' + turbineSt);

  g.toggle_fly();
  g.teleport(2.5, Y + 6.5, 16.5);
  g.set_look(0, -0.34);
  step(20);
  mkdirSync('artifacts/sculta', {recursive: true});
  writeFileSync(industryGallery, gzipSync(g.save()));
  console.log('Saved', industryGallery, '| Boiler:', boilerSt, '| Turbine:', turbineSt);
  g.free();
}
