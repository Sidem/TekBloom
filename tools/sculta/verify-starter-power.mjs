// Verify real static/dynamic mesh records and item models for Pole, Cable, Coal Generator, Research Lab and Constructor.
import fs from 'node:fs';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import {Game} from '../../web/src/wasm/engine.js';
import {recipes} from './registry.mjs';
import {starterPowerGallery, starterPowerFamilies, starterPowerCentre, Y} from './gallery-starter-power.mjs';

export function verifyStarterPower(w) {
  const g = Game.load(zlib.gunzipSync(fs.readFileSync(starterPowerGallery)), 4);
  const wanted = recipes.filter((r) => starterPowerFamilies.includes(r.family));
  const ids = new Map(wanted.map((r) => [r.id, r]));
  const staticTurns = new Map();
  const dynamicIds = new Set();
  const dynamicYaws = new Map();
  const dynamicPitches = new Map();

  const collect = (ptr, count, dynamic) => {
    const v = new Uint32Array(w.memory.buffer, ptr, count * 8);
    for (let i = 6; i < v.length; i += 8) {
      if (!(v[i] & 0x40000000)) continue;
      const id = (v[i] >>> 20) & 1023;
      if (!ids.has(id)) continue;
      const yaw = v[i - 2] >>> 16;
      const pitch = v[i - 1] & 8191;
      if (dynamic) {
        dynamicIds.add(id);
        let ys = dynamicYaws.get(id);
        if (!ys) dynamicYaws.set(id, (ys = new Set()));
        ys.add(yaw);
        let ps = dynamicPitches.get(id);
        if (!ps) dynamicPitches.set(id, (ps = new Set()));
        ps.add(pitch);
      } else {
        let ys = staticTurns.get(id);
        if (!ys) staticTurns.set(id, (ys = new Set()));
        ys.add(yaw);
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

  g.teleport(...starterPowerCentre);
  step(90);
  g.teleport(6.5, Y + 5, 6);
  step(90);
  g.teleport(6.5, Y + 5, -28);
  step(90);

  for (const r of wanted) {
    if (r.family === 'power_pole' || r.family === 'power_cable') {
      assert(staticTurns.has(r.id) || dynamicIds.has(r.id), 'Missing ' + r.name);
    } else if (r.family === 'constructor') {
      if (r.motion) {
        assert(dynamicIds.has(r.id), 'Missing dynamic ' + r.name);
        assert(dynamicYaws.get(r.id).size > 1, 'Constructor wheel did not spin: ' + r.name);
      } else {
        assert(staticTurns.has(r.id), 'Missing static ' + r.name);
        assert.deepEqual([...staticTurns.get(r.id)].sort((a, b) => a - b), [0, 16384, 32768, 49152], 'Missing yaw ' + r.name);
      }
    } else if (r.family === 'coal_generator') {
      // The casing is cached per chunk, the flywheel drawn every frame.
      if (r.part === 'body') assert(staticTurns.has(r.id), 'Missing static ' + r.name);
      else assert(dynamicIds.has(r.id), 'Missing dynamic ' + r.name);
      if (r.part === 'flywheel') {
        assert(dynamicPitches.get(r.id).size > 1, 'Coal generator flywheel did not spin: ' + r.name);
      }
    } else if (r.family === 'research_lab') {
      assert(dynamicIds.has(r.id), 'Missing dynamic ' + r.name);
      if (r.part === 'gimbal') {
        assert(dynamicYaws.get(r.id).size > 1, 'Research lab gimbal did not spin: ' + r.name);
      }
    }
  }

  // Verify item models for every tier of all 5 new families emit the exact authored mesh IDs.
  const creative = Game.new_creative(42, 4);
  const catalog = [...creative.creative_items()];
  for (const [family, label, count] of [
    ['power_pole', 'Power Pole', 4],
    ['power_cable', 'Power Cable', 1],
    ['coal_generator', 'Coal Generator', 2],
    ['research_lab', 'Research Lab', 4],
    ['constructor', 'Constructor', 5],
  ]) {
    const block = Array.from({length: creative.block_count()}, (_, i) => i).find((i) => creative.block_name(i) === label);
    assert(block !== undefined, label);
    for (let tier = 0; tier < count; tier++) {
      const item = count === 1 ? catalog.find((i) => creative.item_name(i) === label) : creative.machine_item(block, tier);
      assert(item !== undefined && item > 0, label + ' Mk' + (tier + 1));
      const model = creative.item_model(item), stride = creative.item_model_floats(), found = new Set();
      for (let i = 10; i < model.length; i += stride) {
        if (model[i] > 5) {
          found.add(model[i] - 5);
          assert.equal(model[i - 2] & 7, tier, label + ' Mk' + (tier + 1) + ' tint');
        }
      }
      // Power Cable standalone icon includes its vertical arm variant; other families match non-variant body + parts.
      const expect = recipes
        .filter((r) => r.family === family && r.tier === tier && (family === 'power_cable' || !r.variant))
        .map((r) => r.id)
        .sort((a, b) => a - b);
      assert.deepEqual([...found].sort((a, b) => a - b), expect, label + ' Mk' + (tier + 1) + ' item meshes');
    }
  }
  creative.free();

  console.log(wanted.length + ' starter power/machine meshes (Pole Mk1-4, Cable, Coal Gen Mk1-2, Lab Mk1-4, Constructor Mk1-5) and 16 item models verified');
  g.free();
}
