// The sculpted animals (web/src/render/animal-meshes.ts): which way their faces look, closed seams, and the grazing pose
// (animal-poses.ts).

import assert from 'node:assert/strict';
import test from 'node:test';
import { buildAllSpeciesMeshes } from '../src/render/animal-meshes.ts';
import { fitPoses, grazePoint } from '../src/render/animal-poses.ts';
import { addLoft, makeBuilder } from '../src/render/sculpt.ts';

test('every non-degenerate triangle across all 4 species faces outward (CCW)', () => {
  const meshes = buildAllSpeciesMeshes();
  assert.equal(meshes.length, 4);
  for (let sp = 0; sp < meshes.length; sp++) {
    const { verts, indices } = meshes[sp];
    let checked = 0;
    let inverted = 0;
    for (let t = 0; t + 2 < indices.length; t += 3) {
      const i0 = indices[t] * 10;
      const i1 = indices[t + 1] * 10;
      const i2 = indices[t + 2] * 10;
      const e1x = verts[i1] - verts[i0], e1y = verts[i1 + 1] - verts[i0 + 1], e1z = verts[i1 + 2] - verts[i0 + 2];
      const e2x = verts[i2] - verts[i0], e2y = verts[i2 + 1] - verts[i0 + 1], e2z = verts[i2 + 2] - verts[i0 + 2];
      const cx = e1y * e2z - e1z * e2y;
      const cy = e1z * e2x - e1x * e2z;
      const cz = e1x * e2y - e1y * e2x;
      if (Math.hypot(cx, cy, cz) < 1e-7) continue; // pole cap degenerate triangle
      const nx = verts[i0 + 3] + verts[i1 + 3] + verts[i2 + 3];
      const ny = verts[i0 + 4] + verts[i1 + 4] + verts[i2 + 4];
      const nz = verts[i0 + 5] + verts[i1 + 5] + verts[i2 + 5];
      checked++;
      if (cx * nx + cy * ny + cz * nz < 0) inverted++;
    }
    assert.ok(checked > 200, `species ${sp} should have >200 triangles`);
    assert.equal(inverted, 0, `species ${sp} has ${inverted} inverted triangles`);
  }
});

test('a curled loft closes: the last point of every ring is the first', () => {
  const b = makeBuilder(), segs = 9, row = segs + 1;
  const sections = [[0, 1, 0.1, 0.1, 0.1], [0.5, 1, 0.2, 0.2, 0.2], [1, 1, 0.1, 0.1, 0.1]];
  addLoft(b, sections, 0, 0, 0, 0, { segs, steps: 1, curl: 0.02 });
  for (let i = 0; i < sections.length; i++) {
    const at = (s) => b.v.slice((i * row + s) * 10, (i * row + s) * 10 + 6);
    assert.deepEqual(at(0), at(segs), `ring ${i}`);
  }
});

test('a grazing head stays on its neck and reaches the grass without sinking into it', () => {
  buildAllSpeciesMeshes().forEach((m, sp) => {
    const [px, py] = m.headPivot, poll = [m.poll[0] - px, m.poll[1] - py];
    const [stretch, neck, head] = fitPoses(m, sp).graze;
    const pose = (g, at, isNeck) => grazePoint(at, poll, isNeck, stretch * g, neck * g, head * g);
    for (const g of [0.001, 0.3, 0.7, 1]) {
      const a = pose(g, poll, true), b = pose(g, poll, false);
      assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-9, `species ${sp}: the head leaves its neck at ${g}`);
    }
    const still = pose(1e-6, [0.1, 0.05], true);
    assert.ok(Math.hypot(still[0] - 0.1, still[1] - 0.05) < 1e-4, `species ${sp}: the neck jumps when grazing starts`);
    let low = Infinity;
    for (let i = 0; i < m.verts.length; i += 10) {
      if (m.verts[i + 6] !== 1) continue;
      low = Math.min(low, py + pose(1, [m.verts[i] - px, m.verts[i + 1] - py], false)[1]);
    }
    assert.ok(low > 0.02 && low < 0.06, `species ${sp}: the muzzle stops ${low} m up`);
  });
});
