// Starter power & machines gallery: Power Pole Mk1-Mk4 (standing + wall-mounted), Power Cable
// (connected shaft + standalone), Coal Generator Mk1-Mk2 (working + idle), Research Lab Mk1-Mk4
// (live researching + idle), and Constructor Mk1-Mk5 (all 4 facings, working + idle).
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {initSync, Game} from '../../web/src/wasm/engine.js';

export const starterPowerGallery = 'artifacts/sculta/TekBloom-Starter-Power.ocworld';
export const starterPowerFamilies = ['power_pole', 'power_cable', 'coal_generator', 'research_lab', 'constructor'];
export const Y = 141;
export const starterPowerCentre = [14.5, Y + 8, -14];

export function writeStarterPowerGallery() {
  initSync({module: readFileSync(new URL('../../web/src/wasm/engine_bg.wasm', import.meta.url))});
  // Normal research world so Research Labs actively research instead of completing the tree immediately.
  const g = new Game(42, 4);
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
  const catalog = Game.new_creative(42, 4);
  const creativeItems = [...catalog.creative_items()];
  const item = (name) => {
    const id = creativeItems.find((i) => g.item_name(i) === name);
    assert(id !== undefined, name);
    return id;
  };
  catalog.free();

  const air = block('Air');
  const concrete = block('Concrete');
  const pole = block('Power Pole');
  const cable = block('Power Cable');
  const gen = block('Coal Generator');
  const lab = block('Research Lab');
  const cons = block('Constructor');
  const sign = block('Sign');
  const coal = item('Charcoal');
  const iron = item('Iron Ingot');

  // Pick a real tech that uses <= 4 science packs so Research Labs (not just Research Centers) can research it.
  let topic;
  for (let i = 0; i < g.tech_count(); i++) {
    const packs = [...g.tech_packs(i)];
    if (packs.length >= 2 && packs.length <= 4 && g.tech_name(i) === 'Steel') {
      topic = i;
      break;
    }
  }
  if (topic === undefined) {
    topic = Array.from({length: g.tech_count()}, (_, i) => i).find((i) => {
      const n = g.tech_packs(i).length;
      return n >= 1 && n <= 3;
    });
  }
  assert(topic !== undefined && g.prepare_scene_research(topic), 'Cannot prepare live lab research topic');
  const labPacks = [...g.tech_packs(topic)];

  g.teleport(...starterPowerCentre);
  step(120);
  g.fill_blocks(-14, Y, -44, 42, Y + 6, 16, air);
  g.fill_blocks(-14, Y - 1, -44, 42, Y - 1, 16, concrete);
  g.skip_time((((0.45 - g.time_of_day() + 1) % 1) * g.day_seconds()));

  // Row 1 (z = 6): Power Pole Mk1-Mk4 standing + wall-mounted (all 4 wall sides), plus Power Cable run & standalone.
  const wallSides = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let tier = 0; tier < 4; tier++) {
    const x = -8 + tier * 6;
    const poleItem = g.machine_item(pole, tier);
    g.place_item_at(x, Y, 6, poleItem, 0);
    assert.equal(g.block_at(x, Y, 6), pole);
    // Wall-mounted counterpart one block up against a concrete wall pillar (air beneath so wall_for attaches to wall).
    const [wx, wz] = wallSides[tier];
    const mx = x, mz = 12;
    g.fill_blocks(mx + wx, Y, mz + wz, mx + wx, Y + 3, mz + wz, concrete);
    g.place_item_at(mx, Y + 1, mz, poleItem, 0);
    assert.equal(g.block_at(mx, Y + 1, mz), pole);
    g.place_at(x, Y, 4, sign, 0);
    g.edit_sign(x, Y, 4, 'Power Pole\nMk' + (tier + 1), 0x17343b, 0xf2e6cf);
  }
  // Power Cable: connected L-run from pole + standalone cable.
  for (const [cx, cy, cz] of [[16, Y, 6], [16, Y + 1, 6], [17, Y + 1, 6], [22, Y, 6]]) {
    g.place_at(cx, cy, cz, cable, 0);
    assert.equal(g.block_at(cx, cy, cz), cable);
  }
  g.place_at(16, Y, 4, sign, 0);
  g.edit_sign(16, Y, 4, 'Power Cable\nRun & Stub', 0x17343b, 0xf2e6cf);

  // Row 2 (z = -2): Coal Generator Mk1-Mk2 (working under active load + idle).
  for (let tier = 0; tier < 2; tier++) {
    const x = -8 + tier * 8;
    const genItem = g.machine_item(gen, tier);
    // Working generator wired via Mk2 pole to a running lab load so its flywheel spins continuously.
    g.place_item_at(x, Y, -2, genItem, 0);
    assert.equal(g.block_at(x, Y, -2), gen);
    g.stock_at(x, Y, -2, coal, 400);
    g.place_item_at(x + 2, Y, -2, g.machine_item(pole, 1), 0);
    g.connect_at(x + 2, Y, -2, x, Y, -2);
    // Connect to the working lab directly behind it (z = -8) so generator supplies real power!
    g.place_item_at(x, Y, -8, g.machine_item(lab, tier), 0);
    for (const pid of labPacks) g.stock_at(x, Y, -8, pid, 200);
    g.connect_at(x + 2, Y, -2, x, Y, -8);
    // Idle generator beside it.
    g.place_item_at(x + 4, Y, -2, genItem, 0);
    g.place_at(x, Y, 0, sign, 0);
    g.edit_sign(x, Y, 0, 'Coal Gen\nMk' + (tier + 1), 0x17343b, 0xf2e6cf);
  }

  // Row 3 (z = -8 working, z = -12 idle): Research Lab Mk1-Mk4 (Mk1 & Mk2 already placed above; add Mk3 & Mk4 + all 4 idle).
  const labGridPole = [22, Y, -8];
  g.place_item_at(...labGridPole, g.machine_item(pole, 3), 0);
  for (let k = 0; k < 3; k++) {
    g.place_at(26 + k, Y, -8, gen, 0);
    g.stock_at(26 + k, Y, -8, coal, 400);
    g.connect_at(...labGridPole, 26 + k, Y, -8);
  }
  for (let tier = 0; tier < 4; tier++) {
    const x = tier < 2 ? -8 + tier * 8 : 8 + (tier - 2) * 6;
    if (tier >= 2) {
      g.place_item_at(x, Y, -8, g.machine_item(lab, tier), 0);
      for (const pid of labPacks) g.stock_at(x, Y, -8, pid, 200);
      g.connect_at(...labGridPole, x, Y, -8);
    }
    // Idle lab beside it.
    g.place_item_at(x, Y, -12, g.machine_item(lab, tier), 0);
    g.place_at(x, Y, -6, sign, 0);
    g.edit_sign(x, Y, -6, 'Research Lab\nMk' + (tier + 1), 0x17343b, 0xf2e6cf);
  }

  // Row 4 (z = -18..-38): Constructor Mk1-Mk5 in all 4 facings (2 working + 2 idle per tier, all 4 headings covered).
  const consRecipe = g.machine_recipes(cons)[0];
  assert(consRecipe !== undefined, 'Constructor recipe missing');
  const consInputs = [...g.machine_recipe_inputs(consRecipe)];
  const workingCons = [];
  for (let tier = 0; tier < 5; tier++) {
    const z = -18 - tier * 5;
    const cItem = g.machine_item(cons, tier);
    const px = -4, pz = z + 2;
    g.place_item_at(px, Y, pz, g.machine_item(pole, 3), 0);
    for (const gx of [-7, -6, -5, -3, -2]) {
      g.place_at(gx, Y, pz, gen, 0);
      g.stock_at(gx, Y, pz, coal, 400);
      g.connect_at(px, Y, pz, gx, Y, pz);
    }
    for (let dir = 0; dir < 4; dir++) {
      const x = -8 + dir * 8;
      g.place_item_at(x, Y, z, cItem, dir);
      assert.equal(g.block_at(x, Y, z), cons);
      if (dir < 2) {
        g.set_machine_recipe(x, Y, z, consRecipe);
        g.connect_at(px, Y, pz, x, Y, z);
        workingCons.push([x, z, tier]);
      }
    }
    g.place_at(-11, Y, z, sign, 0);
    g.edit_sign(-11, Y, z, 'Constructor\nMk' + (tier + 1), 0x17343b, 0xf2e6cf);
  }
  g.run_ticks(2);
  for (const [x, z] of workingCons) {
    for (let i = 0; i < consInputs.length; i += 2) g.stock_at(x, Y, z, consInputs[i], 1000);
  }
  g.run_ticks(60);

  // Confirm live working status on constructors, generators, and labs.
  for (const [x, z, tier] of workingCons) {
    const st = g.machine_status(x, Y, z);
    assert(st.startsWith('Making'), 'Constructor Mk' + (tier + 1) + ' not working: ' + st);
  }
  for (let tier = 0; tier < 2; tier++) {
    const x = -8 + tier * 8;
    const st = g.machine_status(x, Y, -2);
    assert(st.startsWith('Supplying'), 'Coal Generator Mk' + (tier + 1) + ' not supplying: ' + st);
  }
  for (let tier = 0; tier < 4; tier++) {
    const x = tier < 2 ? -8 + tier * 8 : 8 + (tier - 2) * 6;
    const st = g.machine_status(x, Y, -8);
    assert(st.startsWith('Researching'), 'Research Lab Mk' + (tier + 1) + ' not researching: ' + st);
  }

  g.teleport(6.5, Y + 4.5, 16.5);
  g.set_look(0, -0.32);
  step(10);
  mkdirSync('artifacts/sculta', {recursive: true});
  writeFileSync(starterPowerGallery, gzipSync(g.save()));
  console.log('Saved', starterPowerGallery, 'with Pole Mk1-4, Cable, Coal Gen Mk1-2, Lab Mk1-4, Constructor Mk1-5');
  g.free();
}
