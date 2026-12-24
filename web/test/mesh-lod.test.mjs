// The far shape of every complex mesh in the committed pack (web/src/render/mesh-lod.ts): fewer triangles, the same
// outline within a grid cell, no material the full mesh lacks, and faces still turned outward.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { farShape } from '../src/render/mesh-lod.ts';
import { GPU_VERTEX, readMeshPack } from '../src/render/mesh-pack.ts';

const file = readFileSync(new URL('../src/art/hybrid-meshes.bin', import.meta.url));
const pack = readMeshPack(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
const complex = pack.meshes.filter((m) => m.indices.length > 72 * 3);

function describe({ vertices, indices }) {
  const v = new DataView(vertices), lo = [1, 1, 1], hi = [-1, -1, -1], materials = new Set();
  let volume = 0;
  const p = (i) => [0, 2, 4].map((o) => v.getInt16(i * GPU_VERTEX + o, true) / 32767);
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [p(indices[i]), p(indices[i + 1]), p(indices[i + 2])];
    for (const q of [a, b, c]) q.forEach((x, k) => { lo[k] = Math.min(lo[k], x); hi[k] = Math.max(hi[k], x); });
    volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
    materials.add(v.getUint8(indices[i] * GPU_VERTEX + 14));
  }
  return { lo, hi, volume, materials };
}

test('every far shape is simpler but keeps its outline, materials and winding', () => {
  assert.ok(complex.length > 100);
  let before = 0, after = 0;
  for (const mesh of complex) {
    const low = farShape(mesh.vertices, mesh.indices), a = describe(mesh), b = describe(low);
    before += mesh.indices.length;
    after += low.indices.length;
    assert.ok(low.indices.length <= mesh.indices.length && low.indices.length > 36, `mesh ${mesh.id}: ${low.indices.length / 3} triangles`);
    for (let k = 0; k < 3; k++) {
      assert.ok(Math.abs(a.lo[k] - b.lo[k]) <= 0.1 && Math.abs(a.hi[k] - b.hi[k]) <= 0.1, `mesh ${mesh.id} lost its outline`);
    }
    for (const m of b.materials) assert.ok(a.materials.has(m));
    assert.ok(Math.sign(a.volume) === Math.sign(b.volume), `mesh ${mesh.id} is inside out`);
  }
  assert.ok(after < before / 2, `${after / 3} of ${before / 3} triangles`);
});
