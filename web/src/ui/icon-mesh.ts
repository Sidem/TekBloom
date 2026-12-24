// Depth-tested miniature of the actual Sculta mesh and its procedural companions. The packed vertices, idle pose,
// palette and tier tint come from the placed machine; textured boxes/cylinders share its depth buffer.
import { GPU_VERTEX, readMeshPack, STATUS_STATES, type PackedMesh } from '../render/mesh-pack';
import { fetchMeshPack } from '../render/mesh-pack-fetch';
import palette from '../art/mesh-palette.json' with { type: 'json' };
import { boxAxes, endCentre, rimPoint, roundBody, shadeOf, type V3 } from './icon-geometry';
import type { IconView } from './icon-paint';
import { IconRaster as Raster, type RGB, type Sample } from './icon-mesh-raster';

type Material = { colour?: string; tier?: boolean; status?: boolean; dye?: boolean; glow?: number };
const dyes = Object.values(palette.dyes);
let meshes = new Map<number, PackedMesh>();
let materials: Material[] = [];

export async function prepareMeshIcons(): Promise<void> {
  try {
    const pack = readMeshPack(await fetchMeshPack());
    meshes = new Map(pack.meshes.map((m) => [m.id, m]));
    const named = palette.materials as Record<string, Material>;
    materials = pack.materials.map((name) => named[name] ?? { colour: '#FF00FF' });
  } catch (error) {
    console.error('Sculta icon pack failed to load', error);
  }
}

const hex = (s: string): RGB => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)) as RGB;
const subtract = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const normal = (a: V3, b: V3, c: V3): V3 => {
  const u = subtract(b, a), v = subtract(c, a);
  const n: V3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const len = Math.hypot(...n) || 1;
  return n.map((x) => x / len) as V3;
};

function transform(p: ArrayLike<number>, pitch: number): (v: V3) => V3 {
  const axes = boxAxes(p[6], pitch);
  return (v) => [0, 1, 2].map((k) => p[k] + axes.reduce((sum, axis, j) => sum + axis[k] * v[j] * p[3 + j], 0)) as V3;
}

function drawAuthored(r: Raster, p: number[], mesh: PackedMesh, tier: number): void {
  const data = new DataView(mesh.vertices), at = transform(p, p[11]);
  const vertex = (i: number) => at([0, 1, 2].map((k) => data.getInt16(i * GPU_VERTEX + 2 * k, true) / 32767) as V3);
  for (let i = 0; i < mesh.indices.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((j) => vertex(mesh.indices[i + j]));
    const n = normal(a, b, c);
    if (n[0] + n[1] + n[2] <= 0) continue;
    const m = materials[data.getUint8(mesh.indices[i] * GPU_VERTEX + 14)];
    const status = (p[8] >> 3) & 3;
    const rgb = m?.tier ? hex(`#${tier.toString(16).padStart(6, '0')}`) : hex(m?.dye ? dyes[(p[8] >> 5) & 31] : m?.status
      ? palette.status[STATUS_STATES[status]] : m?.colour ?? '#FF00FF');
    const glow = m?.status ? Number(status !== 0) : m?.glow ?? 0;
    r.triangle(a, b, c, () => rgb, shadeOf(n) * (1 - glow));
  }
}

const textureCache = new WeakMap<HTMLCanvasElement, Sample>();
function texture(canvas: HTMLCanvasElement): Sample {
  const cached = textureCache.get(canvas);
  if (cached) return cached;
  const { width, height } = canvas, data = canvas.getContext('2d')!.getImageData(0, 0, width, height).data;
  const sample: Sample = (u, v) => {
    const x = Math.min(width - 1, Math.max(0, Math.floor(u * width)));
    const y = Math.min(height - 1, Math.max(0, Math.floor(v * height)));
    const i = (y * width + x) * 4;
    return [data[i], data[i + 1], data[i + 2]];
  };
  textureCache.set(canvas, sample);
  return sample;
}

function drawBox(r: Raster, p: number[], layers: HTMLCanvasElement[]): void {
  const at = transform(p, p[10] === 4 ? p[11] : 0);
  for (let axis = 0; axis < 3; axis++) for (const sign of [-1, 1]) {
    const u = (axis + 1) % 3, v = (axis + 2) % 3;
    const point = (a: number, b: number) => {
      const q: V3 = [0, 0, 0]; q[axis] = sign / 2; q[u] = a / 2; q[v] = b * sign / 2; return at(q);
    };
    const a = point(-1, -1), b = point(1, -1), c = point(1, 1), d = point(-1, 1);
    const n = normal(a, b, c);
    if (n[0] + n[1] + n[2] <= 0) continue;
    const layer = layers[axis === 1 ? p[sign > 0 ? 7 : 9] : p[8]];
    // Top's texture x/z axes match the belt's tread direction.
    if (axis === 1) r.quad(d, a, b, c, texture(layer), shadeOf(n));
    else r.quad(a, b, c, d, texture(layer), shadeOf(n));
  }
}

function drawRound(r: Raster, p: number[], layers: HTMLCanvasElement[]): void {
  const body = roundBody(p)!;
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12, b = (i + 1) * Math.PI / 12;
    const lo = rimPoint(body, -1, a), nextLo = rimPoint(body, -1, b);
    const hi = rimPoint(body, 1, a), nextHi = rimPoint(body, 1, b);
    const side = normal(lo, nextLo, hi);
    const n = side.map((x) => -x) as V3;
    // Different axis bases have different winding; orient outwards by the radius.
    const radial = subtract(lo, endCentre(body, -1));
    const outward = side.reduce((s, x, k) => s + x * radial[k], 0) > 0 ? side : n;
    if (outward[0] + outward[1] + outward[2] > 0) {
      const sample = texture(layers[p[8]]), u = i / 24, v = (i + 1) / 24;
      r.triangle(lo, nextLo, nextHi, sample, shadeOf(outward), [[u, 1], [v, 1], [v, 0]]);
      r.triangle(lo, nextHi, hi, sample, shadeOf(outward), [[u, 1], [v, 0], [u, 0]]);
    }
    for (const end of [-1, 1] as const) {
      const cap = body.axis.map((x) => x * end) as V3;
      if (cap[0] + cap[1] + cap[2] <= 0) continue;
      r.triangle(endCentre(body, end), rimPoint(body, end, a), rimPoint(body, end, b),
        texture(layers[p[end === 1 ? 7 : 9]]), shadeOf(cap),
        [[0.5, 0.5], [0.5 + 0.5 * Math.cos(a), 0.5 + 0.5 * Math.sin(a)], [0.5 + 0.5 * Math.cos(b), 0.5 + 0.5 * Math.sin(b)]]);
    }
  }
}

/** Returns false for legacy-only models or an unavailable pack (the existing icon painter provides a fallback). */
export function paintMeshIcon(ctx: CanvasRenderingContext2D, layers: HTMLCanvasElement[], view: IconView,
  model: ArrayLike<number>, stride: number, tier: number): boolean {
  const parts = Array.from({ length: model.length / stride }, (_, i) => Array.from({ length: stride }, (_, j) => model[i * stride + j]));
  const authored = parts.filter((p) => p[10] > 5);
  if (!authored.length || authored.some((p) => !meshes.has(p[10] - 5))) return false;
  const raster = new Raster(view);
  for (const p of parts) {
    if (p[10] > 5) drawAuthored(raster, p, meshes.get(p[10] - 5)!, tier);
    else if (roundBody(p)) drawRound(raster, p, layers);
    else drawBox(raster, p, layers);
  }
  const c = document.createElement('canvas'); c.width = c.height = raster.size;
  c.getContext('2d')!.putImageData(new ImageData(raster.pixels, raster.size, raster.size), 0, 0);
  ctx.drawImage(c, 0, 0, view.px, view.px);
  return true;
}
