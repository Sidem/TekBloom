// Verify the mesh records the engine really draws for Pump Mk1-3, Pipe (every fluid, run, arm and hub), Outlet and Water
// Wheel in the water gallery, and their item models.
import fs from 'node:fs';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import {Game} from '../../web/src/wasm/engine.js';
import {recipes} from './registry.mjs';
import {waterGallery, waterFamilies, waterCentre, Y} from './gallery-water.mjs';

const QUARTERS = [0, 16384, 32768, 49152];

export function verifyWater(w) {
  const g = Game.load(zlib.gunzipSync(fs.readFileSync(waterGallery)), 4);
  const wanted = recipes.filter((r) => waterFamilies.includes(r.family));
  const poses = new Map(wanted.map((r) => [r.id, {yaw: new Set(), roll: new Set(), aim: new Set()}]));
  const collect = (ptr, count) => {
    const u = new Uint32Array(w.memory.buffer, ptr, count * 8);
    for (let i = 6; i < u.length; i += 8) {
      if (!(u[i] & 0x40000000)) continue;
      const pose = poses.get((u[i] >>> 20) & 1023);
      if (!pose) continue;
      const yaw = u[i - 2] >>> 16, pitch = u[i - 1] & 8191;
      pose.yaw.add(yaw);
      pose.roll.add((u[i - 1] >>> 13) & 4095);
      pose.aim.add(yaw + ',' + pitch);
    }
  };
  const step = (n) => {
    for (let i = 0; i < n; i++) {
      g.update(1 / 60);
      g.begin_work();
      while (g.work_step()) {}
      while (g.next_event()) {}
      for (let event; (event = g.next_static_box_event()); ) {
        if (event === 1) collect(g.static_box_ptr(), g.static_box_count());
      }
      collect(g.mesh_instance_ptr(), g.mesh_instance_count());
    }
  };
  for (const [x, z] of [[waterCentre[0], waterCentre[2]], [-8, 4], [18, 10], [2, 14]]) {
    g.teleport(x, Y + 6, z);
    step(60);
  }

  const pose = (name) => poses.get(recipes.find((r) => r.name === name).id);
  for (const r of wanted) assert(poses.get(r.id).yaw.size > 0, 'Never drawn: ' + r.name);
  for (const name of ['outlet-mk1', 'water_wheel-mk1', 'water_wheel-wheel-mk1']) {
    assert.deepEqual([...pose(name).yaw].sort((a, b) => a - b), QUARTERS, 'Headings of ' + name);
  }
  assert.equal(pose('pipe-arm-mk1').aim.size, 6, 'Water arms towards all six faces');
  assert.equal(pose('pipe-mk1').aim.size, 3, 'Straight water runs along all three axes');
  for (let tier = 1; tier <= 3; tier++) assert(pose(`pump-fan-mk${tier}`).yaw.size > 10, `Pump Mk${tier}'s fan does not turn`);
  assert(pose('water_wheel-wheel-mk1').roll.size > 10, 'No wheel turns');
  g.free();

  // Items: the placed model's own meshes and nothing else, in the tier's colour.
  const creative = Game.new_creative(42, 4);
  const catalog = [...creative.creative_items()];
  const stride = creative.item_model_floats();
  const meshes = (item, tint) => {
    const model = creative.item_model(item), found = [];
    for (let i = 10; i < model.length; i += stride) {
      if (model[i] <= 5) continue;
      found.push(model[i] - 5);
      assert.equal(model[i - 2] & 7, tint, creative.item_name(item) + ' tint');
    }
    return found.sort((a, b) => a - b);
  };
  const ids = (...names) => names.map((name) => recipes.find((r) => r.name === name).id).sort((a, b) => a - b);
  const named = (name) => catalog.find((i) => creative.item_name(i) === name);
  const pump = Array.from({length: creative.block_count()}, (_, i) => i).find((i) => creative.block_name(i) === 'Pump');
  for (let tier = 0; tier < 3; tier++) {
    assert.deepEqual(meshes(creative.machine_item(pump, tier), tier), ids(`pump-mk${tier + 1}`, `pump-fan-mk${tier + 1}`));
  }
  assert.deepEqual(meshes(named('Pipe'), 0), ids('pipe-mk1'));
  assert.deepEqual(meshes(named('Outlet'), 0), ids('outlet-mk1'));
  assert.deepEqual(meshes(named('Water Wheel'), 0), ids('water_wheel-mk1', 'water_wheel-wheel-mk1'));
  creative.free();
  console.log(wanted.length + ' water meshes (Pump Mk1-3, Pipe, Outlet, Water Wheel) and 6 item models verified');
}
