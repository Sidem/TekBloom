// Verify the mesh records the engine really draws for Quarry Mk1-3 in the earthworks gallery, and their item models.
import fs from 'node:fs';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import {Game} from '../../web/src/wasm/engine.js';
import {recipes} from './registry.mjs';
import {earthworksGallery, earthworksFamilies, working, Y} from './gallery-earthworks.mjs';

const QUARTERS = [0, 16384, 32768, 49152];

export function verifyEarthworks(w) {
  const g = Game.load(zlib.gunzipSync(fs.readFileSync(earthworksGallery)), 4);
  const wanted = recipes.filter((r) => earthworksFamilies.includes(r.family));
  const poses = new Map(wanted.map((r) => [r.id, {yaw: new Set(), pitch: new Set()}]));
  const step = (n) => {
    for (let i = 0; i < n; i++) {
      g.update(1 / 60);
      g.begin_work();
      while (g.work_step()) {}
      while (g.next_event()) {}
      while (g.next_static_box_event()) {}
      const u = new Uint32Array(w.memory.buffer, g.instance_ptr(), g.instance_count() * 8);
      for (let k = 6; k < u.length; k += 8) {
        const pose = u[k] & 0x40000000 && poses.get((u[k] >>> 20) & 1023);
        if (!pose) continue;
        pose.yaw.add(u[k - 2] >>> 16);
        pose.pitch.add(u[k - 1] & 8191);
      }
    }
  };
  for (const [x, z] of [[0, 14], [24, 6], [0, -20]]) {
    g.teleport(x + 0.5, Y + 6, z + 0.5);
    step(90);
  }
  const pose = (name) => poses.get(recipes.find((r) => r.name === name).id);
  for (const r of wanted) assert(poses.get(r.id).yaw.size > 0, 'Never drawn: ' + r.name);
  for (let mk = 1; mk <= 3; mk++) {
    assert.deepEqual([...pose(`quarry-mk${mk}`).yaw].sort((a, b) => a - b), QUARTERS, `Headings of Quarry Mk${mk}`);
    assert(pose(`quarry-drum-mk${mk}`).pitch.size > 10, `Quarry Mk${mk}'s drum does not turn`);
  }
  assert(pose('quarry-cutter-mk2').yaw.size > 10, 'The auger does not turn');
  assert(pose('quarry-cutter-mk3').pitch.size > 10, 'The cutter wheels do not turn');
  for (const [x, z, tier] of working) assert.equal(g.machine_name(x, Y, z), `Quarry Mk${tier + 1}`);
  g.free();

  // Items: the station and its drum only, in the tier's colour.
  const creative = Game.new_creative(42, 4);
  const stride = creative.item_model_floats();
  const block = Array.from({length: creative.block_count()}, (_, i) => i).find((i) => creative.block_name(i) === 'Quarry');
  for (let tier = 0; tier < 3; tier++) {
    const model = creative.item_model(creative.machine_item(block, tier)), found = [];
    for (let i = 10; i < model.length; i += stride) {
      if (model[i] <= 5) continue;
      found.push(model[i] - 5);
      assert.equal(model[i - 2] & 7, tier, `Quarry Mk${tier + 1} item tint`);
    }
    const ids = [`quarry-mk${tier + 1}`, `quarry-drum-mk${tier + 1}`].map((name) => recipes.find((r) => r.name === name).id);
    assert.deepEqual(found.sort((a, b) => a - b), ids.sort((a, b) => a - b), `Quarry Mk${tier + 1} item meshes`);
  }
  creative.free();
  console.log(wanted.length + ' earthworks meshes (Quarry Mk1-3) and 3 item models verified');
}
