// Reusable packed instance storage for Sculta's cross-chunk and dynamic batches. Rebase only the position words;
// the other words are bitfields (including NaN bit patterns) and must never pass through floating-point arithmetic.

/** Above this distance a complex authored mesh is drawn as its simplified far shape (mesh-lod.ts). */
export const MESH_LOD_DISTANCE = 64;
export const MESH_LOD_SQUARED = MESH_LOD_DISTANCE ** 2;

export function authoredId(word: number): number {
  return word & 0x40000000 ? (word >>> 20) & 1023 : 0;
}

/** Cache the whole-buffer view, including when wasm grows and replaces its memory buffer. */
export class RecordReader {
  private words: Uint32Array = new Uint32Array(0);

  view(records: Float32Array): Uint32Array {
    if (this.words.buffer !== records.buffer) this.words = new Uint32Array(records.buffer);
    return this.words;
  }
}

export class MeshRecords {
  words = new Uint32Array(0);
  private positions = new Float32Array(this.words.buffer);
  length = 0;
  readonly stride: number;

  constructor(stride: number) { this.stride = stride; }

  append(source: Uint32Array, at: number, x = 0, y = 0, z = 0): void {
    const end = this.length + this.stride;
    if (end > this.words.length) {
      const next = new Uint32Array(Math.max(end, this.words.length * 2, this.stride * 8));
      next.set(this.words);
      this.words = next;
      this.positions = new Float32Array(next.buffer);
    }
    const to = this.length;
    for (let i = 0; i < this.stride; i++) this.words[to + i] = source[at + i];
    if (x !== 0) this.positions[to] += x;
    if (y !== 0) this.positions[to + 1] += y;
    if (z !== 0) this.positions[to + 2] += z;
    this.length = end;
  }

  clear(): void { this.length = 0; }
}

/** The closest point of a chunk's camera-relative bounds: never simplify a chunk that intersects the near sphere. */
export function farMeshBounds(x: number, y: number, z: number, b: ArrayLike<number>): boolean {
  const dx = Math.max(0, x + b[0], -x - b[3]);
  const dy = Math.max(0, y + b[1], -y - b[4]);
  const dz = Math.max(0, z + b[2], -z - b[5]);
  return dx * dx + dy * dy + dz * dz > MESH_LOD_SQUARED;
}

/** Ordinary static boxes shift into their region. Authored records go only to the mesh pipeline. */
export function copyBoxChunk(src: Float32Array, count: number, stride: number, dx: number, dy: number, dz: number,
  skipMeshes = false): Float32Array {
  if (!count) return new Float32Array(0);
  const words = new Uint32Array(src.buffer, src.byteOffset, count * stride);
  let n = count;
  if (skipMeshes) for (let i = 0; i < words.length; i += stride) if (authoredId(words[i + 6])) n--;
  if (n === count) {
    const dst = src.slice(0, count * stride);
    for (let i = 0; i < dst.length; i += stride) {
      dst[i] += dx; dst[i + 1] += dy; dst[i + 2] += dz;
    }
    return dst;
  }
  const dst = new Float32Array(n * stride), packed = new Uint32Array(dst.buffer);
  let at = 0;
  for (let i = 0; i < words.length; i += stride) {
    if (authoredId(words[i + 6])) continue;
    for (let k = 0; k < stride; k++) packed[at + k] = words[i + k];
    dst[at] += dx; dst[at + 1] += dy; dst[at + 2] += dz;
    at += stride;
  }
  return dst;
}
