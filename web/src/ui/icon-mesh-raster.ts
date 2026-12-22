// Pixel-depth rasterizer for authored icon triangles. Pure geometry and RGBA bytes, independent of the DOM.
import { iso, type V3 } from './icon-geometry.ts';
import type { IconView } from './icon-paint.ts';

export type RGB = [number, number, number];
export type Sample = (u: number, v: number) => RGB;
type Point = { x: number; y: number; depth: number; u: number; v: number };

// Supersample icons for thin rails and bevels. One depth buffer for *all* triangles prevents the rail's empty middle
// from covering the tread, and keeps moving parts from showing through a casing.
export class IconRaster {
  readonly size: number;
  readonly pixels: Uint8ClampedArray<ArrayBuffer>;
  private readonly view: IconView;
  private readonly depth: Float32Array;
  constructor(view: IconView) {
    this.view = view;
    this.size = view.px * 2;
    this.pixels = new Uint8ClampedArray(this.size * this.size * 4);
    this.depth = new Float32Array(this.size * this.size).fill(-Infinity);
  }

  private point(p: V3, u: number, v: number): Point {
    const [x, y] = iso(p);
    const { px, S, cx, cy } = this.view;
    return { x: px + (x - cx) * S * 2, y: px + (y - cy) * S * 2, depth: p[0] + p[1] + p[2], u, v };
  }

  triangle(a: V3, b: V3, c: V3, sample: Sample, shade: number, uv = [[0, 0], [1, 0], [1, 1]]): void {
    const p = this.point(a, ...uv[0] as [number, number]);
    const q = this.point(b, ...uv[1] as [number, number]);
    const r = this.point(c, ...uv[2] as [number, number]);
    const area = (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
    if (Math.abs(area) < 1e-6) return;
    const minX = Math.max(0, Math.floor(Math.min(p.x, q.x, r.x))), maxX = Math.min(this.size - 1, Math.ceil(Math.max(p.x, q.x, r.x)));
    const minY = Math.max(0, Math.floor(Math.min(p.y, q.y, r.y))), maxY = Math.min(this.size - 1, Math.ceil(Math.max(p.y, q.y, r.y)));
    for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
      const dx = x + 0.5 - p.x, dy = y + 0.5 - p.y;
      const v = (dx * (r.y - p.y) - dy * (r.x - p.x)) / area;
      const w = ((q.x - p.x) * dy - (q.y - p.y) * dx) / area, u = 1 - v - w;
      if (u < -1e-6 || v < -1e-6 || w < -1e-6) continue;
      const z = u * p.depth + v * q.depth + w * r.depth, i = y * this.size + x;
      if (z <= this.depth[i]) continue;
      this.depth[i] = z;
      const rgb = sample(u * p.u + v * q.u + w * r.u, u * p.v + v * q.v + w * r.v);
      for (let k = 0; k < 3; k++) this.pixels[i * 4 + k] = rgb[k] * (1 - shade);
      this.pixels[i * 4 + 3] = 255;
    }
  }

  quad(a: V3, b: V3, c: V3, d: V3, sample: Sample, shade: number): void {
    this.triangle(a, b, c, sample, shade);
    this.triangle(a, c, d, sample, shade, [[0, 0], [1, 1], [0, 1]]);
  }
}

