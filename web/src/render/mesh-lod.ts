// The far version of an authored mesh, made at runtime from the full one: vertices that fall in the same cell of a small
// grid over the mesh's bounds become one, and the triangles that collapse are dropped. So a distant machine keeps its
// outline and its materials (tier, lamps and heat too) for a fraction of the triangles. No authoring step and no bytes
// in the pack. Pure data in and out; hybrid-meshes.ts decides when to use it.
import { GPU_VERTEX } from './mesh-pack.ts';

/** Grid cells along each side of the bounds: one is about a pixel on a one-block machine where the far view begins. */
const CELLS = 10;

/** The simplified copy of a mesh in the pack's vertex format (`mesh-pack.ts`). */
export function farShape(vertices: ArrayBuffer, indices: Uint16Array): { vertices: ArrayBuffer; indices: Uint16Array } {
  const src = new DataView(vertices), count = vertices.byteLength / GPU_VERTEX;
  const cellOf = new Uint32Array(count), sums = new Map<number, [number, number, number, number]>();
  const at = (v: number, axis: number) => src.getInt16(v * GPU_VERTEX + axis * 2, true);
  // Positions fill -16384..16384 (half a block unit as a normalized short).
  const cell = (p: number) => Math.min(CELLS - 1, Math.max(0, Math.floor(((p + 16384) / 32768) * CELLS)));
  for (let v = 0; v < count; v++) {
    const x = at(v, 0), y = at(v, 1), z = at(v, 2), key = (cell(x) * CELLS + cell(y)) * CELLS + cell(z);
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