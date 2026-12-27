// Exercise the real renderer's batching against the committed pack, with a WebGL recorder in place of a GPU.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { HybridMeshes } from '../src/render/hybrid-meshes.ts';

const pack = readFileSync(new URL('../src/art/hybrid-meshes.bin', import.meta.url));
const ids = JSON.parse(readFileSync(new URL('../../tools/sculta/ids.json', import.meta.url), 'utf8'));
const id = ids['smelter-mk1'];
const all = new Float32Array(24), bounds = [0, 0, 0, 32, 32, 32];
const eye = [0, 0, 0], u = { u_mesh: 'mesh', u_round: 'round', u_offset: 'offset' }, prog = {};

function mockGL() {
  const gl = {
    ARRAY_BUFFER: 1, ELEMENT_ARRAY_BUFFER: 2, STATIC_DRAW: 3, STREAM_DRAW: 4, TRIANGLES: 5,
    SHORT: 6, UNSIGNED_BYTE: 7, UNSIGNED_INT: 8, UNSIGNED_SHORT: 9, FLOAT: 10,
    uploads: [], draws: [], uniforms: [],
    createBuffer: () => ({}), createVertexArray: () => ({}),
    getUniformLocation: (_, name) => name,
    bufferData(target, data, usage, offset, length) {
      if (length !== undefined) this.uploads.push({ target, usage, data: data.slice(offset, offset + length) });
    },
    bufferSubData(target, _dstByteOffset, data, offset, length) {
      if (length !== undefined) this.uploads.push({ target, usage: this.STATIC_DRAW, data: data.slice(offset, offset + length) });
    },
    drawElementsInstanced(_mode, indices, _type, _off, count) { this.draws.push({ indices, count }); },
    uniform1i(loc, value) { this.uniforms.push([loc, value]); },
  };
  for (const name of ['bindBuffer', 'bindVertexArray', 'enableVertexAttribArray', 'vertexAttribPointer',
    'vertexAttribIPointer', 'vertexAttribDivisor', 'uniform3f', 'uniform4fv', 'uniform3fv']) gl[name] = () => {};
  return gl;
}

function record(x, meshId = id) {
  const f = new Float32Array(8), w = new Uint32Array(f.buffer);
  f[0] = x;
  w[6] = 0x40000000 | meshId << 20 | 1;
  w[7] = 0x7fa12345;
  return f;
}

async function setup(beforeLoad = () => {}) {
  const gl = mockGL(), renderer = new HybridMeshes(gl, 8, Promise.resolve(pack.buffer.slice(pack.byteOffset, pack.byteOffset + pack.byteLength)));
  beforeLoad(renderer);
  await Promise.resolve();
  assert.equal(renderer.ready, true);
  return { gl, renderer };
}

test('static meshes spanning chunks are batched by ID, cached per view, and rebased; distant ones use their far shape', async () => {
  const { gl, renderer } = await setup(r => r.upsert(1, [0, 0, 0], bounds, record(1.25), 1));
  renderer.upsert(2, [32, 0, 0], bounds, record(2.5), 1);
  renderer.upsert(3, [96, 0, 0], bounds, record(3.75), 1);
  assert.equal(renderer.drawStatic(all, eye, u, prog), 2);
  assert.equal(gl.draws[0].count, 2);
  assert.ok(gl.draws[0].indices > 36);
  assert.equal(gl.draws[1].count, 1);
  assert.ok(gl.draws[1].indices > 36 && gl.draws[1].indices < gl.draws[0].indices / 2, 'a simpler shape, not a box');
  assert.equal(new Float32Array(gl.uploads[0].data.buffer)[8], 34.5);
  assert.equal(gl.uploads[0].data[15], 0x7fa12345);
  gl.uploads.length = 0;
  renderer.drawStatic(all, [1, 0, 0], u, prog);
  assert.equal(gl.uploads.length, 0, 'unchanged visible membership must not upload');
  renderer.drawStatic(all, eye, u, prog, 1);
  assert.equal(gl.uploads.length, 2, 'independent shadow view');
  gl.uploads.length = 0;
  renderer.drawStatic(all, eye, u, prog);
  assert.equal(gl.uploads.length, 0, 'shadow draw does not invalidate scene cache');
  renderer.remove(2);
  renderer.drawStatic(all, eye, u, prog);
  assert.deepEqual(gl.draws.at(-2), { indices: gl.draws[0].indices, count: 1 });
  renderer.remove(1);
  renderer.remove(3);
  assert.equal(renderer.drawStatic(all, eye, u, prog), 0);
});

test('dynamic batches skip boxes and unknown meshes, use far shapes, and retain full detail in ghost passes', async () => {
  const { gl, renderer } = await setup();
  const f = new Float32Array(40), w = new Uint32Array(f.buffer);
  for (const [i, x, mesh] of [[0, 1, id], [1, 4, id], [2, 100, id], [3, 5, 1023]]) {
    w.set(new Uint32Array(record(x, mesh).buffer), i * 8);
  }
  assert.equal(renderer.drawDynamic(f, 5, u, prog, false), 2);
  assert.equal(gl.draws[0].count, 2);
  assert.equal(gl.draws[1].count, 1);
  assert.ok(gl.draws[1].indices < gl.draws[0].indices);
  assert.equal(renderer.drawDynamic(f, 5, u, prog, true), 1);
  assert.deepEqual(gl.draws.at(-1), { indices: gl.draws[0].indices, count: 3 });
  assert.deepEqual(gl.uniforms.at(-1), ['mesh', 0], 'the mesh flag is reset for the next box pass');
});

test('a factory-sized synthetic load of actual belt rails retains the open tread at distance', async () => {
  const { gl, renderer } = await setup();
  // The benchmark save has ~4,600 belt cells. This checks batching and upload counts, not GPU speed.
  const beltId = ids['belt-mk1'];
  assert.ok(beltId);
  const cells = new Float32Array(100 * 8), words = new Uint32Array(cells.buffer);
  for (let i = 0; i < 100; i++) words.set(new Uint32Array(record(i % 32, beltId).buffer), i * 8);
  for (let k = 0; k < 46; k++) renderer.upsert(k, [32 * (k % 8), 0, 32 * Math.floor(k / 8)], bounds, cells, 100);
  assert.equal(renderer.drawStatic(all, eye, u, prog), 1);
  assert.deepEqual(gl.draws, [{ indices: 48 * 3, count: 4600 }], 'the far view keeps the authored rails');
  assert.equal(gl.draws.reduce((sum, d) => sum + d.count, 0), 4600);
  gl.uploads.length = 0;
  for (let i = 0; i < 60; i++) assert.equal(renderer.drawStatic(all, eye, u, prog), 1);
  assert.equal(gl.uploads.length, 0);
});
