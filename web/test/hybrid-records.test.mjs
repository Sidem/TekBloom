import assert from 'node:assert/strict';
import { test } from 'node:test';
import { authoredId, copyBoxChunk, farMeshBounds, MeshRecords, RecordReader } from '../src/render/hybrid-records.ts';

test('only tagged records expose a mesh ID, including the upper end of the ID range', () => {
  assert.equal(authoredId(0x3ff00000), 0);
  assert.equal(authoredId(0x40000000 | (1 << 20) | 63), 1);
  assert.equal(authoredId(0x40000000 | (1023 << 20) | 1023), 1023);
});

test('cross-chunk batching rebases coordinates and preserves all packed words, including NaNs', () => {
  const source = new Float32Array(16), words = new Uint32Array(source.buffer);
  source.set([0.125, 12.5, 31.75], 0);
  source.set([2.5, 4, 0.125], 8);
  words.set([0x7fa12345, 0xffc11234, 0xf0ff0011, 0x40100000, 0xfedcba98], 3);
  words.set([0x7fa12345, 0xffc11234, 0xf0ff0011, 0x40100000, 0xfedcba98], 11);
  const batch = new MeshRecords(8);
  batch.append(words, 0);
  batch.append(words, 8, 32, -32, 64);
  const f = new Float32Array(batch.words.buffer);
  assert.deepEqual([...f.slice(0, 3)], [0.125, 12.5, 31.75]);
  assert.deepEqual([...f.slice(8, 11)], [34.5, -28, 64.125]);
  assert.deepEqual([...batch.words.slice(3, 8)], [...words.slice(3, 8)]);
  assert.deepEqual([...batch.words.slice(11, 16)], [...words.slice(11, 16)]);
  const retained = batch.words;
  batch.clear();
  batch.append(words, 0);
  assert.equal(batch.length, 8);
  assert.strictEqual(batch.words, retained, 'warm dynamic batches must not allocate a new staging buffer');
  for (let i = 0; i < 20; i++) batch.append(words, 0);
  assert.equal(batch.length, 21 * 8);
  assert.deepEqual([...batch.words.slice(3, 8)], [...words.slice(3, 8)]);
});

test('reader reuses a full memory view for offset records but replaces it when memory grows', () => {
  const reader = new RecordReader(), memory = new WebAssembly.Memory({ initial: 1 });
  const a = new Float32Array(memory.buffer, 32, 8);
  const words = reader.view(a);
  assert.strictEqual(reader.view(new Float32Array(memory.buffer, 64, 8)), words);
  words[8 + 6] = 0x40100000;
  assert.equal(authoredId(words[a.byteOffset / 4 + 6]), 1);
  memory.grow(1);
  assert.notStrictEqual(reader.view(new Float32Array(memory.buffer, 32, 8)), words);
});

test('far LOD never replaces a static chunk touching the near sphere', () => {
  const bounds = [0, 0, 0, 32, 32, 32];
  assert.equal(farMeshBounds(64, 0, 0, bounds), false);
  assert.equal(farMeshBounds(65, 0, 0, bounds), true);
  assert.equal(farMeshBounds(-90, 0, 0, bounds), false);
  assert.equal(farMeshBounds(-97, 0, 0, bounds), true);
  assert.equal(farMeshBounds(48, 48, 0, bounds), true);
  assert.equal(farMeshBounds(-16, -16, -16, bounds), false);
});

test('ordinary static GPU regions exclude authored instances without changing bitfield payloads', () => {
  const f = new Float32Array(16), w = new Uint32Array(f.buffer);
  f.set([1, 2, 3], 8);
  w[6] = 0x40100000;
  w[15] = 0x7fa12345;
  const ordinary = copyBoxChunk(f, 2, 8, 32, 0, -32, true);
  assert.equal(ordinary.length, 8);
  assert.deepEqual([...ordinary.slice(0, 3)], [33, 2, -29]);
  assert.equal(new Uint32Array(ordinary.buffer)[7], 0x7fa12345);
  assert.equal(copyBoxChunk(f, 2, 8, 32, 0, -32).length, 16);
});
