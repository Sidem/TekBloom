// Verify real static/dynamic mesh records and item models for Power Belt, Burner Miner, Miner and Storage Box.
import fs from 'node:fs';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import {Game} from '../../web/src/wasm/engine.js';
import {recipes} from './registry.mjs';
import {starterGallery, starterFamilies, starterCentre, Y} from './gallery-starter.mjs';

export function verifyStarter(w) {
  const g = Game.load(zlib.gunzipSync(fs.readFileSync(starterGallery)), 4);
  const wanted = recipes.filter((r) => starterFamilies.includes(r.family));
  const ids = new Map(wanted.map((r) => [r.id, r]));
  const staticTurns = new Map();
  const dynamicIds = new Set();
  const dynamicYaws = new Map();
  const collect = (ptr, count, turns, dynamic) => {
    const v = new Uint32Array(w.memory.buffer, ptr, count * 8);
    for (let i = 6; i < v.length; i += 8) {
      if (!(v[i] & 0x40000000)) continue;
      const id = (v[i] >>> 20) & 1023;
      if (!ids.has(id)) continue;
      if (dynamic) {
        dynamicIds.add(id);
        let ys = dynamicYaws.get(id);
        if (!ys) dynamicYaws.set(id, (ys = new Set()));
        ys.add(v[i - 2] >>> 16);
      } else {
        let ys = turns.get(id);
        if (!ys) turns.set(id, (ys = new Set()));
        ys.add(v[i - 2] >>> 16);
      }
    }
  };
  const step = (n) => {
    for (let i = 0; i < n; i++) {
      g.update(1 / 60);
      g.begin_work();
      while (g.work_step()) {}
      while (g.next_event()) {}
      for (let event; (event = g.next_static_box_event()); ) {
        if (event === 1) collect(g.static_box_ptr(), g.static_box_count(), staticTurns, false);
      }
      collect(g.mesh_instance_ptr(), g.mesh_instance_count(), staticTurns, true);
    }
  };
  g.teleport(...starterCentre);
  step(90);
  g.teleport(12.5, Y + 5, 14);
  step(90);
  // Visit all three real worldgen ore lodes so all 6 live running miners stream in and spin their cooling rotors.
  const visitLode = (x, z) => {
    g.teleport(x, Y + 8, z);
    step(20);
    const dep = [...g.find_deposit(0)];
    assert(dep.length >= 4, 'Missing lode near ' + [x, z]);
    g.teleport(dep[0] + 0.5, dep[1] + 8, dep[2] + 0.5);
    step(120);
    return dep;
  };
  const dep1 = visitLode(0, 0);
  visitLode(dep1[0] + 180, dep1[2]);
  visitLode(dep1[0], dep1[2] + 180);

  for (const r of wanted) {
    if (r.family === 'power_belt') {
      assert(staticTurns.has(r.id), 'Missing static ' + r.name);
      assert.deepEqual([...staticTurns.get(r.id)].sort((a, b) => a - b), [0, 16384, 32768, 49152], 'Missing yaw ' + r.name);
    } else if (r.family === 'storage') {
      assert(staticTurns.has(r.id), 'Missing static ' + r.name);
    } else if (r.part === 'body') {
      assert(staticTurns.has(r.id), 'Missing static ' + r.name);
    } else {
      // A miner's hull is cached per chunk; its working parts are drawn every frame.
      assert(dynamicIds.has(r.id), 'Missing dynamic ' + r.name);
      if (r.part === 'rotor') {
        assert(dynamicYaws.get(r.id).size > 1, 'Cooling rotor did not spin: ' + r.name);
      }
    }
  }

  // Verify item models for every tier of all four new families emit the exact authored mesh IDs.
  const catalog = [...g.creative_items()];
  for (const [family, label, count] of [
    ['power_belt', 'Power Belt', 4],
    ['coal_miner', 'Burner Miner', 1],
    ['miner', 'Miner Mk1', 5],
    ['storage', 'Storage Box', 5],
  ]) {
    const block = Array.from({length: g.block_count()}, (_, i) => i).find((i) => g.block_name(i) === label);
    assert(block !== undefined, label);
    for (let tier = 0; tier < count; tier++) {
      const item = count === 1 ? catalog.find((i) => g.item_name(i) === label) : g.machine_item(block, tier);
      assert(item !== undefined && item > 0, label + ' Mk' + (tier + 1));
      const model = g.item_model(item), stride = g.item_model_floats(), found = new Set();
      for (let i = 10; i < model.length; i += stride) {
        if (model[i] > 5) {
          found.add(model[i] - 5);
          assert.equal(model[i - 2] & 7, tier, label + ' Mk' + (tier + 1) + ' tint');
        }
      }
      const expect = recipes.filter((r) => r.family === family && r.tier === tier && !r.variant).map((r) => r.id).sort((a, b) => a - b);
      assert.deepEqual([...found].sort((a, b) => a - b), expect, label + ' Mk' + (tier + 1) + ' item meshes');
    }
  }

  console.log(wanted.length + ' starter-line meshes (Power Belt, Burner Miner, Miner Mk1-5, Storage Box Mk1-5) and 15 item models verified');
  g.free();
}
