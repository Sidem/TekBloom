// Geometric coplanar-triangle z-fighting detector for Sculta meshes.
// Checks every pair of same-facing coplanar triangles (both within a single mesh and between
// a body and its resting animated parts) using exact 2D Sutherland-Hodgman polygon intersection.
// Opposite-facing touching faces (e.g. stacked boxes sharing y = 0) are back-face culled by WebGL
// and intentionally ignored; same-facing coplanar overlaps within PLANE_EPS are reported.

export const PLANE_EPS = 0.0025; // blocks: faces closer than 2.5 mm along their shared normal risk depth fighting
const NORMAL_DOT = 0.999; // ~2.5 degrees
const MIN_OVERLAP_AREA = 1e-5; // blocks^2 (~3 mm x 3 mm)
const MIN_TRI_AREA = 1e-8;

function sub(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}
function dot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function len(a) {
  return Math.hypot(a[0], a[1], a[2]);
}

function planeBasis(n) {
  const ref = Math.abs(n[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0];
  const uRaw = cross(n, ref);
  const ul = len(uRaw);
  const u = [uRaw[0] / ul, uRaw[1] / ul, uRaw[2] / ul];
  const v = cross(n, u);
  return [u, v];
}

// Clip 2D polygon `poly` against the inside half-plane of directed edge `a -> b` (CCW: left side >= 0).
function clipEdge(poly, a, b) {
  const out = [];
  if (!poly.length) return out;
  const ex = b[0] - a[0];
  const ey = b[1] - a[1];
  const side = (p) => ex * (p[1] - a[1]) - ey * (p[0] - a[0]);
  let prev = poly[poly.length - 1];
  let prevS = side(prev);
  for (const cur of poly) {
    const curS = side(cur);
    if (curS >= 0) {
      if (prevS < 0) {
        const t = prevS / (prevS - curS);
        out.push([prev[0] + t * (cur[0] - prev[0]), prev[1] + t * (cur[1] - prev[1])]);
      }
      out.push(cur);
    } else if (prevS >= 0) {
      const t = prevS / (prevS - curS);
      out.push([prev[0] + t * (cur[0] - prev[0]), prev[1] + t * (cur[1] - prev[1])]);
    }
    prev = cur;
    prevS = curS;
  }
  return out;
}

function polyArea2D(poly) {
  let a = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return Math.abs(a) * 0.5;
}

// Extract game-unit triangles from an asset ({center, size, data, indices}), optionally rotated about X (hinge rest)
// and translated by `offset`.
export function extractTriangles(asset, offset = [0, 0, 0], sourceTag = asset.name, pitchRad = 0) {
  const {center, size, data, indices} = asset;
  const sp = Math.sin(pitchRad);
  const cp = Math.cos(pitchRad);
  const rotX = ([x, y, z]) => (pitchRad === 0 ? [x, y, z] : [x, cp * y - sp * z, sp * y + cp * z]);
  const tris = [];
  for (let k = 0; k < indices.length; k += 3) {
    const pts = [];
    let mat = -1;
    for (let j = 0; j < 3; j++) {
      const base = indices[k + j] * 8;
      const local = [
        data[base] * size[0] + center[0],
        data[base + 1] * size[1] + center[1],
        data[base + 2] * size[2] + center[2],
      ];
      const p = rotX(local);
      pts.push([p[0] + offset[0], p[1] + offset[1], p[2] + offset[2]]);
      mat = data[base + 7];
    }
    const e1 = sub(pts[1], pts[0]);
    const e2 = sub(pts[2], pts[0]);
    const cr = cross(e1, e2);
    const crLen = len(cr);
    if (crLen < MIN_TRI_AREA * 2) continue;
    const n = [cr[0] / crLen, cr[1] / crLen, cr[2] / crLen];
    const d = dot(n, pts[0]);
    const mid = [
      (pts[0][0] + pts[1][0] + pts[2][0]) / 3,
      (pts[0][1] + pts[1][1] + pts[2][1]) / 3,
      (pts[0][2] + pts[1][2] + pts[2][2]) / 3,
    ];
    const min = [0, 1, 2].map((a) => Math.min(pts[0][a], pts[1][a], pts[2][a]));
    const max = [0, 1, 2].map((a) => Math.max(pts[0][a], pts[1][a], pts[2][a]));
    tris.push({pts, n, d, mid, min, max, mat, sourceTag});
  }
  return tris;
}

function overlapArea(t1, t2) {
  const [u, v] = planeBasis(t1.n);
  const o = t1.pts[0];
  const proj = (p) => {
    const r = sub(p, o);
    return [dot(r, u), dot(r, v)];
  };
  let p1 = t1.pts.map(proj);
  // Ensure p1 is CCW in (u, v) so clipEdge keeps the interior.
  const cross2 = (p1[1][0] - p1[0][0]) * (p1[2][1] - p1[0][1]) - (p1[1][1] - p1[0][1]) * (p1[2][0] - p1[0][0]);
  if (cross2 < 0) p1 = [p1[0], p1[2], p1[1]];
  let poly = t2.pts.map(proj);
  for (let i = 0; i < 3; i++) {
    poly = clipEdge(poly, p1[i], p1[(i + 1) % 3]);
    if (poly.length < 3) return 0;
  }
  return polyArea2D(poly);
}

// Find all coplanar same-facing overlapping triangle pairs within `trisA` (if `trisB` is null)
// or between `trisA` and `trisB`. Groups hits by (normal bucket, plane offset, matA, matB) for concise reports.
export function findCoplanarOverlaps(trisA, trisB = null, materialNames = []) {
  const sameList = trisB === null;
  const listB = sameList ? trisA : trisB;
  const groups = new Map();

  for (let i = 0; i < trisA.length; i++) {
    const a = trisA[i];
    const startJ = sameList ? i + 1 : 0;
    for (let j = startJ; j < listB.length; j++) {
      const b = listB[j];
      if (dot(a.n, b.n) < NORMAL_DOT) continue;
      // Plane separation check along a.n (using b's centroid and all 3 vertices).
      const sep = Math.abs(dot(a.n, b.mid) - a.d);
      if (sep > PLANE_EPS) continue;
      // AABB overlap check (padded by PLANE_EPS).
      if (
        a.max[0] + PLANE_EPS < b.min[0] ||
        b.max[0] + PLANE_EPS < a.min[0] ||
        a.max[1] + PLANE_EPS < b.min[1] ||
        b.max[1] + PLANE_EPS < a.min[1] ||
        a.max[2] + PLANE_EPS < b.min[2] ||
        b.max[2] + PLANE_EPS < a.min[2]
      ) {
        continue;
      }
      const area = overlapArea(a, b);
      if (area < MIN_OVERLAP_AREA) continue;

      const matA = materialNames[a.mat] ?? String(a.mat);
      const matB = materialNames[b.mat] ?? String(b.mat);
      const [m0, m1] = matA <= matB ? [matA, matB] : [matB, matA];
      const nKey = a.n.map((v) => Math.round(v * 20)).join(',');
      const dKey = Math.round(a.d * 200);
      const key = `${a.sourceTag}|${b.sourceTag}|${nKey}|${dKey}|${m0}|${m1}`;
      let g = groups.get(key);
      if (!g) {
        g = {
          a: a.sourceTag,
          b: b.sourceTag,
          matA: m0,
          matB: m1,
          sameMat: m0 === m1,
          normal: a.n.map((v) => +v.toFixed(3)),
          plane: +a.d.toFixed(4),
          sep: +sep.toFixed(5),
          totalArea: 0,
          pairs: 0,
          sampleAt: a.mid.map((v) => +v.toFixed(3)),
        };
        groups.set(key, g);
      }
      g.totalArea += area;
      g.pairs += 1;
      g.sep = Math.min(g.sep, +sep.toFixed(5));
    }
  }
  return [...groups.values()];
}

// Compute game-frame offset of an animated part at its rest pose (matching hybrid.rs).
function restPoseOffset(motion) {
  // Motion pivot/axis in registry.mjs are still in Sculta Z-up; convert to game Y-up: [x, z, -y].
  const game = ([x, y, z]) => [x, z, -y];
  const pivot = game(motion.pivot);
  if (motion.kind === 'slide') {
    const axis = game(motion.axis);
    return [pivot[0] + axis[0] * motion.rest, pivot[1] + axis[1] * motion.rest, pivot[2] + axis[2] * motion.rest];
  }
  return pivot;
}

/**
 * Audit every compiled asset for:
 *  1. Internal coplanar same-facing overlapping faces (within a single mesh).
 *  2. Body vs resting animated part coplanar overlaps (when motion.rest == 0 for hinge, or any spin/slide).
 * Throws an assertion error if any coplanar overlap is found.
 */
export function checkCoplanar(assets, materialNames) {
  const hits = [];
  const triCache = new Map();
  for (const a of assets) {
    const tris = extractTriangles(a);
    triCache.set(a.name, tris);
    hits.push(...findCoplanarOverlaps(tris, null, materialNames));
  }
  // Check body vs resting animated parts for each family & tier (including hinged rest poses).
  for (const part of assets) {
    if (!part.motion) continue;
    const body = assets.find((a) => a.family === part.family && a.tier === part.tier && a.part === 'body');
    if (!body) continue;
    const bodyTris = triCache.get(body.name);
    const pitch = part.motion.kind === 'hinge' ? part.motion.rest : 0;
    const partTris = extractTriangles(part, restPoseOffset(part.motion), part.name, pitch);
    hits.push(...findCoplanarOverlaps(bodyTris, partTris, materialNames));
  }
  return hits;
}

/**
 * Enforces zero cross-material coplanar z-fighting overlaps across all compiled Sculta meshes
 * (internal faces and body-vs-resting-part faces). Called by `tools/sculta/build.mjs` on every build/check.
 */
export function assertNoCoplanarOverlaps(assets, materialNames) {
  const cross = checkCoplanar(assets, materialNames).filter((h) => !h.sameMat);
  if (!cross.length) return;
  const lines = cross.slice(0, 20).map(
    (h) =>
      `  ${h.a === h.b ? h.a : `${h.a} <-> ${h.b}`}: ${h.matA} vs ${h.matB} ` +
      `n=${JSON.stringify(h.normal)} sep=${h.sep} area=${h.totalArea.toFixed(4)} at=${JSON.stringify(h.sampleAt)}`,
  );
  throw new Error(
    `Found ${cross.length} coplanar cross-material z-fighting overlap(s) (plane eps ${PLANE_EPS} blocks):\n` +
      lines.join('\n') +
      (cross.length > 20 ? `\n  ... and ${cross.length - 20} more` : ''),
  );
}
