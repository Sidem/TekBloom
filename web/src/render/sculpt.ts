// Sculpting tools for smooth low-poly figures: bodies lofted through sections, ellipsoids, capped tapered tubes, turned
// shapes and boxes, added to a vertex and index list. Livestock (`animal-meshes.ts`) and townsfolk (`townsfolk-mesh.ts`) are built from them.
//
// Vertex layout (10 floats): position (3), unit normal (3), then meta (partId, pivotY, pivotX, matZone), whose parts and
// zones each figure defines for its own shader. Triangles face outward (counter-clockwise).

export interface Builder {
  v: number[];
  idx: number[];
  /** Share of the segments asked for that shapes get: below 1 for a figure seen from afar. */
  detail: number;
}

export function makeBuilder(detail = 1): Builder {
  return { v: [], idx: [], detail };
}

const scaled = (b: Builder, n: number, least: number): number => (b.detail < 1 ? Math.max(least, Math.round(n * b.detail)) : n);

export function pushVert(
  b: Builder, x: number, y: number, z: number,
  nx: number, ny: number, nz: number,
  partId: number, pivY: number, pivX: number, zone: number,
): number {
  const len = Math.hypot(nx, ny, nz) || 1;
  const id = b.v.length / 10;
  b.v.push(x, y, z, nx / len, ny / len, nz / len, partId, pivY, pivX, zone);
  return id;
}

/** Smooth sculpted ellipsoid with optional slight bottom flattening and yaw/pitch tilt. */
export function addEllipsoid(
  b: Builder, cx: number, cy: number, cz: number,
  rx: number, ry: number, rz: number,
  partId: number, pivY: number, pivX: number, zone: number,
  segs = 10, rings = 7, pitch = 0, roll = 0,
): void {
  segs = scaled(b, segs, 5);
  rings = scaled(b, rings, 3);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const cr = Math.cos(roll), sr = Math.sin(roll);
  const base = b.v.length / 10;
  for (let r = 0; r <= rings; r++) {
    const phi = (r / rings) * Math.PI;
    const sinP = Math.sin(phi), cosP = Math.cos(phi);
    for (let s = 0; s <= segs; s++) {
      const th = (s / segs) * Math.PI * 2;
      const cosT = Math.cos(th), sinT = Math.sin(th);
      const lx = rx * sinP * cosT;
      const ly = ry * cosP;
      const lz = rz * sinP * sinT;
      // Rotate local offset by pitch (XY) then roll (YZ)
      const px = lx * cp - ly * sp;
      const py0 = lx * sp + ly * cp;
      const py = py0 * cr - lz * sr;
      const pz = py0 * sr + lz * cr;
      // Exact ellipsoid surface normal
      const lnx = (sinP * cosT) / Math.max(rx, 0.01);
      const lny = cosP / Math.max(ry, 0.01);
      const lnz = (sinP * sinT) / Math.max(rz, 0.01);
      const pnx = lnx * cp - lny * sp;
      const pny0 = lnx * sp + lny * cp;
      const pny = pny0 * cr - lnz * sr;
      const pnz = pny0 * sr + lnz * cr;
      pushVert(b, cx + px, cy + py, cz + pz, pnx, pny, pnz, partId, pivY, pivX, zone);
    }
  }
  const stride = segs + 1;
  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < segs; s++) {
      const a = base + r * stride + s;
      const c = a + stride;
      b.idx.push(a, a + 1, c, a + 1, c + 1, c);
    }
  }
}

/**
 * Smooth tapered organic tube lofted between (x0,y0,z0) and (x1,y1,z1), closed by rounded hemispherical end caps
 * (an open end showed as a hole where a leg met the body).
 */
export function addLimb(
  b: Builder,
  x0: number, y0: number, z0: number, r0: number,
  x1: number, y1: number, z1: number, r1: number,
  partId: number, pivY: number, pivX: number, zone: number,
  segs = 8,
): void {
  segs = scaled(b, segs, 4);
  const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
  const len = Math.hypot(dx, dy, dz) || 1;
  const tx = dx / len, ty = dy / len, tz = dz / len;
  // Orthogonal frame (u, w)
  let ux = Math.abs(ty) < 0.9 ? 0 : 1, uy = Math.abs(ty) < 0.9 ? 1 : 0, uz = 0;
  const dot = ux * tx + uy * ty + uz * tz;
  ux -= dot * tx; uy -= dot * ty; uz -= dot * tz;
  const ul = Math.hypot(ux, uy, uz) || 1;
  ux /= ul; uy /= ul; uz /= ul;
  const wx = ty * uz - tz * uy, wy = tz * ux - tx * uz, wz = tx * uy - ty * ux;

  // Profile rings from the start cap's pole to the end cap's pole: [distance along the axis, radius, normal's axial
  // and radial parts].
  const caps = scaled(b, 3, 1), rings = scaled(b, 4, 1);
  const profile: [number, number, number, number][] = [];
  for (let i = caps; i >= 1; i--) {
    const phi = (i / caps) * Math.PI * 0.5;
    profile.push([-r0 * Math.sin(phi), r0 * Math.cos(phi), -Math.sin(phi), Math.cos(phi)]);
  }
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    profile.push([len * t, r0 + (r1 - r0) * t, 0, 1]);
  }
  for (let i = 1; i <= caps; i++) {
    const phi = (i / caps) * Math.PI * 0.5;
    profile.push([len + r1 * Math.sin(phi), r1 * Math.cos(phi), Math.sin(phi), Math.cos(phi)]);
  }

  const base = b.v.length / 10;
  for (const [along, rad, nAx, nRad] of profile) {
    const cx = x0 + tx * along, cy = y0 + ty * along, cz = z0 + tz * along;
    for (let s = 0; s <= segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      const rx = ux * ca + wx * sa;
      const ry = uy * ca + wy * sa;
      const rz = uz * ca + wz * sa;
      pushVert(
        b, cx + rx * rad, cy + ry * rad, cz + rz * rad,
        rx * nRad + tx * nAx, ry * nRad + ty * nAx, rz * nRad + tz * nAx,
        partId, pivY, pivX, zone,
      );
    }
  }
  const stride = segs + 1;
  for (let i = 0; i < profile.length - 1; i++) {
    for (let s = 0; s < segs; s++) {
      const a = base + i * stride + s;
      const c = a + stride;
      b.idx.push(a, a + 1, c, a + 1, c + 1, c);
    }
  }
}

/** One section of a loft: its centre (x, y) on the spine, how far it reaches up, down and to each side. */
export type Section = readonly [x: number, y: number, up: number, down: number, half: number];

export interface LoftOptions {
  /** Points round a section, and rings added between two sections (a smooth curve runs through them). */
  segs?: number;
  steps?: number;
  /** Where the spine lies across the body. */
  z?: number;
  /** Below 1 the sections turn from ellipses towards rounded rectangles. */
  square?: number;
  /** Height of the curls on a fleece (0 for smooth hide). */
  curl?: number;
}

/**
 * A closed body lofted through `sections` along a spine in the x-y plane: "up" is to the left of the way the spine
 * runs, so on a leg drawn from hip to hoof it is the front. A torso, a neck, a head or a leg is one of these, its
 * muscles and joints in the sections. Normals follow the finished surface, and both ends close to a point.
 */
export function addLoft(
  b: Builder, sections: readonly Section[],
  partId: number, pivY: number, pivX: number, zone: number,
  { segs = 12, steps = 2, z = 0, square = 1, curl = 0 }: LoftOptions = {},
): void {
  segs = scaled(b, segs, 5);
  steps = scaled(b, steps, 1);
  const rings: number[][] = [];
  const last = sections.length - 1;
  for (let i = 0; i <= last; i++) {
    const p1 = sections[i]!, p2 = sections[Math.min(i + 1, last)]!;
    const p0 = sections[Math.max(i - 1, 0)]!, p3 = sections[Math.min(i + 2, last)]!;
    for (let k = 0; k < (i < last ? steps : 1); k++) {
      const t = k / steps;
      rings.push(p1.map((v, j) => {
        const a = p0[j]!, c = p2[j]!, d = p3[j]!;
        const at = v + 0.5 * t * (c - a + t * (2 * a - 5 * v + 4 * c - d + t * (3 * (v - c) + d - a)));
        return j < 2 ? at : Math.max(at, 0.002);
      }));
    }
  }
  const row = segs + 1, count = rings.length;
  const pos: number[] = [], norm = new Float64Array((count * row + 2) * 3);
  const shape = (v: number): number => Math.sign(v) * Math.abs(v) ** square;
  const along = (i: number): [number, number] => {
    const from = rings[Math.max(i - 1, 0)]!, to = rings[Math.min(i + 1, count - 1)]!;
    const dx = to[0]! - from[0]!, dy = to[1]! - from[1]!, len = Math.hypot(dx, dy) || 1;
    return [dx / len, dy / len];
  };
  rings.forEach(([x, y, up, down, half], i) => {
    const [tx, ty] = along(i);
    for (let s = 0; s <= segs; s++) {
      // The last point is the first again, curls included, or the seam gapes.
      const p = s % segs, a = (p / segs) * Math.PI * 2, sin = shape(Math.sin(a));
      const puff = curl * (Math.sin(x! * 41 + p * 2.4) + Math.sin(y! * 37 - p * 3.9 + i * 2.1));
      const rise = sin * ((sin > 0 ? up! : down!) + puff);
      pos.push(x! - ty * rise, y! + tx * rise, z + shape(Math.cos(a)) * (half! + puff));
    }
  });
  const [fx, fy] = along(0), [lx, ly] = along(count - 1), first = rings[0]!, end = rings[count - 1]!;
  const tip = Math.min(first[4]!, first[2]!) * 0.5, tail = Math.min(end[4]!, end[2]!) * 0.5;
  pos.push(first[0]! - fx * tip, first[1]! - fy * tip, z, end[0]! + lx * tail, end[1]! + ly * tail, z);
  const poles = [count * row, count * row + 1] as const;

  const faces: number[] = [];
  for (let s = 0; s < segs; s++) {
    faces.push(poles[0], s, s + 1);
    for (let i = 0; i + 1 < count; i++) {
      const p = i * row + s, q = p + row;
      faces.push(p, q, p + 1, p + 1, q, q + 1);
    }
    const p = (count - 1) * row + s;
    faces.push(p, poles[1], p + 1);
  }
  for (let f = 0; f < faces.length; f += 3) {
    const [i, j, k] = [faces[f]! * 3, faces[f + 1]! * 3, faces[f + 2]! * 3];
    const e = (o: number, n: number): number => pos[o + n]! - pos[i + n]!;
    const n = [0, 1, 2].map((m) => e(j, (m + 1) % 3) * e(k, (m + 2) % 3) - e(j, (m + 2) % 3) * e(k, (m + 1) % 3));
    for (const o of [i, j, k]) for (let m = 0; m < 3; m++) norm[o + m]! += n[m]!;
  }
  // The seam's two copies of a ring's first point share their normal.
  for (let i = 0; i < count; i++) {
    for (let m = 0; m < 3; m++) {
      const p = i * row * 3 + m, q = p + segs * 3, sum = norm[p]! + norm[q]!;
      norm[p] = sum;
      norm[q] = sum;
    }
  }
  const base = b.v.length / 10;
  for (let i = 0; i < pos.length; i += 3) {
    pushVert(b, pos[i]!, pos[i + 1]!, pos[i + 2]!, norm[i]!, norm[i + 1]!, norm[i + 2]!, partId, pivY, pivX, zone);
  }
  for (const f of faces) b.idx.push(base + f);
}

/**
 * A closed turned shape about a vertical axis at (`cx`, `cz`): rings of [height, radius along x, radius along z] from
 * the bottom up (or any way that keeps the outside on the right going up). Torsos, skirts, hats and bowls.
 */
export function addLathe(
  b: Builder, cx: number, cz: number, rings: [number, number, number][],
  partId: number, pivY: number, pivX: number, zone: number, segs = 12,
): void {
  segs = scaled(b, segs, 6);
  const base = b.v.length / 10;
  for (let r = 0; r < rings.length; r++) {
    const [y, rx, rz] = rings[r]!;
    const [y0, rx0, rz0] = rings[Math.max(r - 1, 0)]!, [y1, rx1, rz1] = rings[Math.min(r + 1, rings.length - 1)]!;
    // The profile's slope tilts the normal: outward by the rise, up by how much the radius shrinks.
    const rise = y1 - y0, shrink = (rx0 + rz0 - rx1 - rz1) / 2;
    for (let s = 0; s <= segs; s++) {
      const a = (s / segs) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      const nx = (ca * rise * rz) / Math.max(rx, 0.02), nz = (sa * rise * rx) / Math.max(rz, 0.02);
      const flat = Math.hypot(rise, shrink) < 1e-4;
      pushVert(b, cx + rx * ca, y, cz + rz * sa, nx, flat ? 1 : shrink, nz, partId, pivY, pivX, zone);
    }
  }
  const stride = segs + 1;
  for (let r = 0; r + 1 < rings.length; r++) {
    for (let s = 0; s < segs; s++) {
      const a = base + r * stride + s, c = a + stride;
      b.idx.push(a, c, a + 1, a + 1, c, c + 1);
    }
  }
}

/** A box with flat faces, centred at (`cx`, `cy`, `cz`), by its half sizes. */
export function addBox(
  b: Builder, cx: number, cy: number, cz: number, hx: number, hy: number, hz: number,
  partId: number, pivY: number, pivX: number, zone: number,
): void {
  const half = [hx, hy, hz], centre = [cx, cy, cz];
  for (let axis = 0; axis < 3; axis++) {
    const u = (axis + 1) % 3, w = (axis + 2) % 3;
    for (const side of [1, -1]) {
      const n = [0, 0, 0];
      n[axis] = side;
      const base = b.v.length / 10;
      for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
        const at = [...centre];
        at[axis]! += side * half[axis]!;
        at[u]! += p * half[u]!;
        at[w]! += q * half[w]!;
        pushVert(b, at[0]!, at[1]!, at[2]!, n[0]!, n[1]!, n[2]!, partId, pivY, pivX, zone);
      }
      if (side > 0) b.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      else b.idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
    }
  }
}
