// Keeps solids of different colours from sharing a face, which would flicker: where two same-facing faces lie in one
// plane, the smaller solid's face is pushed out a hair, as one would by hand. Runs on a mesh's corners before they are
// packed (build.mjs); coplanar.mjs still checks the result. A mesh without such faces is left exactly as it was.
import {PLANE_EPS, NORMAL_DOT, triangle, overlaps} from './coplanar.mjs';

/** How far apart two faces end up. */
const GAP = PLANE_EPS + .0007;
/** Faces this close are moved: a little more than the check allows, as the packed numbers are rounded. */
const NEAR = PLANE_EPS + .00005;
const PASSES = 12;

/**
 * `vertices`: `[xyz, normal, material]`, three a triangle, changed in place. `solids`: the solid each triangle belongs
 * to. `fixed`: triangles of the body the mesh rests on, in its own frame; they stay and the mesh gives way.
 */
export function separate(vertices, solids, fixed = []) {
  const size = sizes(vertices, solids);
  for (let pass = 0; pass < PASSES; pass++) {
    const tris = [];
    for (let t = 0; t < solids.length; t++) {
      const made = triangle([0, 1, 2].map((k) => vertices[t * 3 + k][0]), vertices[t * 3][2]);
      if (made) tris.push({...made, solid: solids[t]});
    }
    const pushes = new Map();
    const push = (mover, other) => {
      const ahead = mover.d - dot(mover.n, other.mid);
      const key = mover.solid + '|' + mover.n.map((v) => v.toFixed(3)) + '|' + mover.d.toFixed(4);
      const by = GAP - ahead, had = pushes.get(key);
      if (!had || had.by < by) pushes.set(key, {solid: mover.solid, n: mover.n, d: mover.d, by});
    };
    for (let i = 0; i < tris.length; i++) {
      const a = tris[i];
      for (let j = i + 1; j < tris.length; j++) {
        const b = tris[j];
        if (a.mat === b.mat || dot(a.n, b.n) < NORMAL_DOT || !overlaps(a, b, NEAR)) continue;
        const first = size.get(a.solid) - size.get(b.solid) || b.solid - a.solid;
        if (first < 0) push(a, b); else push(b, a);
      }
      for (const b of fixed) if (a.mat !== b.mat && dot(a.n, b.n) >= NORMAL_DOT && overlaps(a, b, NEAR)) push(a, b);
    }
    if (!pushes.size) return;
    const moves = new Map();
    for (const {solid, n, d, by} of pushes.values()) {
      for (let v = 0; v < vertices.length; v++) {
        if (solids[Math.floor(v / 3)] !== solid || Math.abs(dot(n, vertices[v][0]) - d) > 1e-4) continue;
        const had = moves.get(v) ?? [0, 0, 0];
        moves.set(v, had.map((m, k) => m + n[k] * by));
      }
    }
    for (const [v, by] of moves) vertices[v][0] = vertices[v][0].map((x, k) => x + by[k]);
  }
}

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** Each solid's extent: the smaller of two is the detail that stands out. */
function sizes(vertices, solids) {
  const box = new Map();
  vertices.forEach(([p], v) => {
    const s = solids[Math.floor(v / 3)], b = box.get(s) ?? box.set(s, [[...p], [...p]]).get(s);
    p.forEach((x, k) => { b[0][k] = Math.min(b[0][k], x); b[1][k] = Math.max(b[1][k], x); });
  });
  return new Map([...box].map(([s, [lo, hi]]) => [s, Math.hypot(...hi.map((x, k) => x - lo[k]))]));
}
