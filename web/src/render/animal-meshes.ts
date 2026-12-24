// Procedural smooth meshes for FARM-STOCK livestock (`D-052`): Cattle (0), Sheep (1), Pig (2) and Chicken (3), each
// shaped after the real animal. A torso, neck, head or leg is one loft through sections of its body (`addLoft` in
// `sculpt.ts`), so muscles, joints and the line of the back are in the numbers; the small parts are ellipsoids and
// tapered tubes. Legs bend at `KNEE_FRAC` of the hip height and grow out of a shoulder or thigh sunk into the barrel, so
// no seam shows while they swing. The barrel's extent is mirrored in the engine's `SpeciesSpec::body_*` collision
// capsule: change both together.
//
// Vertex layout (10 floats/vert):
//   pos (3): local metres, feet at y = 0, animal facing +X (matching engine yaw = 0 -> +X)
//   norm (3): smooth unit surface normal
//   meta (4): (partId, pivotY, pivotX, matZone)
//     partId: 0 torso, 1 head, 10 neck, 2 FL leg, 3 FR leg, 4 BL leg, 5 BR leg, 6 tail, 7 horn/comb, 8 L ear, 9 R ear
//     matZone: `ZONE` below; an eye's pivot is its own centre, which the shader closes it toward

import { addEllipsoid, addLimb, addLoft, makeBuilder, pushVert, type Builder, type LoftOptions, type Section } from './sculpt.ts';

export interface SpeciesMesh {
  verts: Float32Array;
  indices: Uint16Array;
  /** Where the neck grows out of the shoulder, inside the torso. */
  headPivot: [number, number];
  /** Where the head turns on the neck. */
  poll: [number, number];
}

/** Material zones, coloured by `animal-shaders.ts`: `skin` is a muzzle, a sheep's face and legs, a snout or an udder. */
export const ZONE = { coat: 0, skin: 1, hoof: 2, horn: 3, belly: 4, eye: 5, comb: 6 } as const;

/** Legs bend at this share of their hip (pivot) height; the shader bends the lower leg about the same point. */
export const KNEE_FRAC = 0.47;

/** The two sides of the body: left (+z) with its fore leg, hind leg and ear part ids, then right. */
const SIDES = [
  { side: 1, fore: 2, hind: 4, ear: 8 },
  { side: -1, fore: 3, hind: 5, ear: 9 },
] as const;

/** Adds shapes of one body part, all turning about the same pivot. */
function part(b: Builder, id: number, pivY: number, pivX: number) {
  return {
    loft: (zone: number, sections: readonly Section[], opts?: LoftOptions) =>
      addLoft(b, sections, id, pivY, pivX, zone, opts),
    ball: (zone: number, [x, y, z]: Vec, [rx, ry, rz]: Vec, pitch = 0, roll = 0, segs = 7, rings = 5) =>
      addEllipsoid(b, x, y, z, rx, ry, rz, id, pivY, pivX, zone, segs, rings, pitch, roll),
    limb: (zone: number, [x, y, z]: Vec, r: number, [x1, y1, z1]: Vec, r1: number, segs = 6) =>
      addLimb(b, x, y, z, r, x1, y1, z1, r1, id, pivY, pivX, zone, segs),
  };
}
type Vec = readonly [number, number, number];

/** Both eyes at (x, y), `z` out from the middle and `r` across. */
function addEyes(b: Builder, x: number, y: number, z: number, r: number): void {
  for (const { side } of SIDES) part(b, 1, y, x).ball(ZONE.eye, [x, y, side * z], [r, r, r * 0.7], 0, 0, 7, 5);
}

/** A cloven hoof under (`x`, `z`), its top at `top`, `r` across: two claws side by side, longer in front. */
function addClaws(b: Builder, id: number, pivY: number, pivX: number, x: number, z: number, top: number, r: number): void {
  for (const claw of [1, -1]) {
    part(b, id, pivY, pivX).loft(ZONE.hoof, [
      [x - r * 0.1, top, r * 0.62, r * 0.7, r * 0.4],
      [x + r * 0.05, top * 0.5, r * 0.85, r * 0.8, r * 0.48],
      [x + r * 0.2, 0.004, r * 1.05, r * 0.85, r * 0.5],
    ], { segs: 7, steps: 1, z: z + claw * r * 0.46 });
  }
}

/** Curved horn along a quadratic sweep from its root, tapering (scaled by the HORN_CREST allele in the shader). */
function addCurvedHorn(
  b: Builder, bx: number, by: number, bz: number, side: number,
  lenOut: number, lenUp: number, lenFwd: number, rBase: number, pivY: number, pivX: number,
): void {
  const segs = 7, steps = 7;
  const base = b.v.length / 10;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const rad = Math.max(0.005, rBase * (1 - t * 0.88));
    const px = bx + lenFwd * t * t;
    const py = by + lenUp * (t * 0.35 + 0.65 * t * t);
    const pz = bz + side * lenOut * Math.sin(t * Math.PI * 0.68);
    const tx = 2 * lenFwd * t + 0.05;
    const ty = lenUp * (0.35 + 1.3 * t) + 0.05;
    const tz = side * lenOut * Math.cos(t * Math.PI * 0.68) * Math.PI * 0.68;
    const tl = Math.hypot(tx, ty, tz) || 1;
    const ntx = tx / tl, nty = ty / tl, ntz = tz / tl;
    // A horn sweeps mostly out and up, so the way forward always gives it a steady frame.
    let ux = 1, uy = 0, uz = 0;
    const d = ux * ntx + uy * nty + uz * ntz;
    ux -= d * ntx; uy -= d * nty; uz -= d * ntz;
    const ul = Math.hypot(ux, uy, uz) || 1;
    ux /= ul; uy /= ul; uz /= ul;
    const wx = nty * uz - ntz * uy, wy = ntz * ux - ntx * uz, wz = ntx * uy - nty * ux;
    for (let s = 0; s <= segs; s++) {
      const a = (s / segs) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      const nx = ux * ca + wx * sa, ny = uy * ca + wy * sa, nz = uz * ca + wz * sa;
      pushVert(b, px + nx * rad, py + ny * rad, pz + nz * rad, nx, ny, nz, 7, pivY, pivX, ZONE.horn);
    }
  }
  const stride = segs + 1;
  for (let i = 0; i < steps; i++) {
    for (let s = 0; s < segs; s++) {
      const a = base + i * stride + s, c = a + stride;
      b.idx.push(a, a + 1, c, a + 1, c + 1, c);
    }
  }
}

const finish = (b: Builder, headPivot: [number, number], poll: [number, number]): SpeciesMesh =>
  ({ verts: new Float32Array(b.v), indices: new Uint16Array(b.idx), headPivot, poll });

/** The part id of a neck, which bends along its length; the head (1), its ears and horns turn at the poll. */
export const NECK = 10;

/** Species 0: a dual-purpose cow or bull, 1.27 m at the withers: level back, deep brisket, dewlap, square rump. */
function buildCattle(): SpeciesMesh {
  const b = makeBuilder();
  const pivot: [number, number] = [0.42, 0.9], poll: [number, number] = [0.765, 1.255];
  const torso = part(b, 0, 0, 0), head = part(b, 1, pivot[1], pivot[0]), neck = part(b, NECK, pivot[1], pivot[0]);
  torso.loft(ZONE.coat, [
    [-0.72, 1.03, 0.06, 0.08, 0.06], [-0.68, 1.02, 0.16, 0.18, 0.16], [-0.58, 1.0, 0.235, 0.25, 0.245],
    [-0.45, 0.965, 0.285, 0.29, 0.29], [-0.26, 0.93, 0.29, 0.32, 0.295], [-0.04, 0.9, 0.31, 0.355, 0.33],
    [0.18, 0.905, 0.31, 0.345, 0.315], [0.36, 0.94, 0.325, 0.335, 0.265], [0.5, 0.95, 0.28, 0.31, 0.21],
    [0.6, 0.93, 0.19, 0.23, 0.14], [0.655, 0.91, 0.07, 0.1, 0.06],
  ], { segs: 18, square: 0.86 });
  torso.ball(ZONE.belly, [-0.02, 0.65, 0], [0.42, 0.115, 0.2], 0, 0, 10, 6);
  torso.ball(ZONE.skin, [-0.3, 0.6, 0], [0.13, 0.09, 0.115], 0, 0, 9, 6);
  for (const x of [-0.35, -0.25]) for (const z of [0.055, -0.055]) torso.limb(ZONE.skin, [x, 0.55, z], 0.016, [x, 0.495, z], 0.012, 5);

  neck.loft(ZONE.coat, [
    [0.34, 0.93, 0.21, 0.24, 0.17], [0.48, 1.0, 0.2, 0.27, 0.15], [0.6, 1.09, 0.17, 0.25, 0.125],
    [0.71, 1.19, 0.125, 0.18, 0.1], [0.79, 1.26, 0.06, 0.08, 0.06],
  ], { segs: 12 });
  head.loft(ZONE.coat, [
    [0.735, 1.29, 0.03, 0.04, 0.05], [0.765, 1.27, 0.08, 0.1, 0.094], [0.83, 1.222, 0.09, 0.135, 0.108],
    [0.91, 1.152, 0.075, 0.13, 0.086], [0.99, 1.083, 0.062, 0.105, 0.068], [1.05, 1.03, 0.055, 0.085, 0.066],
    [1.08, 1.0, 0.03, 0.04, 0.04],
  ], { segs: 12, square: 0.9 });
  head.loft(ZONE.skin, [
    [1.02, 1.058, 0.055, 0.092, 0.06], [1.05, 1.03, 0.064, 0.094, 0.08], [1.09, 0.995, 0.058, 0.078, 0.082],
    [1.12, 0.968, 0.03, 0.04, 0.05],
  ], { segs: 12, square: 0.85 });
  for (const { side, ear } of SIDES) {
    head.ball(ZONE.hoof, [1.118, 1.0, side * 0.043], [0.013, 0.017, 0.015]);  // nostrils
    part(b, ear, 1.262, 0.77).ball(ZONE.coat, [0.765, 1.262, side * 0.175], [0.026, 0.052, 0.105], 0, side * 0.2, 8, 6);
    addCurvedHorn(b, 0.765, 1.325, side * 0.07, side, 0.21, 0.2, 0.09, 0.034, pivot[1], pivot[0]);
  }
  addEyes(b, 0.857, 1.222, 0.098, 0.027);

  for (const { side, fore, hind } of SIDES) {
    const z = side * 0.165, zh = side * 0.16;
    part(b, fore, 0.95, 0.35).loft(ZONE.coat, [
      [0.36, 1.12, 0.08, 0.1, 0.05], [0.37, 0.96, 0.16, 0.15, 0.1], [0.37, 0.8, 0.135, 0.13, 0.095],
      [0.365, 0.67, 0.088, 0.09, 0.073], [0.36, 0.55, 0.06, 0.064, 0.055], [0.362, 0.45, 0.064, 0.055, 0.057],
      [0.355, 0.39, 0.046, 0.047, 0.046], [0.352, 0.27, 0.037, 0.043, 0.037], [0.354, 0.17, 0.046, 0.052, 0.046],
      [0.362, 0.12, 0.042, 0.042, 0.041], [0.37, 0.085, 0.052, 0.047, 0.05],
    ], { segs: 10, steps: 1, z });
    addClaws(b, fore, 0.95, 0.35, 0.372, z, 0.1, 0.064);
    part(b, hind, 0.95, -0.44).loft(ZONE.coat, [
      [-0.46, 1.14, 0.1, 0.1, 0.05], [-0.48, 0.98, 0.21, 0.19, 0.125], [-0.46, 0.82, 0.2, 0.2, 0.12],
      [-0.43, 0.69, 0.135, 0.16, 0.09], [-0.455, 0.57, 0.074, 0.092, 0.06], [-0.495, 0.47, 0.054, 0.068, 0.051],
      [-0.5, 0.41, 0.048, 0.052, 0.045], [-0.488, 0.28, 0.039, 0.044, 0.038], [-0.478, 0.17, 0.046, 0.052, 0.046],
      [-0.468, 0.12, 0.042, 0.042, 0.041], [-0.458, 0.085, 0.052, 0.047, 0.05],
    ], { segs: 10, steps: 1, z: zh });
    addClaws(b, hind, 0.95, -0.44, -0.456, zh, 0.1, 0.064);
  }
  const tail = part(b, 6, 1.15, -0.69);
  tail.loft(ZONE.coat, [
    [-0.66, 1.17, 0.04, 0.04, 0.045], [-0.73, 1.12, 0.03, 0.03, 0.032], [-0.76, 0.98, 0.022, 0.022, 0.022],
    [-0.765, 0.66, 0.016, 0.016, 0.016],
  ], { segs: 7 });
  tail.loft(ZONE.hoof, [[-0.765, 0.68, 0.016, 0.016, 0.016], [-0.768, 0.54, 0.042, 0.042, 0.038], [-0.77, 0.38, 0.008, 0.008, 0.008]], { segs: 7 });
  return finish(b, pivot, poll);
}

/** Species 1: a sheep in full fleece, bare face and shins, 0.87 m at the back. */
function buildSheep(): SpeciesMesh {
  const b = makeBuilder();
  const pivot: [number, number] = [0.25, 0.63], poll: [number, number] = [0.475, 0.868];
  const torso = part(b, 0, 0, 0), head = part(b, 1, pivot[1], pivot[0]), neck = part(b, NECK, pivot[1], pivot[0]);
  torso.loft(ZONE.coat, [
    [-0.49, 0.67, 0.06, 0.06, 0.06], [-0.455, 0.665, 0.145, 0.15, 0.145], [-0.36, 0.655, 0.2, 0.21, 0.225],
    [-0.22, 0.64, 0.225, 0.235, 0.265], [-0.04, 0.63, 0.23, 0.25, 0.28], [0.15, 0.64, 0.232, 0.25, 0.268],
    [0.29, 0.655, 0.215, 0.23, 0.225], [0.39, 0.665, 0.15, 0.17, 0.155], [0.44, 0.67, 0.05, 0.06, 0.06],
  ], { segs: 22, steps: 3, square: 0.92, curl: 0.0055 });
  neck.loft(ZONE.coat, [
    [0.24, 0.64, 0.15, 0.17, 0.14], [0.35, 0.71, 0.14, 0.17, 0.125], [0.43, 0.79, 0.115, 0.13, 0.105], [0.49, 0.855, 0.05, 0.06, 0.06],
  ], { segs: 15, steps: 3, curl: 0.0045 });
  head.loft(ZONE.skin, [
    [0.45, 0.888, 0.03, 0.04, 0.04], [0.475, 0.872, 0.056, 0.07, 0.062], [0.52, 0.836, 0.06, 0.09, 0.068],
    [0.575, 0.785, 0.05, 0.08, 0.055], [0.63, 0.732, 0.043, 0.062, 0.044], [0.668, 0.698, 0.036, 0.044, 0.038],
    [0.688, 0.68, 0.015, 0.02, 0.018],
  ], { segs: 11 });
  head.loft(ZONE.coat, [[0.44, 0.896, 0.028, 0.03, 0.045], [0.482, 0.9, 0.05, 0.03, 0.058], [0.53, 0.89, 0.024, 0.02, 0.042]], { segs: 11, steps: 2, curl: 0.003 });
  for (const { side, ear } of SIDES) {
    head.ball(ZONE.hoof, [0.686, 0.7, side * 0.017], [0.008, 0.009, 0.008], 0, 0, 5, 4);
    part(b, ear, 0.862, 0.475).ball(ZONE.skin, [0.472, 0.856, side * 0.125], [0.02, 0.031, 0.078], 0, side * -0.25, 7, 5);
    addCurvedHorn(b, 0.468, 0.905, side * 0.05, side, 0.15, 0.07, -0.09, 0.03, pivot[1], pivot[0]);
  }
  addEyes(b, 0.535, 0.846, 0.061, 0.018);

  for (const { side, fore, hind } of SIDES) {
    const z = side * 0.12;
    const front = part(b, fore, 0.62, 0.22), back = part(b, hind, 0.62, -0.25);
    front.loft(ZONE.coat, [[0.22, 0.66, 0.07, 0.07, 0.04], [0.22, 0.52, 0.09, 0.09, 0.07], [0.22, 0.4, 0.052, 0.054, 0.046]], { segs: 10, steps: 3, z, curl: 0.003 });
    front.loft(ZONE.skin, [
      [0.22, 0.44, 0.04, 0.042, 0.036], [0.224, 0.36, 0.033, 0.034, 0.031], [0.226, 0.295, 0.034, 0.03, 0.032],
      [0.221, 0.25, 0.025, 0.027, 0.025], [0.219, 0.15, 0.021, 0.025, 0.021], [0.221, 0.095, 0.027, 0.031, 0.027], [0.228, 0.055, 0.028, 0.026, 0.027],
    ], { segs: 9, steps: 1, z });
    addClaws(b, fore, 0.62, 0.22, 0.229, z, 0.062, 0.038);
    back.loft(ZONE.coat, [[-0.26, 0.7, 0.09, 0.09, 0.05], [-0.27, 0.54, 0.13, 0.12, 0.085], [-0.25, 0.4, 0.065, 0.075, 0.05]], { segs: 10, steps: 3, z, curl: 0.003 });
    back.loft(ZONE.skin, [
      [-0.25, 0.44, 0.045, 0.055, 0.04], [-0.262, 0.36, 0.038, 0.046, 0.034], [-0.286, 0.29, 0.032, 0.038, 0.031],
      [-0.286, 0.24, 0.026, 0.029, 0.026], [-0.278, 0.15, 0.021, 0.025, 0.021], [-0.274, 0.095, 0.027, 0.031, 0.027], [-0.266, 0.055, 0.028, 0.026, 0.027],
    ], { segs: 9, steps: 1, z });
    addClaws(b, hind, 0.62, -0.25, -0.265, z, 0.062, 0.038);
  }
  part(b, 6, 0.75, -0.46).loft(ZONE.coat, [
    [-0.45, 0.77, 0.05, 0.05, 0.05], [-0.5, 0.71, 0.045, 0.045, 0.045], [-0.52, 0.6, 0.038, 0.038, 0.036], [-0.522, 0.5, 0.014, 0.014, 0.014],
  ], { segs: 9, steps: 3, curl: 0.003 });
  return finish(b, pivot, poll);
}

/** Species 2: a long, deep-sided domestic pig: jowls, a snout disc, ears over the eyes, a curled tail. */
function buildPig(): SpeciesMesh {
  const b = makeBuilder();
  const pivot: [number, number] = [0.2, 0.5], poll: [number, number] = [0.45, 0.49];
  const torso = part(b, 0, 0, 0), head = part(b, 1, pivot[1], pivot[0]), neck = part(b, NECK, pivot[1], pivot[0]);
  torso.loft(ZONE.coat, [
    [-0.47, 0.55, 0.05, 0.06, 0.05], [-0.435, 0.545, 0.12, 0.14, 0.13], [-0.34, 0.515, 0.205, 0.205, 0.205],
    [-0.18, 0.485, 0.24, 0.235, 0.23], [0.02, 0.47, 0.25, 0.25, 0.245], [0.2, 0.475, 0.235, 0.245, 0.235],
    [0.33, 0.48, 0.205, 0.215, 0.205], [0.41, 0.48, 0.14, 0.15, 0.14], [0.45, 0.48, 0.05, 0.06, 0.05],
  ], { segs: 18, square: 0.92 });
  neck.loft(ZONE.coat, [
    [0.22, 0.49, 0.19, 0.2, 0.17], [0.35, 0.5, 0.185, 0.21, 0.172], [0.45, 0.492, 0.158, 0.19, 0.152],
    [0.53, 0.465, 0.112, 0.15, 0.115], [0.6, 0.432, 0.072, 0.108, 0.078], [0.665, 0.405, 0.056, 0.072, 0.059],
    [0.695, 0.395, 0.03, 0.035, 0.035],
  ], { segs: 14 });
  head.loft(ZONE.skin, [
    [0.672, 0.403, 0.05, 0.056, 0.05], [0.688, 0.398, 0.066, 0.07, 0.069], [0.71, 0.392, 0.064, 0.068, 0.067], [0.716, 0.39, 0.035, 0.038, 0.04],
  ], { segs: 13, steps: 1 });
  for (const { side, ear } of SIDES) {
    head.ball(ZONE.hoof, [0.724, 0.395, side * 0.023], [0.006, 0.017, 0.011], 0, 0, 6, 4);
    // A broad flap leaning forward and out from the crown.
    part(b, ear, 0.65, 0.42).ball(ZONE.coat, [0.475, 0.632, side * 0.125], [0.088, 0.013, 0.058], -0.6, side * 0.5, 10, 5);
  }
  addEyes(b, 0.55, 0.528, 0.083, 0.016);

  for (const { side, fore, hind } of SIDES) {
    const z = side * 0.135;
    part(b, fore, 0.48, 0.24).loft(ZONE.coat, [
      [0.24, 0.56, 0.08, 0.08, 0.05], [0.24, 0.43, 0.1, 0.1, 0.078], [0.243, 0.31, 0.066, 0.066, 0.058],
      [0.25, 0.225, 0.048, 0.044, 0.045], [0.246, 0.17, 0.037, 0.038, 0.036], [0.244, 0.1, 0.036, 0.04, 0.036], [0.25, 0.055, 0.037, 0.035, 0.036],
    ], { segs: 9, z });
    addClaws(b, fore, 0.48, 0.24, 0.251, z, 0.062, 0.046);
    part(b, hind, 0.48, -0.27).loft(ZONE.coat, [
      [-0.27, 0.6, 0.12, 0.12, 0.05], [-0.29, 0.45, 0.16, 0.14, 0.095], [-0.275, 0.32, 0.09, 0.1, 0.066],
      [-0.302, 0.225, 0.046, 0.055, 0.045], [-0.303, 0.17, 0.037, 0.041, 0.036], [-0.295, 0.1, 0.036, 0.04, 0.036], [-0.288, 0.055, 0.037, 0.035, 0.036],
    ], { segs: 9, z });
    addClaws(b, hind, 0.48, -0.27, -0.287, z, 0.062, 0.046);
  }
  const tail = part(b, 6, 0.62, -0.45);
  const curl = (i: number): Vec => {
    const a = i * 0.95;
    return [-0.455 - i * 0.011, 0.615 + Math.sin(a) * 0.026, Math.cos(a) * 0.024 - 0.024];
  };
  for (let i = 0; i < 7; i++) tail.limb(ZONE.coat, curl(i), 0.012 - i * 0.0012, curl(i + 1), 0.0108 - i * 0.0012, 5);
  return finish(b, pivot, poll);
}

/** Species 3: a hen or rooster: full breast, folded wings, a tent of tail feathers, a serrated comb, four toes. */
function buildChicken(): SpeciesMesh {
  const b = makeBuilder();
  const pivot: [number, number] = [0.09, 0.32], poll: [number, number] = [0.206, 0.532];
  const torso = part(b, 0, 0, 0), head = part(b, 1, pivot[1], pivot[0]), neck = part(b, NECK, pivot[1], pivot[0]), comb = part(b, 7, pivot[1], pivot[0]);
  torso.loft(ZONE.coat, [
    [-0.23, 0.375, 0.02, 0.03, 0.03], [-0.185, 0.35, 0.055, 0.08, 0.07], [-0.1, 0.305, 0.095, 0.12, 0.117],
    [-0.01, 0.275, 0.12, 0.125, 0.138], [0.07, 0.275, 0.128, 0.115, 0.13], [0.13, 0.3, 0.105, 0.09, 0.1], [0.175, 0.325, 0.045, 0.045, 0.045],
  ], { segs: 15 });
  const tail = part(b, 6, 0.36, -0.18);
  for (let k = 0; k < 6; k++) {
    // Pairs of feathers, the middle ones upright, leaning apart towards the outside.
    const a = 2.05 + (k >> 1) * 0.28, out = (k & 1 ? 1 : -1) * (0.012 + (k >> 1) * 0.017), [c, s] = [Math.cos(a), Math.sin(a)];
    const at = (r: number, up: number, half: number): Section => [-0.17 + c * r, 0.35 + s * r, up, up, half];
    tail.loft(ZONE.coat, [at(0, 0.02, 0.014), at(0.08, 0.034, 0.01), at(0.145, 0.034, 0.007), at(0.185, 0.013, 0.004)], { segs: 6, steps: 1, z: out });
  }
  neck.loft(ZONE.coat, [
    [0.05, 0.31, 0.08, 0.08, 0.085], [0.12, 0.375, 0.066, 0.072, 0.07], [0.165, 0.45, 0.046, 0.05, 0.048],
    [0.19, 0.51, 0.04, 0.036, 0.037], [0.206, 0.536, 0.033, 0.03, 0.032], [0.214, 0.55, 0.012, 0.012, 0.014],
  ], { segs: 12, steps: 3 });
  head.ball(ZONE.coat, [0.218, 0.535, 0], [0.042, 0.037, 0.035], -0.2, 0, 9, 6);
  head.loft(ZONE.horn, [[0.245, 0.533, 0.016, 0.016, 0.017], [0.276, 0.527, 0.011, 0.011, 0.011], [0.303, 0.514, 0.003, 0.004, 0.003]], { segs: 7, steps: 1 });
  comb.loft(ZONE.comb, [[0.17, 0.565, 0.012, 0.02, 0.006], [0.215, 0.575, 0.018, 0.02, 0.008], [0.262, 0.56, 0.01, 0.014, 0.006]], { segs: 6 });
  for (let k = 0; k < 5; k++) {
    const x = 0.176 + k * 0.019, high = [0.01, 0.018, 0.021, 0.016, 0.008][k]!;
    comb.limb(ZONE.comb, [x, 0.58, 0], 0.0095, [x - 0.006, 0.58 + high, 0], 0.0045, 5);
  }
  addEyes(b, 0.232, 0.543, 0.031, 0.0085);
  for (const { side, fore } of SIDES) {
    head.ball(ZONE.comb, [0.25, 0.492, side * 0.011], [0.011, 0.025, 0.007], 0, 0, 6, 5);  // wattles
    torso.loft(ZONE.belly, [
      [-0.215, 0.35, 0.012, 0.014, 0.008], [-0.14, 0.335, 0.04, 0.045, 0.02], [-0.04, 0.32, 0.066, 0.07, 0.026],
      [0.05, 0.315, 0.06, 0.055, 0.02], [0.09, 0.315, 0.016, 0.016, 0.008],
    ], { segs: 9, z: side * 0.122 });
    const z = side * 0.062, leg = part(b, fore, 0.22, 0);
    leg.loft(ZONE.coat, [[0.005, 0.25, 0.05, 0.05, 0.03], [0.002, 0.18, 0.05, 0.055, 0.04], [-0.01, 0.115, 0.018, 0.02, 0.017]], { segs: 8, steps: 1, z });
    leg.limb(ZONE.horn, [-0.011, 0.125, z], 0.0105, [0.004, 0.02, z], 0.0095);
    for (const toe of [-0.5, 0, 0.5]) leg.limb(ZONE.horn, [0.004, 0.013, z], 0.009, [0.004 + 0.062 * Math.cos(toe), 0.006, z + 0.062 * Math.sin(toe)], 0.0045, 5);
    leg.limb(ZONE.horn, [0.004, 0.013, z], 0.008, [-0.026, 0.006, z], 0.004, 5);
  }
  return finish(b, pivot, poll);
}

export function buildAllSpeciesMeshes(): SpeciesMesh[] {
  return [buildCattle(), buildSheep(), buildPig(), buildChicken()];
}
