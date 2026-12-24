// Verifies the families that stand in the yard worlds (`npm run art:gallery -- --yard=<name>`, gallery-yard.mjs): every body
// and moving part of a block recipe is drawn by the engine, and every item recipe is the model of an item. A machine that
// cannot stand in a yard (it needs a town, water or an elevator site) is planted as a drone ghost, which shows its body.
import fs from 'node:fs';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import {Game} from '../../web/src/wasm/engine.js';
import {recipes} from './registry.mjs';
import {feedYard, placed, yards, Y} from './gallery-yard.mjs';

/** Machines with rules a yard cannot meet: only their bodies are checked, as ghosts. */
const GHOSTS = {town_depot: 'Town Depot', fishing_platform: 'Fishing Platform', elevator_anchor: 'Elevator Anchor'};
const MESH = 0x40000000;
/** Past the last item id: ids without a model give an empty one. */
const ITEMS = 4096;

/** Checks every recipe of a family that is not in `others` (families another gallery world verifies). */
export function verifyYards(w, others) {
  const seen = new Set();
  const collect = (ptr, count) => {
    const v = new Uint32Array(w.memory.buffer, ptr, count * 8);
    for (let n = 6; n < v.length; n += 8) if (v[n] & MESH) seen.add((v[n] >>> 20) & 1023);
  };
  for (const name of Object.keys(yards)) {
    const g = Game.load(zlib.gunzipSync(fs.readFileSync(`artifacts/sculta/TekBloom-Yard-${name}.ocworld`)), 6);
    const step = (n) => {
      for (let i = 0; i < n; i++) {
        g.update(1 / 60);
        g.begin_work();
        while (g.work_step()) {}
        while (g.next_event()) {}
        while (g.next_static_box_event()) collect(g.static_box_ptr(), g.static_box_count());
        collect(g.mesh_instance_ptr(), g.mesh_instance_count());
      }
    };
    feedYard(g, name);
    g.run_ticks(300);
    step(120);
    // Moving parts are drawn near the camera only: visit every machine.
    for (const r of placed(name)) {
      g.teleport(r.x + 0.5, Y + 4, r.z + r.wide + 3.5);
      g.set_look(0, -0.5);
      step(4);
    }
    if (name === 'town') {
      const blocks = new Map(Array.from({length: g.block_count()}, (_, i) => [g.block_name(i), i]));
      Object.values(GHOSTS).forEach((label, i) => {
        assert(blocks.has(label), label);
        g.ghost_at(-12 + i * 12, Y, 30, blocks.get(label), 0);
      });
      g.teleport(0.5, Y + 5, 42.5);
      g.set_look(0, -0.4);
      for (let i = 0; i < 30; i++) { step(1); collect(g.ghost_ptr(), g.ghost_count()); }
      for (let item = 0; item < ITEMS; item++) {
        const model = g.item_model(item), stride = g.item_model_floats();
        for (let i = 10; i < model.length; i += stride) if (model[i] > 5) seen.add(model[i] - 5);
      }
    }
    g.free();
  }
  const wanted = recipes.filter((r) => !others.has(r.family) && !r.variant && (r.part === 'body' || (r.motion && !(r.family in GHOSTS))));
  // A `live` part shows only while its machine works, and some need a whole plant around them to work: those are named.
  const missing = wanted.filter((r) => !seen.has(r.id));
  assert.deepEqual(missing.filter((r) => !r.motion?.live).map((r) => r.name), [], 'Never drawn');
  if (missing.length) console.log('Not at work in the yards: ' + missing.map((r) => r.name).join(', '));
  console.log(`${wanted.length - missing.length} of ${wanted.length} bodies and moving parts of ${new Set(wanted.map((r) => r.family)).size} families drawn in ${Object.keys(yards).length} yards`);
}