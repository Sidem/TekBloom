// The far version of an authored mesh, made at runtime from the full one: vertices that fall in the same cell of a small
// grid over the mesh's bounds become one, and the triangles that collapse are dropped. So a distant machine keeps its
// outline and its materials (tier, lamps and heat too) for a fraction of the triangles. A mesh of thin parts (a claw, a
// frame) that would fold flat or lose its tip gets a finer grid, or stays as it is. No authoring step and no bytes in the pack. Pure data in and out; hybrid-meshes.ts decides when to use it.
import { GPU_VERTEX } from './mesh-pack.ts';

/** Grid cells along each side of the bounds: one is about a pixel on a one-block machine where the far view begins. The
 * first that keeps `KEEPS` of the mesh's volume, and every side of it within `REACH` (a block unit is 32768), is used. */
const GRIDS = [10, 16, 24];
const KEEPS = 0.3;
const REACH = 2900;

interface Shape {
  vertices: ArrayBuffer;
  indices: Uint16Array;
}

/** The simplified copy of a mesh in the pack's vertex format (`mesh-pack.ts`). */
export function farShape(vertices: ArrayBuffer, indices: Uint16Array): Shape {
  const full = { vertices, indices }, least = volume(full) * KEEPS, sides = bounds(full);
  for (const cells of GRIDS) {
    const low = merged(full, cells);
    if (volume(low) >= least && bounds(low).every((side, k) => Math.abs(side - sides[k]) <= REACH)) return low;
  }
  return full;
}

/** The lowest and highest position on each axis that a triangle uses. */
function bounds({ vertices, indices }: Shape): number[] {
  const src = new DataView(vertices), sides = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (const i of indices) {
    for (let axis = 0; axis < 3; axis++) {
      const p = src.getInt16(i * GPU_VERTEX + axis * 2, true);
      sides[axis] = Math.min(sides[axis], p);
      sides[axis + 3] = Math.max(sides[axis + 3], p);
    }
  }
  return sides;
}

/** Six times what the faces enclose, in the pack's units: near zero once thin parts have folded flat. */
function volume({ vertices, indices }: Shape): number {
  const src = new DataView(vertices), at = (i: number, axis: number) => src.getInt16(indices[i] * GPU_VERTEX + axis * 2, true);
  let sum = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const [ax, ay, az] = [at(i, 0), at(i, 1), at(i, 2)], [bx, by, bz] = [at(i + 1, 0), at(i + 1, 1), at(i + 1, 2)];
    const [cx, cy, cz] = [at(i + 2, 0), at(i + 2, 1), at(i + 2, 2)];
    sum += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
  }
  return sum;
}

function merged({ vertices, indices }: Shape, cells: number): Shape {
  const src = new DataView(vertices), count = vertices.byteLength / GPU_VERTEX;
  const cellOf = new Uint32Array(count), sums = new Map<number, [number, number, number, number]>();
  const at = (v: number, axis: number) => src.getInt16(v * GPU_VERTEX + axis * 2, true);
  // Positions fill -16384..16384 (half a block unit as a normalized short).
  const cell = (p: number) => Math.min(cells - 1, Math.max(0, Math.floor(((p + 16384) / 32768) * cells)));
  for (let v = 0; v < count; v++) {
    const x = at(v, 0), y = at(v, 1), z = at(v, 2), key = (cell(x) * cells + cell(y)) * cells + cell(z);
    cellOf[v] = key;
    const s = sums.get(key);
    if (s) (s[0] += x), (s[1] += y), (s[2] += z), s[3]++;
    else sums.set(key, [x, y, z, 1]);
  }
  // One vertex per cell, material and rough facing: hard edges and material borders survive the merge.
  const made = new Map<string, number>(), from: number[] = [];
  const vertexFor = (v: number): number => {
    const o = v * GPU_VERTEX, n = [8, 10, 12].map((k) => Math.round(src.getInt16(o + k, true) / 22000));
    const key = `${cellOf[v]},${src.getUint8(o + 14)},${n}`;
    let to = made.get(key);
    if (to === undefined) made.set(key, (to = from.push(v) - 1));
    return to;
  };
  const out: number[] = [], seen = new Set<string>();
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [indices[i], indices[i + 1], indices[i + 2]], [ca, cb, cc] = [cellOf[a], cellOf[b], cellOf[c]];
    if (ca === cb || cb === cc || cc === ca) continue;
    // The same three cells in the same turning order is the same triangle, whatever its material: the first one stays.
    const key = ca < cb && ca < cc ? `${ca},${cb},${cc}` : cb < cc ? `${cb},${cc},${ca}` : `${cc},${ca},${cb}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(vertexFor(a), vertexFor(b), vertexFor(c));
  }
  const bytes = new Uint8Array(from.length * GPU_VERTEX), dst = new DataView(bytes.buffer);
  from.forEach((v, i) => {
    bytes.set(new Uint8Array(vertices, v * GPU_VERTEX, GPU_VERTEX), i * GPU_VERTEX);
    const s = sums.get(cellOf[v])!;
    for (let axis = 0; axis < 3; axis++) dst.setInt16(i * GPU_VERTEX + axis * 2, Math.round(s[axis] / s[3]), true);
  });
  return { vertices: bytes.buffer, indices: new Uint16Array(out) };
}