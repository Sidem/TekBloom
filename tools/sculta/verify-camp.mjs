// Verify real static/dynamic mesh records and item models for Torch, Sign, Camp Stove, and Bed.
import fs from 'node:fs';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import {Game} from '../../web/src/wasm/engine.js';
import {recipes} from './registry.mjs';
import {campGallery, campFamilies, campCentre, Y} from './gallery-camp.mjs';

export function verifyCamp(w) {
  const g = Game.load(zlib.gunzipSync(fs.readFileSync(campGallery)), 4);
  const wanted = recipes.filter((r) => campFamilies.includes(r.family));
  const ids = new Map(wanted.map((r) => [r.id, r]));
  const staticTurns = new Map();
  const dynamicTurns = new Map();
  const dynamicHeights = new Map();

  const collect = (ptr, count, dynamic) => {
    const u = new Uint32Array(w.memory.buffer, ptr, count * 8);
    const f = new Float32Array(w.memory.buffer, ptr, count * 8);
    for (let i = 6; i < u.length; i += 8) {
      if (!(u[i] & 0x40000000)) continue;
      const id = (u[i] >>> 20) & 1023;
      if (!ids.has(id)) continue;
      const yaw = u[i - 2] >>> 16;
      const map = dynamic ? dynamicTurns : staticTurns;
      let ys = map.get(id);
      if (!ys) map.set(id, (ys = new Set()));
      ys.add(yaw);
      if (dynamic) {
        let hs = dynamicHeights.get(id);
        if (!hs) dynamicHeights.set(id, (hs = new Set()));
        hs.add(Math.round(f[i - 5] * 2000));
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

  g.teleport(...campCentre);
  step(90);
  g.teleport(1.5, Y + 4, 6);
  step(60);
  g.teleport(1.5, Y + 4, -12);
  step(90);

  for (const r of wanted) {
    if (r.family === 'camp_stove') {
      if (r.motion) {
        assert(dynamicTurns.has(r.id), 'Missing dynamic ' + r.name);
        assert(dynamicHeights.get(r.id).size > 1, 'Camp stove lid did not simmer: ' + r.name);
      } else {
        assert(staticTurns.has(r.id), 'Missing static ' + r.name);
        assert.deepEqual([...staticTurns.get(r.id)].sort((a, b) => a - b), [0, 16384, 32768, 49152], 'Missing yaw ' + r.name);
      }
    } else {
      assert(dynamicTurns.has(r.id), 'Missing dynamic ' + r.name);
      if (r.family === 'sign' || r.family === 'bed' || r.part === 'sconce') {
        assert.deepEqual([...dynamicTurns.get(r.id)].sort((a, b) => a - b), [0, 16384, 32768, 49152], 'Missing yaw ' + r.name);
      }
    }
  }

  // Verify item models for Torch, Sign, Camp Stove, and Bed emit the exact authored mesh IDs.
  const creative = Game.new_creative(42, 4);
  const catalog = [...creative.creative_items()];
  for (const [family, label] of [
    ['torch', 'Torch'],
    ['sign', 'Sign'],
    ['camp_stove', 'Camp Stove'],
    ['bed', 'Bed'],
  ]) {
    const item = catalog.find((i) => creative.item_name(i) === label);
    assert(item !== undefined && item > 0, label + ' item missing');
    const model = creative.item_model(item);
    const stride = creative.item_model_floats();
    const found = new Set();
    for (let i = 10; i < model.length; i += stride) {
      if (model[i] > 5) found.add(model[i] - 5);
    }
    const expect = recipes
      .filter((r) => r.family === family && r.tier === 0 && !r.variant)
      .map((r) => r.id)
      .sort((a, b) => a - b);
    assert.deepEqual([...found].sort((a, b) => a - b), expect, label + ' item meshes');
  }
  creative.free();

  console.log(wanted.length + ' camp/fixture meshes (Torch, Sign, Camp Stove, Bed) and 4 item models verified');
  g.free();
}
