// Verify real static/dynamic mesh records and item models for Blast Furnace Mk1-5, Crusher Mk1-3,
// Ore Washer Mk1-3, Boiler, and Steam Turbine.
import fs from 'node:fs';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import {Game} from '../../web/src/wasm/engine.js';
import {recipes} from './registry.mjs';
import {industryGallery, industryFamilies, industryCentre, Y} from './gallery-industry.mjs';

export function verifyIndustry(w) {
  const g = Game.load(zlib.gunzipSync(fs.readFileSync(industryGallery)), 4);
  const wanted = recipes.filter((r) => industryFamilies.includes(r.family));
  const ids = new Map(wanted.map((r) => [r.id, r]));
  const staticTurns = new Map();
  const dynamicYaws = new Map();
  const dynamicPos = new Map();

  const collect = (ptr, count, dynamic) => {
    const u = new Uint32Array(w.memory.buffer, ptr, count * 8);
    const f = new Float32Array(w.memory.buffer, ptr, count * 8);
    for (let i = 6; i < u.length; i += 8) {
      if (!(u[i] & 0x40000000)) continue;
      const id = (u[i] >>> 20) & 1023;
      if (!ids.has(id)) continue;
      const yaw = u[i - 2] >>> 16;
      const map = dynamic ? dynamicYaws : staticTurns;
      let ys = map.get(id);
      if (!ys) map.set(id, (ys = new Set()));
      ys.add(yaw);
      if (dynamic) {
        let ps = dynamicPos.get(id);
        if (!ps) dynamicPos.set(id, (ps = new Set()));
        ps.add(Math.round(f[i - 6] * 1000) + ',' + Math.round(f[i - 4] * 1000));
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
        if (event === 1) collect(g.static_box_ptr(), g.static_box_count(), false);
      }
      collect(g.mesh_instance_ptr(), g.mesh_instance_count(), true);
    }
  };

  g.teleport(...industryCentre);
  step(90);
  g.teleport(2.5, Y + 5, 6);
  step(60);
  g.teleport(14.5, Y + 5, -12);
  step(60);
  g.teleport(-2.5, Y + 6, -30);
  step(90);

  for (const r of wanted) {
    if (r.motion) {
      assert(dynamicYaws.has(r.id), 'Missing dynamic ' + r.name);
      if (r.motion.kind === 'spin') {
        assert(dynamicYaws.get(r.id).size > 1, 'Spinning part did not turn: ' + r.name);
      } else if (r.motion.kind === 'slide') {
        assert(dynamicPos.get(r.id).size > 1, 'Sliding part did not move: ' + r.name);
      }
    } else {
      assert(staticTurns.has(r.id), 'Missing static ' + r.name);
      assert.deepEqual([...staticTurns.get(r.id)].sort((a, b) => a - b), [0, 16384, 32768, 49152], 'Missing yaw ' + r.name);
    }
  }

  // Verify item models for every tier of all 5 early-industry families emit the exact authored mesh IDs.
  const creative = Game.new_creative(42, 4);
  const catalog = [...creative.creative_items()];
  for (const [family, label, count] of [
    ['blast_furnace', 'Blast Furnace', 5],
    ['crusher', 'Crusher', 3],
    ['ore_washer', 'Ore Washer', 3],
    ['boiler', 'Boiler', 1],
    ['steam_turbine', 'Steam Turbine', 1],
  ]) {
    const block = Array.from({length: creative.block_count()}, (_, i) => i).find((i) => creative.block_name(i) === label);
    assert(block !== undefined, label);
    for (let tier = 0; tier < count; tier++) {
      const item = count === 1 ? catalog.find((i) => creative.item_name(i) === label) : creative.machine_item(block, tier);
      assert(item !== undefined && item > 0, label + ' Mk' + (tier + 1));
      const model = creative.item_model(item);
      const stride = creative.item_model_floats();
      const found = new Set();
      const expectedTint = tier === 0 ? 0 : family === 'crusher' || family === 'ore_washer' ? tier + 2 : tier;
      for (let i = 10; i < model.length; i += stride) {
        if (model[i] > 5) {
          found.add(model[i] - 5);
          assert.equal(model[i - 2] & 7, expectedTint, label + ' Mk' + (tier + 1) + ' tint');
        }
      }
      const expect = recipes
        .filter((r) => r.family === family && r.tier === tier && !r.variant)
        .map((r) => r.id)
        .sort((a, b) => a - b);
      assert.deepEqual([...found].sort((a, b) => a - b), expect, label + ' Mk' + (tier + 1) + ' item meshes');
    }
  }
  creative.free();

  console.log(wanted.length + ' early-industry meshes (Blast Furnace Mk1-5, Crusher Mk1-3, Ore Washer Mk1-3, Boiler, Steam Turbine) and 13 item models verified');
  g.free();
}
