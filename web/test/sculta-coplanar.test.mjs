import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {GPU_VERTEX, readMeshPack} from '../src/render/mesh-pack.ts';
import {extractTriangles, findCoplanarOverlaps} from '../../tools/sculta/coplanar.mjs';

function makeQuad(z, mat, flip = false) {
  const pts = flip
    ? [
        [0, 0, z],
        [0, 1, z],
        [1, 1, z],
        [1, 0, z],
      ]
    : [
        [0, 0, z],
        [1, 0, z],
        [1, 1, z],
        [0, 1, z],
      ];
  const n = flip ? [0, 0, -1] : [0, 0, 1];
  const data = pts.flatMap((p) => [p[0], p[1], p[2], 0, n[0], n[1], n[2], mat]);
  return {
    name: 'quad',
    center: [0, 0, 0],
    size: [1, 1, 1],
    data,
    indices: [0, 1, 2, 0, 2, 3],
  };
}

test('coplanar detector catches overlapping same-facing cross-material faces and ignores back-to-back touching faces', () => {
  const a = extractTriangles(makeQuad(0.5, 0, false), [0, 0, 0], 'boxA');
  const bSame = extractTriangles(makeQuad(0.501, 1, false), [0, 0, 0], 'boxB');
  const bClear = extractTriangles(makeQuad(0.506, 1, false), [0, 0, 0], 'boxClear');
  const bBack = extractTriangles(makeQuad(0.5, 1, true), [0, 0, 0], 'boxStacked');

  const hit = findCoplanarOverlaps(a, bSame, ['ivory', 'copper']).filter((h) => !h.sameMat);
  assert.equal(hit.length, 1, 'same-facing cross-material faces within 1 mm must be flagged');
  assert.ok(hit[0].totalArea > 0.99);

  const clear = findCoplanarOverlaps(a, bClear, ['ivory', 'copper']).filter((h) => !h.sameMat);
  assert.equal(clear.length, 0, 'faces separated by 6 mm must pass cleanly');

  const stacked = findCoplanarOverlaps(a, bBack, ['ivory', 'copper']).filter((h) => !h.sameMat);
  assert.equal(stacked.length, 0, 'opposite-facing stacked faces are back-face culled and must not be flagged');
});

test('every committed Sculta mesh in hybrid-meshes.bin has zero cross-material coplanar z-fighting overlaps', () => {
  const raw = fs.readFileSync('web/src/art/hybrid-meshes.bin');
  const pack = readMeshPack(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
  // The pack holds each mesh scaled to a unit box; its size in blocks is in the engine's tables.
  const sizes = new Map();
  for (const table of ['meshes', 'item_meshes']) {
    const rust = fs.readFileSync(`crates/engine/src/factory/sculta/${table}.rs`, 'utf8');
    for (const m of rust.matchAll(/mesh\((\d+), \[[^\]]*\], \[([^\]]*)\]\)/g)) sizes.set(+m[1], m[2].split(',').map(Number));
  }
  const violations = [];
  for (const mesh of pack.meshes) {
    const size = sizes.get(mesh.id);
    assert.ok(size?.every((s) => s > 0), `mesh ${mesh.id} has no size in the engine's tables`);
    const view = new DataView(mesh.vertices);
    const count = mesh.vertices.byteLength / GPU_VERTEX;
    const data = new Array(count * 8);
    for (let i = 0; i < count; i++) {
      const o = i * GPU_VERTEX;
      data[i * 8 + 0] = view.getInt16(o + 0, true) / 32767;
      data[i * 8 + 1] = view.getInt16(o + 2, true) / 32767;
      data[i * 8 + 2] = view.getInt16(o + 4, true) / 32767;
      data[i * 8 + 3] = 0;
      data[i * 8 + 4] = view.getInt16(o + 8, true) / 32767;
      data[i * 8 + 5] = view.getInt16(o + 10, true) / 32767;
      data[i * 8 + 6] = view.getInt16(o + 12, true) / 32767;
      data[i * 8 + 7] = view.getUint8(o + 14);
    }
    const tris = extractTriangles(
      {name: 'mesh#' + mesh.id, center: [0, 0, 0], size, data, indices: mesh.indices},
      [0, 0, 0],
      'mesh#' + mesh.id,
    );
    const hits = findCoplanarOverlaps(tris, null, pack.materials).filter((h) => !h.sameMat && h.sep <= 0.001);
    for (const h of hits) violations.push(h);
  }
  assert.deepEqual(violations, [], 'Found coplanar cross-material overlaps in hybrid-meshes.bin');
});
