// The townsfolk figure (`townsfolk.ts`): one sculpted low-poly person facing +X, feet at y = 0, about 1.66 m tall, with
// every hair style, hat and prop in the same mesh. `townsfolk-shaders.ts` hides the parts a person doesn't have and
// bends arms and legs at the joints below. Built with `sculpt.ts`, whose vertex layout it uses.
//
// To add a part: a `PART` id, its shapes here, and when it shows (and how it moves) in the vertex shader.

import { addBox, addEllipsoid, addLathe, addLimb, addLoft, makeBuilder } from './sculpt.ts';

/** Body parts (meta x). Left is -Z, right is +Z. */
export const PART = {
  torso: 0, head: 1, legL: 2, legR: 3, armL: 4, armR: 5, hair: 6, longHair: 7, bun: 8, beard: 9,
  straw: 10, cap: 11, apron: 12, skirt: 13, crate: 14, bowl: 15, bed: 16,
} as const;

/** Material zones (meta w), coloured by the fragment shader. */
export const ZONE = {
  skin: 0, coat: 1, legs: 2, shoe: 3, hair: 4, eye: 5, mouth: 6, straw: 7, cap: 8, leather: 9, wood: 10, clay: 11,
  blanket: 12, sheet: 13,
} as const;

/** Joints (metres) the shader bends the mesh at. */
export const JOINT = { hip: 0.82, knee: 0.45, shoulder: 1.31, shoulderZ: 0.178, elbow: 1.045, neck: 1.41 } as const;

export interface FolkMesh {
  verts: Float32Array;
  indices: Uint16Array;
}

/** The furthest-forward point of a skull's vertices at height `y` and `z` from the middle, between its rings. */
function faceAt(verts: readonly number[], y: number, z: number): number {
  let sum = 0, weight = 0;
  for (let i = 0; i < verts.length; i += 10) {
    if (verts[i]! < 0.03) continue;
    const w = 1 / ((verts[i + 1]! - y) ** 2 + (Math.abs(verts[i + 2]!) - z) ** 2 + 1e-6) ** 2;
    sum += w * verts[i]!;
    weight += w;
  }
  return sum / weight;
}

/** The figure, or with `far` a coarser one without the small parts of the face, for people some way off. */
export function buildFolkMesh(far = false): FolkMesh {
  const b = makeBuilder(far ? 0.42 : 1);
  const { hip, knee, shoulder, shoulderZ, elbow, neck } = JOINT;

  // A belted coat to the thighs: chest, waist and shoulders sloping to the neck, with a turned-down collar.
  addLathe(b, 0, 0, [
    [0.72, 0, 0], [0.72, 0.137, 0.178], [0.8, 0.131, 0.173], [0.88, 0.115, 0.157], [0.955, 0.101, 0.139], [1.0, 0.101, 0.138],
    [1.09, 0.112, 0.152], [1.19, 0.121, 0.166], [1.27, 0.112, 0.177], [1.325, 0.09, 0.158], [1.362, 0.066, 0.102], [1.39, 0.052, 0.06], [1.395, 0, 0],
  ], PART.torso, 0, 0, ZONE.coat, 14);
  if (!far) {
    addLathe(b, 0.002, 0, [[1.347, 0.084, 0.126], [1.357, 0.087, 0.124], [1.394, 0.057, 0.061], [1.39, 0.048, 0.051]], PART.torso, 0, 0, ZONE.sheet, 12);
    for (let k = 0; k < 4; k++) addEllipsoid(b, [0.103, 0.114, 0.122, 0.117][k]!, 1.03 + k * 0.075, 0, 0.007, 0.009, 0.009, PART.torso, 0, 0, ZONE.shoe, 6, 3);
    addBox(b, 0.102, 0.977, 0, 0.007, 0.02, 0.024, PART.torso, 0, 0, ZONE.wood);  // belt buckle
  }

  // Head: neck, a skull narrowing to the jaw and chin, nose, ears, brows, eyes and a mouth that opens to speak.
  addLimb(b, -0.006, 1.34, 0, 0.049, 0.004, 1.44, 0, 0.046, PART.head, neck, 0, ZONE.skin, 8);
  const skull = b.v.length;
  // The spine runs from the chin up, so "up" of a section is the back of the head and "down" the face.
  addLoft(b, [
    [0.05, 1.438, 0.032, 0.026, 0.024], [0.037, 1.453, 0.06, 0.054, 0.041], [0.024, 1.483, 0.078, 0.066, 0.053], [0.014, 1.52, 0.092, 0.078, 0.062],
    [0.008, 1.555, 0.1, 0.081, 0.069], [0.006, 1.592, 0.1, 0.085, 0.072], [0.004, 1.628, 0.086, 0.075, 0.063], [0.002, 1.652, 0.052, 0.045, 0.04], [0.002, 1.664, 0.026, 0.022, 0.02],
  ], PART.head, neck, 0, ZONE.skin, { segs: 16, steps: 1 });
  // How far forward the bare skull reaches at a height, `z` from its middle: where the features sit.
  const skin = b.v.slice(skull), face = (y: number, z: number): number => faceAt(skin, y, z);
  if (!far) {
    addLoft(b, [[0.082, 1.567, 0.006, 0.008, 0.007], [0.09, 1.542, 0.011, 0.01, 0.009], [0.096, 1.522, 0.015, 0.01, 0.0135], [0.089, 1.511, 0.009, 0.005, 0.0105]],
      PART.head, neck, 0, ZONE.skin, { segs: 7, steps: 1 });
  }
  for (const side of [1, -1]) {
    if (!far) addEllipsoid(b, -0.008, 1.54, side * 0.071, 0.017, 0.03, 0.009, PART.head, neck, 0, ZONE.skin, 7, 5, 0.2, side * -0.25);
    if (!far) addEllipsoid(b, face(1.553, 0.03) - 0.004, 1.553, side * 0.03, 0.0065, 0.0062, 0.0125, PART.head, 1.553, 0.079, ZONE.sheet, 8, 5);
    addEllipsoid(b, face(1.553, 0.03) - 0.0015, 1.553, side * 0.03, 0.005, 0.0064, 0.0066, PART.head, 1.553, 0.08, ZONE.eye, 7, 5);
    if (!far) addEllipsoid(b, face(1.572, 0.032), 1.572, side * 0.032, 0.0045, 0.0042, 0.0185, PART.head, neck, 0, ZONE.hair, 6, 3);
  }
  if (!far) addEllipsoid(b, face(1.489, 0) - 0.0015, 1.489, 0, 0.0045, 0.0046, 0.02, PART.head, 1.489, 0.089, ZONE.mouth, 8, 4);

  // Hair: a close cut from the forehead to the nape, and what hangs, sits or grows under it.
  addLoft(b, [
    [-0.05, 1.468, 0.03, 0.03, 0.04], [-0.044, 1.505, 0.052, 0.045, 0.064], [-0.034, 1.552, 0.066, 0.05, 0.077], [-0.02, 1.6, 0.082, 0.098, 0.081],
    [-0.01, 1.638, 0.08, 0.089, 0.073], [-0.006, 1.662, 0.06, 0.066, 0.056], [-0.004, 1.677, 0.036, 0.04, 0.034], [-0.004, 1.683, 0.013, 0.014, 0.012],
  ], PART.hair, neck, 0, ZONE.hair, { segs: 16, steps: 1 });
  addLoft(b, [
    [-0.075, 1.3, 0.02, 0.02, 0.06], [-0.075, 1.36, 0.036, 0.034, 0.085], [-0.064, 1.45, 0.05, 0.045, 0.088], [-0.048, 1.54, 0.058, 0.056, 0.084], [-0.03, 1.61, 0.05, 0.05, 0.06],
  ], PART.longHair, neck, 0, ZONE.hair, { segs: 11, steps: 1 });
  addEllipsoid(b, -0.115, 1.625, 0, 0.042, 0.04, 0.043, PART.bun, neck, 0, ZONE.hair, 9, 6);
  addLoft(b, [
    [0.05, 1.412, 0.018, 0.02, 0.02], [0.042, 1.435, 0.046, 0.042, 0.042], [0.03, 1.465, 0.06, 0.059, 0.055], [0.02, 1.495, 0.05, 0.063, 0.061], [0.008, 1.53, 0.012, 0.02, 0.066],
  ], PART.beard, neck, 0, ZONE.hair, { segs: 12, steps: 1 });

  // Hats.
  addLathe(b, -0.012, 0, [
    [1.61, 0.08, 0.075], [1.604, 0.196, 0.19], [1.615, 0.198, 0.192], [1.632, 0.108, 0.098], [1.7, 0.092, 0.082],
    [1.722, 0.06, 0.054], [1.726, 0, 0],
  ], PART.straw, neck, 0, ZONE.straw, 16);
  addLathe(b, -0.012, 0, [
    [1.596, 0.094, 0.08], [1.603, 0.108, 0.093], [1.645, 0.106, 0.091], [1.652, 0.1, 0.086], [1.69, 0.078, 0.068],
    [1.712, 0.04, 0.036], [1.716, 0, 0],
  ], PART.cap, neck, 0, ZONE.cap, 14);

  for (const side of [1, -1]) {
    const leg = side > 0 ? PART.legR : PART.legL, arm = side > 0 ? PART.armR : PART.armL;
    const lz = side * 0.088, sz = side * shoulderZ;
    // Trousers over thigh, knee and calf; the front of a leg is "up".
    addLoft(b, [
      [0, hip + 0.03, 0.06, 0.07, 0.06], [0.004, hip - 0.08, 0.072, 0.076, 0.07], [0.004, 0.6, 0.066, 0.067, 0.064], [0.004, knee + 0.03, 0.057, 0.054, 0.054],
      [0, knee - 0.03, 0.052, 0.055, 0.051], [-0.006, 0.34, 0.045, 0.058, 0.05], [-0.004, 0.2, 0.043, 0.045, 0.044], [0, 0.09, 0.047, 0.047, 0.047],
    ], leg, hip, 0, ZONE.legs, { segs: 9, steps: 1, z: lz });
    // A work shoe: ankle, heel, instep and toe.
    addLoft(b, [
      [-0.055, 0.045, 0.03, 0.04, 0.026], [-0.03, 0.05, 0.06, 0.049, 0.039], [0.03, 0.044, 0.054, 0.043, 0.04], [0.09, 0.034, 0.034, 0.033, 0.046], [0.145, 0.028, 0.022, 0.027, 0.04], [0.17, 0.024, 0.01, 0.02, 0.02],
    ], leg, hip, 0, ZONE.shoe, { segs: 9, steps: 1, z: lz + side * 0.008 });
    // Sleeves, then a hand with the fingers together and the thumb in front.
    const out = side * 0.02, wrist = 0.815;
    addLimb(b, 0, shoulder - 0.012, sz, 0.05, 0, elbow, sz + out, 0.041, arm, shoulder, 0, ZONE.coat, 8);
    addLimb(b, 0, elbow, sz + out, 0.041, 0.004, wrist + 0.02, sz + out, 0.032, arm, shoulder, 0, ZONE.coat, 8);
    addLoft(b, [
      [0.004, wrist + 0.02, 0.022, 0.022, 0.018], [0.006, wrist - 0.03, 0.036, 0.032, 0.017], [0.008, wrist - 0.07, 0.036, 0.034, 0.016],
      [0.01, wrist - 0.115, 0.027, 0.028, 0.012], [0.012, wrist - 0.145, 0.014, 0.014, 0.008],
    ], arm, shoulder, 0, ZONE.skin, { segs: 8, steps: 1, z: sz + out });
    if (!far) addLimb(b, 0.032, wrist - 0.022, sz + out * 0.8, 0.011, 0.052, wrist - 0.075, sz + out * 0.4, 0.0085, arm, shoulder, 0, ZONE.skin, 6);
  }

  // Work apron over the front, and a long skirt in place of the coat's hem.
  addLoft(b, [
    [0.172, 0.55, 0.012, 0.012, 0.126], [0.152, 0.66, 0.022, 0.022, 0.142], [0.12, 0.8, 0.034, 0.034, 0.14], [0.086, 0.95, 0.03, 0.032, 0.126],
    [0.09, 1.05, 0.026, 0.032, 0.098], [0.102, 1.19, 0.024, 0.027, 0.084], [0.1, 1.22, 0.01, 0.018, 0.08],
  ], PART.apron, 0, 0, ZONE.leather, { segs: 12, steps: 1, square: 0.6 });
  addLathe(b, 0, 0, [
    [0.35, 0, 0], [0.34, 0.196, 0.228], [0.37, 0.2, 0.232], [0.56, 0.176, 0.21], [0.72, 0.151, 0.191], [0.8, 0.141, 0.183], [0.9, 0.117, 0.16], [0.96, 0.106, 0.145], [0.965, 0, 0],
  ], PART.skirt, hip, 0, ZONE.coat, 12);

  // Props: a load from the depot, a bowl, and a bed on the floor (pallet, pillow, blanket) along the lying body.
  addBox(b, 0.35, 1.06, 0, 0.13, 0.1, 0.175, PART.crate, 0, 0, ZONE.wood);
  addLathe(b, 0.32, -0.05, [
    [1.0, 0, 0], [1.0, 0.034, 0.034], [1.024, 0.064, 0.064], [1.052, 0.074, 0.074], [1.047, 0.062, 0.062], [1.037, 0, 0],
  ], PART.bowl, 0, 0, ZONE.clay, 10);
  addBox(b, 0.05, 0.03, 0, 0.94, 0.03, 0.35, PART.bed, 0, 0, ZONE.sheet);
  addEllipsoid(b, -0.74, 0.08, 0, 0.13, 0.055, 0.23, PART.bed, 0, 0, ZONE.sheet, 9, 6);
  addLoft(b, [
    [-0.45, 0.05, 0.24, 0.04, 0.29], [-0.3, 0.05, 0.32, 0.04, 0.35], [0.2, 0.05, 0.31, 0.04, 0.36], [0.75, 0.05, 0.22, 0.04, 0.34], [1.0, 0.05, 0.21, 0.04, 0.32],
  ], PART.bed, 0, 0, ZONE.blanket, { segs: 14 });
  return { verts: new Float32Array(b.v), indices: new Uint16Array(b.idx) };
}
