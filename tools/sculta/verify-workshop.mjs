// Verify the mesh records the engine really draws for Upgraders, Recyclers and Glass Kilns in the workshop gallery (bodies
// cached, moving parts every frame), that what should move does, and their item models.
import fs from 'node:fs';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import {Game} from '../../web/src/wasm/engine.js';
import {recipes} from './registry.mjs';
import {workshopGallery, workshopFamilies, checkWorkshop, feed, KILN_Z, RECYCLER_Z, UPGRADER_Z, Y} from './gallery-workshop.mjs';

const QUARTERS = [0, 16384, 32768, 49152];

export function verifyWorkshop(w) {
  const g = Game.load(zlib.gunzipSync(fs.readFileSync(workshopGallery)), 4);
  const wanted = recipes.filter((r) => workshopFamilies.includes(r.family));
  const byId = new Map(wanted.map((r) => [r.id, {yaw: new Set(), poses: new Set(), tints: new Set(), fixed: false, live: false}]));
  const seen = (name) => byId.get(recipes.find((r) => r.name === name).id);
  const collect = (ptr, count, fixed) => {
    const u = new Uint32Array(w.memory.buffer, ptr, count * 8);
    for (let k = 6; k < u.length; k += 8) {
      const mesh = byId.get(u[k] & 0x40000000 && (u[k] >>> 20) & 1023);
      if (!mesh) continue;
      mesh.yaw.add(u[k - 2] >>> 16);
      mesh.poses.add(`${u[k - 2]},${u[k - 1]}`);
      mesh.tints.add(`${u[k]},${u[k + 1]}`);
      mesh[fixed ? 'fixed' : 'live'] = true;
    }
  };
  const step = (n) => {
    for (let i = 0; i < n; i++) {
      g.update(1 / 60);
      g.begin_work();
      while (g.work_step()) {}
      while (g.next_event()) {}
      for (let event; (event = g.next_static_box_event()); ) if (event === 1) collect(g.static_box_ptr(), g.static_box_count(), true);
      collect(g.mesh_instance_ptr(), g.mesh_instance_count(), false);
    }
  };
  feed(g);
  g.run_ticks(10);
  checkWorkshop(g);
  for (const [x, z] of [[-10, UPGRADER_Z + 9], [6, UPGRADER_Z + 9], [-8, RECYCLER_Z + 9], [12, RECYCLER_Z + 9], [-6, KILN_Z + 8], [33, 24], [-30, 8]]) {
    g.teleport(x + 0.5, Y + 7, z + 0.5);
    g.set_look(0, -0.4);
    step(60);
  }
  for (const r of wanted) {
    const m = seen(r.name);
    assert.equal(m.fixed, r.part === 'body', `${r.name} is drawn ${r.part === 'body' ? 'only live' : 'into a cached chunk'}`);
    if (r.part !== 'body') assert(m.live, 'Never drawn: ' + r.name);
  }
  for (const family of workshopFamilies) {
    assert.deepEqual([...seen(`${family}-mk1`).yaw].sort((a, b) => a - b), QUARTERS, `Headings of ${family}`);
  }
  for (const name of ['upgrader-turret', 'upgrader-head', 'upgrader-arm', 'recycler-roll', 'recycler-wheel', 'glass_kiln-pipe']) {
    assert(seen(name + '-mk1').poses.size > 8, 'Stands still: ' + name);
  }
  assert(seen('upgrader-head-mk1').tints.size >= 4, 'A head for every kit colour');
  g.free();

  const creative = Game.new_creative(42, 4), stride = creative.item_model_floats();
  const named = (title) => [...creative.creative_items()].find((i) => creative.item_name(i) === title);
  const four = (part) => Array(4).fill(part);
  const machines = [
    ['Upgrader', 'upgrader', ['turret', 'lamp', 'arm', 'arm', ...four('head'), ...four('jaw')]],
    ['Recycler', 'recycler', ['eyes', 'wheel', 'roll', 'roll', 'heap']],
    ['Glass Kiln', 'glass_kiln', ['glow', 'lamp', 'pipe']],
  ];
  for (const [title, family, parts] of machines) {
    const model = creative.item_model(named(title)), found = [];
    for (let i = 10; i < model.length; i += stride) if (model[i] > 5) found.push(model[i] - 5);
    const ids = [`${family}-mk1`, ...parts.map((part) => `${family}-${part}-mk1`)].map((name) => recipes.find((r) => r.name === name).id);
    assert.deepEqual(found.sort((a, b) => a - b), ids.sort((a, b) => a - b), `${title} item meshes`);
  }
  creative.free();
  console.log(`${wanted.length} workshop meshes and ${machines.length} item models verified`);
}
