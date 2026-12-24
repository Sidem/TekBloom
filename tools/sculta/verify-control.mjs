// Verify the mesh records the engine really draws for Sensors, Logic Benches and Drone Ports in the signals and drones
// gallery (statics cached, moving parts every frame), that the wind screens and the drum move, and their item models.
import fs from 'node:fs';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import {Game} from '../../web/src/wasm/engine.js';
import {recipes} from './registry.mjs';
import {controlGallery, controlFamilies, benches, ports, chain, MODES, MODE_ROWS, modeX, Y} from './gallery-control.mjs';

const QUARTERS = [0, 16384, 32768, 49152];

export function verifyControl(w) {
  const g = Game.load(zlib.gunzipSync(fs.readFileSync(controlGallery)), 4);
  const wanted = recipes.filter((r) => controlFamilies.includes(r.family));
  const byId = new Map(wanted.map((r) => [r.id, {yaw: new Set(), poses: new Set(), fixed: false, moving: 0}]));
  const seen = (name) => byId.get(recipes.find((r) => r.name === name).id);
  const collect = (ptr, count, fixed) => {
    const u = new Uint32Array(w.memory.buffer, ptr, count * 8), frame = new Map();
    for (let k = 6; k < u.length; k += 8) {
      const id = u[k] & 0x40000000 && (u[k] >>> 20) & 1023, mesh = byId.get(id);
      if (!mesh) continue;
      mesh.yaw.add(u[k - 2] >>> 16);
      mesh.poses.add(`${u[k - 2]},${u[k - 1]}`);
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
  const [solvedX, solvedZ] = benches.find((b) => b[3] === 'solved');
  g.bench_run(solvedX, Y, solvedZ);
  g.run_ticks(30);
  for (const [x, z] of [[-24, 30], [0, 30], [26, 30], [0, 2], [-20, -6], [16, 2]]) {
    g.teleport(x + 0.5, Y + 9, z + 0.5);
    g.set_look(0, -0.4);
    step(60);
  }
  for (const r of wanted) {
    const m = seen(r.name);
    assert.equal(m.fixed, r.part === 'body', `${r.name} is drawn ${r.part === 'body' ? 'only live' : 'into a cached chunk'}`);
    if (r.part !== 'body') assert(m.moving > 0, 'Never drawn: ' + r.name);
  }
  for (const name of ['sensor-mk1', 'logic_bench-mk1']) {
    assert.deepEqual([...seen(name).yaw].sort((a, b) => a - b), QUARTERS, `Headings of ${name}`);
  }
  assert.equal(seen('drone_port-head-mk5').moving % 8, 0, 'Eight screens a port');
  // Bench drum, wind gauge, dish of the busy port, windsock, the busy port's screens opening.
  for (const name of ['logic_bench-drum-mk1', ...[1, 2, 3, 5].map((mk) => `drone_port-head-mk${mk}`)]) {
    assert(seen(name).poses.size > 8, 'Stands still: ' + name);
  }

  for (const [z, channel] of MODE_ROWS) {
    for (let op = 0; op < MODES; op++) assert.equal(g.sensor_state(modeX(op), Y, z)[2], op);
    assert.equal(g.sensor_state(modeX(4), Y, z)[0], Number(channel === 1), 'An OR passes its channel on');
  }
  assert.equal(g.sensor_state(chain[2][0], Y, chain[2][1])[0], 1);
  for (const [x, z, , state] of benches) assert.equal(g.bench_state(x, Y, z)[1], {idle: 0, wrong: 3, solved: 4}[state], `${state} bench`);
  for (const [x, z, tier] of ports) assert.equal(g.machine_name(x, Y, z), `Drone Port Mk${tier + 1}`);
  g.free();

  // Items: the machine with what stands on it.
  const creative = Game.new_creative(42, 4), stride = creative.item_model_floats();
  const blockId = Array.from({length: creative.block_count()}, (_, i) => i).find((i) => creative.block_name(i) === 'Drone Port');
  const named = (title) => [...creative.creative_items()].find((i) => creative.item_name(i) === title);
  const machines = [
    [named('Sensor'), 'sensor', 1, ['lens', 'needle', 'needle']],
    [named('Logic Bench'), 'logic_bench', 1, ['drum', ...Array(5).fill('lamp')]],
    ...[1, 2, 3, 4, 5].map((mk) => [creative.machine_item(blockId, mk - 1), 'drone_port', mk, ['rig', ...Array(mk === 5 ? 8 : 1).fill('head')]]),
  ];
  for (const [item, family, mk, parts] of machines) {
    const model = creative.item_model(item), found = [];
    for (let i = 10; i < model.length; i += stride) if (model[i] > 5) found.push(model[i] - 5);
    const ids = [`${family}-mk${mk}`, ...parts.map((part) => `${family}-${part}-mk${mk}`)].map((name) => recipes.find((r) => r.name === name).id);
    assert.deepEqual(found.sort((a, b) => a - b), ids.sort((a, b) => a - b), `${family} Mk${mk} item meshes`);
  }
  creative.free();
  console.log(`${wanted.length} signal and drone port meshes and ${machines.length} item models verified`);
}
