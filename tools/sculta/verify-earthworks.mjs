// Verify the mesh records the engine really draws for quarries, foresters, hoist winches and silos in the earthworks
// gallery, that they move when they should, and their item models.
import fs from 'node:fs';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import {Game} from '../../web/src/wasm/engine.js';
import {recipes} from './registry.mjs';
import {earthworksGallery, earthworksFamilies, working, foresters, shafts, SHAFT_DEEP, Y} from './gallery-earthworks.mjs';

const QUARTERS = [0, 16384, 32768, 49152];

export function verifyEarthworks(w) {
  const g = Game.load(zlib.gunzipSync(fs.readFileSync(earthworksGallery)), 4);
  const wanted = recipes.filter((r) => earthworksFamilies.includes(r.family));
  const poses = new Map(wanted.map((r) => [r.id, {yaw: new Set(), pitch: new Set()}]));
  const collect = (ptr, count) => {
    const u = new Uint32Array(w.memory.buffer, ptr, count * 8);
    for (let k = 6; k < u.length; k += 8) {
      const pose = u[k] & 0x40000000 && poses.get((u[k] >>> 20) & 1023);
      if (!pose) continue;
      pose.yaw.add(u[k - 2] >>> 16);
      pose.pitch.add(u[k - 1] & 8191);
    }
  };
  const step = (n) => {
    for (let i = 0; i < n; i++) {
      g.update(1 / 60);
      g.begin_work();
      while (g.work_step()) {}
      while (g.next_event()) {}
      for (let event; (event = g.next_static_box_event()); ) if (event === 1) collect(g.static_box_ptr(), g.static_box_count());
      collect(g.mesh_instance_ptr(), g.mesh_instance_count());
    }
  };
  for (const [x, z] of [[0, 14], [24, 6], [0, -20]]) {
    g.teleport(x + 0.5, Y + 6, z + 0.5);
    step(90);
  }
  // The deep shaft beside one winch: the drum stands while nobody rides and turns with a rider.
  const [sx, sz] = shafts[1];
  g.teleport(sx + 0.5, Y + 3, sz + 4.5);
  step(30);
  const drum = poses.get(recipes.find((r) => r.name === 'hoist_winch-drum-mk1').id).pitch;
  drum.clear();
  step(30);
  assert(drum.size <= shafts.length, 'A winch drum turns without a rider');
  for (let up = 1; up < SHAFT_DEEP; up += 2) {
    g.teleport(sx + 0.5, Y - SHAFT_DEEP + up, sz + 0.5);
    g.set_look(0, 1.4);
    step(2);
  }
  assert(drum.size > 10, 'The winch drum does not turn with its rider');
  for (const [x, z] of [[62, 12], [75, -20], [97, 18], [123, 18]]) {
    g.teleport(x + 0.5, Y + 6, z + 0.5);
    for (let turn = 0; turn < 4; turn++) {
      g.set_look((turn * Math.PI) / 2, -0.6);
      step(30);
    }
  }
  const pose = (name) => poses.get(recipes.find((r) => r.name === name).id);
  // The telescoping stages only come out for far trees, which these foresters fell last (`forester/crane/tests.rs`).
  const near = wanted.filter((r) => !/^forester-(inner|outer)/.test(r.name));
  for (const r of near) assert(poses.get(r.id).yaw.size > 0, 'Never drawn: ' + r.name);
  for (let mk = 1; mk <= 3; mk++) {
    assert.deepEqual([...pose(`quarry-mk${mk}`).yaw].sort((a, b) => a - b), QUARTERS, `Headings of Quarry Mk${mk}`);
    assert(pose(`quarry-drum-mk${mk}`).pitch.size > 10, `Quarry Mk${mk}'s drum does not turn`);
  }
  assert(pose('quarry-cutter-mk2').yaw.size > 10, 'The auger does not turn');
  assert(pose('quarry-cutter-mk3').pitch.size > 10, 'The cutter wheels do not turn');
  for (const name of ['forester-mk1', 'hoist_winch-mk1', 'silo-mk1']) {
    assert.deepEqual([...pose(name).yaw].sort((a, b) => a - b), QUARTERS, `Headings of ${name}`);
  }
  for (const [x, z, tier] of foresters) assert.equal(g.machine_name(x, Y, z), `Forester Mk${tier + 1}`);
  for (const [x, z, tier] of working) assert.equal(g.machine_name(x, Y, z), `Quarry Mk${tier + 1}`);
  g.free();

  // Items: the machine with what moves on it, but no quarry rig and no forester's fence, in the tier's colour.
  const creative = Game.new_creative(42, 4);
  const stride = creative.item_model_floats();
  const blocks = Array.from({length: creative.block_count()}, (_, i) => creative.block_name(i));
  const crane = ['turret', 'boom', 'saddle', 'stick', 'barrel', 'barrel', 'rod', 'rod', 'rotator', 'head', 'claw', 'claw', 'saw'];
  const machines = [['Quarry', 'quarry', ['drum']], ['Forester', 'forester', crane], ['Hoist Winch', 'hoist_winch', ['drum', 'needle']], ['Silo', 'silo', ['pointer']]];
  let items = 0;
  for (const [title, family, parts] of machines) for (let tier = 0; tier < (family === 'quarry' || family === 'forester' ? 3 : 1); tier++) {
    const tiered = creative.machine_item(blocks.indexOf(title), tier);
    const item = [...creative.creative_items()].find((i) => i === tiered || (tier === 0 && creative.item_name(i) === title));
    const model = creative.item_model(item), found = [];
    for (let i = 10; i < model.length; i += stride) {
      if (model[i] <= 5) continue;
      found.push(model[i] - 5);
      assert.equal(model[i - 2] & 7, tier, `${title} Mk${tier + 1} item tint`);
    }
    const names = [`${family}-mk${tier + 1}`, ...parts.map((part) => `${family}-${part}-mk${tier + 1}`)];
    const ids = names.map((name) => recipes.find((r) => r.name === name).id);
    assert.deepEqual(found.sort((a, b) => a - b), ids.sort((a, b) => a - b), `${title} Mk${tier + 1} item meshes`);
    items++;
  }
  creative.free();
  console.log(wanted.length + ` earthworks meshes and ${items} item models verified`);
}
