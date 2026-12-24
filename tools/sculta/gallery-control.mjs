// Signals and drones gallery: Sensors in all nine modes on and off, reading the weather and in a wired chain, Logic Benches
// idle, stopped at a wrong step and solved, and Drone Ports Mk1-Mk5 with their drones at home, with cargo drones and no
// power, and two sending drones out to build.
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {initSync, Game} from '../../web/src/wasm/engine.js';

export const controlGallery = 'artifacts/sculta/TekBloom-Control.ocworld';
export const controlFamilies = ['sensor', 'logic_bench', 'drone_port'];
export const Y = 141;
/** Modes (`LogicOp`): every one twice, hearing channel 1 (on) in the first row and channel 2 (off) in the second. */
export const MODES = 9;
export const modeX = (op) => -16 + op * 4;
export const MODE_ROWS = [[-16, 1], [-20, 2]];
/** Readings (`StatKind`) in a row, one heading after the other. */
export const READING_Z = -24;
export const readings = [3, 4, 5, 6, 7, 1].map((stat, k) => ({x: -10 + k * 4, stat, dir: k % 4}));
/** A switch, a NOT and an AND on one wire. */
export const chain = [[-28, -16], [-26, -13], [-24, -16]];
/** Benches by the x of their middle: `[x, z, facing, state]`. */
export const benches = [[-14, -6, 0, 'idle'], [-5, -6, 0, 'wrong'], [4, -6, 0, 'solved'], [13, -6, 1, 'idle'], [20, -6, 2, 'idle'], [27, -6, 3, 'idle']];
/** Ports `[x, z, tier, facing, kind]`: drones at home, cargo drones without power, busy ones with a box to build from. */
export const ports = [
  ...[0, 1, 2, 3, 4].map((t) => [-20 + t * 10, 16, t, 0, 'home']),
  ...[0, 1, 2, 3, 4].map((t) => [-20 + t * 10, 5, t, (t + 1) % 4, 'cargo']),
  [-32, 16, 2, 0, 'busy'], [32, 16, 4, 0, 'busy'],
];
const UNLINKED = 0x80;

export function writeControlGallery() {
  initSync({module: readFileSync(new URL('../../web/src/wasm/engine_bg.wasm', import.meta.url))});
  const g = Game.new_creative(42, 4);
  const step = (n) => {
    for (let i = 0; i < n; i++) {
      g.update(1 / 60);
      g.begin_work();
      while (g.work_step()) {}
      while (g.next_event()) {}
      while (g.next_static_box_event()) {}
    }
  };
  for (let i = 0; i < 10000 && !g.ready(); i++) step(1);
  assert(g.ready());
  const blocks = new Map(Array.from({length: g.block_count()}, (_, i) => [g.block_name(i), i]));
  const items = new Map([...g.creative_items()].map((i) => [g.item_name(i), i]));
  const get = (map, name) => {
    assert(map.has(name), name);
    return map.get(name);
  };
  const names = ['Sensor', 'Logic Bench', 'Drone Port', 'Power Pole', 'Coal Generator', 'Storage Box', 'Concrete', 'Sign'];
  const [sensor, bench, port, pole, generator, box, concrete, sign] = names.map((n) => get(blocks, n));
  const [drone, courier, coal] = ['Drone', 'Cargo Drone', 'Charcoal'].map((n) => get(items, n));
  const put = (x, z, id, dir = 0, tier = 0) => {
    if (tier) g.place_item_at(x, Y, z, g.machine_item(id, tier), dir);
    else g.place_at(x, Y, z, id, dir);
    assert.equal(g.block_at(x, Y, z), id, `${g.block_name(id)} at ${x},${z}`);
  };
  const wire = (ax, az, bx, bz) => g.connect_at(ax, Y, az, bx, Y, bz);
  const label = (x, z, text) => {
    put(x, z, sign);
    g.edit_sign(x, Y, z, text, 0x17343b, 0xf2e6cf);
  };

  g.teleport(0.5, Y + 8, 0.5);
  step(120);
  g.fill_blocks(-40, Y, -32, 42, Y + 14, 46, get(blocks, 'Air'));
  g.fill_blocks(-40, Y - 3, -32, 42, Y - 2, 46, get(blocks, 'Dirt'));
  g.fill_blocks(-40, Y - 1, -32, 42, Y - 1, 46, get(blocks, 'Grass'));
  g.skip_time(((10.3 / 24 - g.time_of_day() + 1) % 1) * g.day_seconds());

  // Sensors: two switches drive the channels the rows hear.
  const set = (x, z, dir, stat, op, out = 0, a = 0) => {
    put(x, z, sensor, dir);
    g.run_ticks(1);
    const [, on, off] = g.logic_op_dials(op), dials = g.logic_stat_dials(stat);
    const [lo, hi] = op ? [on, off] : dials.length ? dials : [40, 60];
    g.configure_sensor(x, Y, z, stat, op, lo, hi, out, a, 0);
    g.run_ticks(2);
    assert.equal(g.sensor_state(x, Y, z)[2], op, `Mode of the sensor at ${x},${z}`);
  };
  const flip = (x, z, on) => {
    if (g.sensor_state(x, Y, z)[0] === Number(on)) return;
    g.flip_switch(x, Y, z);
    g.run_ticks(2);
    assert.equal(g.sensor_state(x, Y, z)[0], Number(on), `Switch at ${x},${z}`);
  };
  for (const [z, channel] of MODE_ROWS) {
    for (let op = 0; op < MODES; op++) {
      set(modeX(op), z, 2, 4, op, op === 1 ? channel : op === 4 ? 2 + channel : 0, op > 2 ? channel : 0);
      if (channel === 1) label(modeX(op), z + 2, g.logic_op_name(op));
    }
    flip(modeX(1), z, channel === 1);
  }
  for (const {x, stat, dir} of readings) set(x, READING_Z, dir, stat, 0);
  chain.forEach(([x, z], k) => set(x, z, 1, 0, [1, 5, 3][k]));
  wire(...chain[0], ...chain[1]);
  wire(...chain[1], ...chain[2]);
  flip(...chain[0], false);
  g.run_ticks(5);
  assert.equal(g.sensor_state(chain[2][0], Y, chain[2][1])[0], 1, 'The chain carries its signal');

  for (const [x, z, dir, state] of benches) {
    put(x, z, bench, dir);
    g.run_ticks(1);
    g.bench_pick(x, Y, z, state === 'idle' ? 4 : 0);
    g.run_ticks(1);
    if (state === 'idle') {
      g.bench_flip(x, Y, z, 0);
      g.run_ticks(1);
      continue;
    }
    // Facing 0 the posts A B C X Y run from west to east.
    let west = x;
    while (g.machine_name(west - 1, Y, z) === 'Logic Bench') west--;
    if (state === 'solved') wire(west, z, west + 3, z);
    g.bench_run(x, Y, z);
    g.run_ticks(260);
    assert.equal(g.bench_state(x, Y, z)[1], state === 'solved' ? 4 : 3, `The ${state} bench`);
  }

  // Ports: each on its own pole and generators, but for the row without power.
  for (const [x, z, tier, dir, kind] of ports) {
    put(x, z, port, dir, tier);
    if (kind !== 'cargo') {
      put(x - 4, z - 4, pole, UNLINKED, 2);
      wire(x - 4, z - 4, x, z);
      for (let k = 0; k < 4; k++) {
        put(x - 3 + k, z - 5, generator);
        g.stock_at(x - 3 + k, Y, z - 5, coal, 400);
        wire(x - 4, z - 4, x - 3 + k, z - 5);
      }
    }
    label(x, z + 4, `Mk${tier + 1}`);
    const count = [4, 8, 7, 5, 6][tier];
    assert(g.stock_at(x, Y, z, kind === 'cargo' ? courier : drone, count) > 0, `Drones for the port at ${x},${z}`);
    if (kind !== 'busy') continue;
    let east = x;
    while (g.machine_name(east + 1, Y, z).startsWith('Drone Port')) east++;
    put(east + 1, z, box);
    g.stock_at(east + 1, Y, z, get(items, 'Concrete'), 800);
    for (let gx = x - 6; gx < x + 6; gx++) for (let gz = 34; gz < 42; gz++) for (let up = 0; up < 3; up++) g.ghost_at(gx, Y + up, gz, concrete, 0);
  }
  g.run_ticks(240);
  for (const [x, z, , , kind] of ports) {
    const status = g.machine_status(x, Y, z), out = Number(/, (\d+) out/.exec(status)?.[1]);
    assert.equal(out > 0, kind === 'busy', `${kind} port at ${x},${z}: ${status}`);
    assert.equal(/No power/.test(status), kind === 'cargo', status);
  }
  g.toggle_fly();
  g.teleport(0.5, Y + 9, 30.5);
  g.set_look(0, -0.4);
  step(20);
  mkdirSync('artifacts/sculta', {recursive: true});
  writeFileSync(controlGallery, gzipSync(g.save()));
  console.log('Saved', controlGallery);
  g.free();
}
