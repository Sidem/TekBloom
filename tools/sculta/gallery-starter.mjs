// Starter-line gallery: Power Belt Mk1-Mk4 (all four headings, powered/idle), Storage Box Mk1-Mk5
// (stocked/empty/stacked), idle Burner Miner & Miner Mk1-Mk5 on the gallery deck, plus live working
// Burner Miner & Miner Mk1-Mk5 drilling a real worldgen ore lode.
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {initSync, Game} from '../../web/src/wasm/engine.js';

export const starterGallery = 'artifacts/sculta/TekBloom-Starter.ocworld';
export const starterFamilies = ['power_belt', 'coal_miner', 'miner', 'storage'];
export const Y = 141;
const STEP = [[0, -1], [1, 0], [0, 1], [-1, 0]];
export const starterCentre = [18.5, Y + 8, -20];

export function writeStarterGallery() {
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
  const item = (name) => {
    const id = [...g.creative_items()].find((i) => g.item_name(i) === name);
    assert(id !== undefined, name);
    return id;
  };

  const air = block('Air');
  const concrete = block('Concrete');
  const belt = block('Conveyor Belt');
  const powerBelt = block('Power Belt');
  const storage = block('Storage Box');
  const miner = block('Miner Mk1');
  const coalMiner = block('Burner Miner');
  const pole = block('Power Pole');
  const gen = block('Coal Generator');
  const sign = block('Sign');
  const iron = item('Iron Ingot');
  const coal = item('Charcoal');

  g.toggle_fly();
  g.teleport(...starterCentre);
  step(100);
  g.fill_blocks(-10, Y, -48, 48, Y + 5, 22, air);
  g.fill_blocks(-10, Y - 1, -48, 48, Y - 1, 22, concrete);
  g.skip_time((((0.45 - g.time_of_day() + 1) % 1) * g.day_seconds()));

  // Row 1 (z = 0..-24): Power Belt Mk1-Mk4 in all 4 headings (wired with live grid collars, stocked flow + idle).
  const beltSources = [];
  for (let tier = 0; tier < 4; tier++) {
    const z = -tier * 8;
    const pbItem = g.machine_item(powerBelt, tier);
    const beltItem = g.machine_item(belt, tier);
    for (let dir = 0; dir < 4; dir++) {
      const [dx, dz] = STEP[dir];
      const x = dir * 10;
      g.place_item_at(x, Y, z, pbItem, dir);
      assert.equal(g.block_at(x, Y, z), powerBelt);
      g.place_item_at(x - dx, Y, z - dz, beltItem, dir);
      g.place_item_at(x + dx, Y, z + dz, beltItem, dir);
      const px = x + 3, pz = z + 3;
      g.place_at(px, Y, pz, pole, 0);
      g.place_at(px + 1, Y, pz, gen, 0);
      g.stock_at(px + 1, Y, pz, coal, 200);
      g.connect_at(px, Y, pz, px + 1, Y, pz);
      g.connect_at(px, Y, pz, x, Y, z);
      if (dir < 2) {
        g.place_at(x - dx * 2, Y, z - dz * 2, storage, 0);
        g.place_at(x + dx * 2, Y, z + dz * 2, storage, 0);
        beltSources.push([x - dx * 2, z - dz * 2]);
      }
      g.place_at(x - 2, Y, z + 3, sign, 0);
      g.edit_sign(x - 2, Y, z + 3, 'Power Belt\nMk' + (tier + 1) + ' ' + 'NESW'[dir], 0x17343b, 0xf2e6cf);
    }
  }
  for (const [sx, sz] of beltSources) g.stock_at(sx, Y, sz, iron, 1000);

  // Row 2 (z = -36): Idle Burner Miner + Electric Miner Mk1-Mk5 on the gallery deck.
  const minerSpecs = [
    {bid: coalMiner, tier: 0, title: 'Burner\nMiner', coal: true},
    ...Array.from({length: 5}, (_, tier) => ({bid: miner, tier, title: 'Miner\nMk' + (tier + 1), coal: false})),
  ];
  for (let i = 0; i < minerSpecs.length; i++) {
    const spec = minerSpecs[i];
    const x = i * 6, z = -36;
    const itemId = spec.coal ? item('Burner Miner') : g.machine_item(spec.bid, spec.tier);
    g.place_item_at(x, Y, z, itemId, 0);
    assert.equal(g.block_at(x, Y, z), spec.bid);
    g.place_at(x, Y, z + 2, sign, 0);
    g.edit_sign(x, Y, z + 2, spec.title + '\nIdle', 0x17343b, 0xf2e6cf);
  }

  // Row 3 (z = 10..14): Storage Box Mk1-Mk5 (front row stocked with lid labels, back row empty + stacked).
  for (let tier = 0; tier < 5; tier++) {
    const x = tier * 6;
    const boxItem = g.machine_item(storage, tier);
    g.place_item_at(x, Y, 10, boxItem, 0);
    g.stock_at(x, Y, 10, iron, 50);
    g.place_item_at(x, Y, 14, boxItem, 0);
    g.place_item_at(x, Y + 1, 14, boxItem, 0);
    g.place_at(x, Y, 12, sign, 0);
    g.edit_sign(x, Y, 12, 'Storage Box\nMk' + (tier + 1), 0x17343b, 0xf2e6cf);
  }

  // Live working miners: split across two real worldgen lodes (20 ore/s cap each) so all 6 run simultaneously.
  const minerSinks = [];
  const lodeCentres = [];
  const placeLode = (specs, searchAt) => {
    g.teleport(...searchAt);
    step(40);
    const dep = [...g.find_deposit(0)];
    assert(dep.length >= 4, 'No worldgen ore lode near ' + searchAt);
    const [dx, dy, dz, ore] = dep;
    lodeCentres.push([dx, dy, dz]);
    g.teleport(dx + 0.5, dy + 8, dz + 0.5);
    step(120);
    const spots = [];
    for (let ox = dx - 10; ox <= dx + 10 && spots.length < specs.length; ox += 2) {
      for (let oz = dz - 10; oz <= dz + 10 && spots.length < specs.length; oz += 2) {
        for (let oy = dy + 8; oy >= dy - 8; oy--) {
          if (g.block_at(ox, oy, oz) === ore) {
            spots.push([ox, oy, oz]);
            break;
          }
        }
      }
    }
    assert.equal(spots.length, specs.length, 'Need ' + specs.length + ' ore columns in lode, found ' + spots.length);
    const py = Math.max(...spots.map((s) => s[1])) + 4;
    g.fill_blocks(dx - 14, py, dz - 14, dx + 14, py + 8, dz + 14, air);
    g.fill_blocks(dx - 4, py - 1, dz - 4, dx + 4, py - 1, dz + 2, concrete);
    const masterPole = [dx, py, dz];
    g.place_item_at(...masterPole, g.machine_item(pole, 3), 0);
    for (let k = 0; k < 6; k++) {
      const gx = dx - 3 + k, gz = dz - 3;
      g.place_at(gx, py, gz, gen, 0);
      g.stock_at(gx, py, gz, coal, 300);
      g.connect_at(...masterPole, gx, py, gz);
    }
    for (let i = 0; i < specs.length; i++) {
      const spec = specs[i];
      const [ox, oy, oz] = spots[i];
      const itemId = spec.coal ? item('Burner Miner') : g.machine_item(spec.bid, spec.tier);
      g.fill_blocks(ox, oy + 1, oz, ox + 1, py - 2, oz, air);
      g.fill_blocks(ox + 1, oy, oz, ox + 1, oy, oz, concrete);
      g.place_item_at(ox, oy + 1, oz, itemId, 0);
      assert.equal(g.block_at(ox, oy + 1, oz), spec.bid, 'Live miner placement ' + spec.title);
      g.place_at(ox + 1, oy + 1, oz, storage, 0);
      minerSinks.push({spec, at: [ox, oy + 1, oz], sink: [ox + 1, oy + 1, oz]});
      if (spec.coal) {
        g.stock_at(ox, oy + 1, oz, coal, 200);
      } else {
        g.connect_at(...masterPole, ox, oy + 1, oz);
      }
    }
  };
  placeLode(minerSpecs.slice(0, 4), [0, Y + 8, 0]);
  placeLode(minerSpecs.slice(4, 5), [lodeCentres[0][0] + 180, Y + 8, lodeCentres[0][2]]);
  placeLode(minerSpecs.slice(5), [lodeCentres[0][0], Y + 8, lodeCentres[0][2] + 180]);

  g.run_ticks(600);
  for (const {spec, at, sink} of minerSinks) {
    const slots = g.box_slots(...sink);
    assert(
      Array.from(slots).some((v, j) => j % 2 === 1 && v > 0),
      'Live miner ' + spec.title.replace('\n', ' ') + ' did not extract ore at ' + sink + ' (' + g.machine_status(...at) + ')',
    );
  }
  g.select_slot(1);
  g.run_ticks(1);
  g.teleport(14.5, Y + 5.5, 20.5);
  g.set_look(0, -0.35);
  step(10);
  mkdirSync('artifacts/sculta', {recursive:true});
  writeFileSync(starterGallery, gzipSync(g.save()));
  console.log('Saved', starterGallery, 'with live lode miners at', lodeCentres, 'and Power Belt / Storage rows');
  g.free();
}
