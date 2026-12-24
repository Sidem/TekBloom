// Tests for the binary Sculta mesh pack, run with `node --test web/test/*.test.mjs`: what tools/sculta/pack.mjs writes,
// web/src/render/mesh-pack.ts reads back (positions and normals within one 16-bit step, material names and indices
// exact), the committed pack decodes and names only palette materials, and the shader table encodes each kind.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { packMeshes } from '../../tools/sculta/pack.mjs';
import { GPU_VERTEX, linearColour, MESH_DYES, meshMaterials, readMeshPack } from '../src/render/mesh-pack.ts';

const arrayBuffer = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
const palette = JSON.parse(readFileSync(new URL('../src/art/mesh-palette.json', import.meta.url), 'utf8'));

test('a packed mesh reads back within one step, with exact materials and indices', () => {
  const data = [
    -0.5, 0.5, 0.25, 0, 0, 2.5, 0, 2,
    0.5, -0.5, -0.125, 0, 1.2, 0, -1.6, 0,
    0, 0, 0.5, 0, 0, 0, -3, 1,
  ];
  const pack = readMeshPack(arrayBuffer(packMeshes([{ id: 777, data, indices: [0, 1, 2] }], ['ivory', 'tier', 'status_lamp'])));
  assert.deepEqual(pack.materials, ['ivory', 'tier', 'status_lamp']);
  const [mesh] = pack.meshes;
  assert.equal(mesh.id, 777);
  assert.deepEqual([...mesh.indices], [0, 1, 2]);
  const v = new DataView(mesh.vertices);
  assert.equal(mesh.vertices.byteLength, 3 * GPU_VERTEX);
  for (let i = 0; i < 3; i++) {
    const d = data.slice(i * 8, i * 8 + 8), o = i * GPU_VERTEX;
    for (let a = 0; a < 3; a++) assert.ok(Math.abs(v.getInt16(o + a * 2, true) / 32767 - d[a]) <= 0.5 / 32767);
    const len = Math.hypot(d[4], d[5], d[6]);
    for (let a = 0; a < 3; a++) assert.ok(Math.abs(v.getInt16(o + 8 + a * 2, true) / 32767 - d[4 + a] / len) <= 0.5 / 32767);
    assert.equal(v.getUint8(o + 14), d[7]);
  }
});

test('the committed pack decodes and every material it names is in the palette', () => {
  const pack = readMeshPack(arrayBuffer(readFileSync(new URL('../src/art/hybrid-meshes.bin', import.meta.url))));
  assert.ok(pack.meshes.length > 0);
  assert.equal(new Set(pack.meshes.map((m) => m.id)).size, pack.meshes.length);
  for (const name of pack.materials) assert.ok(palette.materials[name], `material ${name} missing from mesh-palette.json`);
  for (const m of pack.meshes) assert.ok(m.indices.length > 0 && m.indices.length % 3 === 0);
});

test('all four folded rail meshes leave an open tread and contain a runtime tier material', () => {
  const pack = readMeshPack(arrayBuffer(readFileSync(new URL('../src/art/hybrid-meshes.bin', import.meta.url))));
  const ids = JSON.parse(readFileSync(new URL('../../tools/sculta/ids.json', import.meta.url), 'utf8'));
  for (let tier = 1; tier <= 4; tier++) {
    const m = pack.meshes.find(m => m.id === ids['belt-mk' + tier]);
    assert.ok(m);
    const v = new DataView(m.vertices);
    const x = i => v.getInt16(i * GPU_VERTEX, true) / 32767;
    for (let i = 0; i < m.indices.length; i += 3) {
      const xs = [...m.indices.slice(i, i + 3)].map(x);
      assert.ok(xs.every(x => x >= .4199) || xs.every(x => x <= -.4199), 'triangle obstructs the tread');
    }
    const material = new Set([...m.indices].map(i => pack.materials[v.getUint8(i * GPU_VERTEX + 14)]));
    assert.ok(material.has('tier'));
    assert.ok(material.has(tier <= 2 ? 'petrol' : 'ivory'));
  }
});

test('corner rails are low-poly, join the straight rails at both edges and leave the item path open', () => {
  const pack = readMeshPack(arrayBuffer(readFileSync(new URL('../src/art/hybrid-meshes.bin', import.meta.url))));
  const ids = JSON.parse(readFileSync(new URL('../../tools/sculta/ids.json', import.meta.url), 'utf8'));
  for (let tier = 1; tier <= 4; tier++) {
    const m = pack.meshes.find(m => m.id === ids['belt-corner-mk' + tier]);
    assert.ok(m && m.indices.length / 3 <= 36);
    const v = new DataView(m.vertices), vertices = new Set(m.indices);
    const coord = (i, off) => v.getInt16(i * GPU_VERTEX + off, true) / 32767;
    const points = [...vertices].map(i => [coord(i, 0), coord(i, 4)]);
    for (const [x, z] of points) assert.ok(Math.hypot(x + .5, z + .5) >= .9199, 'rail vertex on item path');
    for (const end of [[-.5,.42],[-.5,.5],[.42,-.5],[.5,-.5]])
      assert.ok(points.some(p=>Math.hypot(p[0]-end[0],p[1]-end[1]) < .0001), 'missing straight rail join');
    const material = new Set([...vertices].map(i => pack.materials[v.getUint8(i * GPU_VERTEX + 14)]));
    assert.ok(material.has('tier') && material.has(tier <= 2 ? 'petrol' : 'ivory'));
  }
});

test('the material table encodes colour, glow and kind', () => {
  const t = meshMaterials(['petrol', 'tier_lamp', 'status_lamp', 'nope'], palette.materials);
  assert.deepEqual([...t.slice(0, 3)].map((v) => +v.toFixed(5)), linearColour('#153239').map((v) => +v.toFixed(5)));
  assert.equal(t[3], 0, 'own colour, no glow');
  assert.ok(Math.abs(t[7] - (2 + 0.6)) < 1e-6, 'tier colour, glow 0.6');
  assert.equal(t[11], 4 + 1, 'status lamp, glow 1');
  assert.deepEqual([...t.slice(12, 16)], [1, 0, 1, 0], 'unknown name shows magenta');
  assert.deepEqual(linearColour('#FFFFFF'), [1, 1, 1]);
});

test('a dyed part takes its colour from the item as kind 4, and the shader holds every dye', () => {
  assert.equal(meshMaterials(['dye'], palette.materials)[3], 2 * 4);
  const dyes = Object.values(palette.dyes);
  assert.ok(dyes.length > 0 && dyes.length <= MESH_DYES, `${dyes.length} dyes`);
  for (const d of dyes) assert.match(d, /^#[0-9A-F]{6}$/);
});

test('molten metal is a heat material: it glows its own colour as kind 3', () => {
  const [r, g, b, w] = meshMaterials(['molten'], palette.materials);
  assert.ok(r > g && g > b, 'an orange, not the magenta of a missing name');
  assert.ok(Math.abs(w - (palette.materials.molten.glow + 2 * 3)) < 1e-6);
});
