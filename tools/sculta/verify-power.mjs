// Verify the mesh records the engine really draws for solar panels, accumulators, Power Breakers and Long-Distance Poles
// in the power gallery (statics cached, moving parts every frame), and their item models.
import fs from 'node:fs';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import {Game} from '../../web/src/wasm/engine.js';
import {recipes} from './registry.mjs';
import {powerGallery, powerFamilies, fields, breakers, towers, BREAKER_Z, Y} from './gallery-power.mjs';

const QUARTERS = [0, 16384, 32768, 49152];

export function verifyPower(w) {
  const g = Game.load(zlib.gunzipSync(fs.readFileSync(powerGallery)), 4);
  const wanted = recipes.filter((r) => powerFamilies.includes(r.family));
  const byId = new Map(wanted.map((r) => [r.id, {yaw: new Set(), fixed: false, moving: 0}]));
  const seen = (name) => byId.get(recipes.find((r) => r.name === name).id);
  const collect = (ptr, count, fixed) => {
    const u = new Uint32Array(w.memory.buffer, ptr, count * 8), frame = new Map();
    for (let k = 6; k < u.length; k += 8) {
      const id = u[k] & 0x40000000 && (u[k] >>> 20) & 1023, mesh = byId.get(id);
      if (!mesh) continue;
      mesh.yaw.add(u[k - 2] >>> 16);
      if (fixed) mesh.fixed = true;
      frame.set(id, (frame.get(id) ?? 0) + 1);
    }
    if (!fixed) for (const [id, n] of frame) byId.get(id).moving = Math.max(byId.get(id).moving, n);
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
  for (const [x, z] of [[-20, 0], [4, 0], [28, 0], [4, 30]]) {
    g.teleport(x + 0.5, Y + 9, z + 0.5);
    g.set_look(0, -0.4);
    step(60);
  }
  for (const r of wanted) assert.equal(seen(r.name).fixed, r.part === 'body', `${r.name} is drawn ${r.part === 'body' ? 'only live' : 'into a cached chunk'}`);
  for (const name of ['solar_panel-table-mk1', 'accumulator-charge-mk1', 'accumulator-pulse-mk1', 'power_breaker-arm-mk1', 'power_breaker-lens-mk1']) {
    assert(seen(name).moving > 0, 'Never drawn: ' + name);
  }
  assert(seen('power_breaker-arm-mk1').moving >= 2 * seen('power_breaker-lens-mk1').moving, 'Two arms a breaker');
  for (const name of ['solar_panel-mk1', 'accumulator-mk1']) {
    assert.deepEqual([...seen(name).yaw].sort((a, b) => a - b), QUARTERS, `Headings of ${name}`);
  }
  for (const [x] of fields) assert.equal(g.machine_name(x, Y, -11), 'Accumulator');
  for (const [x, channel, closed] of breakers) {
    const state = g.breaker_state(x, Y, BREAKER_Z);
    assert.equal(state[1], channel);
    assert.equal(state[0], channel ? 0 : Number(closed), `Breaker at ${x}`);
  }
  for (const [x, z] of towers) assert.equal(g.machine_name(x, Y, z), 'Long-Distance Pole');
  g.free();

  // Items: the machine with its moving parts, an accumulator's cells lit so its icon reads.
  const creative = Game.new_creative(42, 4), stride = creative.item_model_floats();
  const machines = [['Solar Panel', 'solar_panel', ['table']], ['Accumulator', 'accumulator', ['charge']],
    ['Power Breaker', 'power_breaker', ['arm', 'arm', 'lens']], ['Long-Distance Pole', 'long_pole', []]];
  for (const [title, family, parts] of machines) {
    const model = creative.item_model([...creative.creative_items()].find((i) => creative.item_name(i) === title)), found = [];
    for (let i = 10; i < model.length; i += stride) if (model[i] > 5) found.push(model[i] - 5);
    const ids = [`${family}-mk1`, ...parts.map((part) => `${family}-${part}-mk1`)].map((name) => recipes.find((r) => r.name === name).id);
    assert.deepEqual(found.sort((a, b) => a - b), ids.sort((a, b) => a - b), `${title} item meshes`);
  }
  creative.free();
  console.log(`${wanted.length} solar and grid meshes and ${machines.length} item models verified`);
}
