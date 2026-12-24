// Fits each species' lying and grazing poses to its sculpted mesh (`animal-meshes.ts`) so both touch the ground:
// how far the body sinks to lie on its belly, and how much longer the neck grows for the muzzle to reach the grass.
// `grazePoint` is the same motion as `grazeHead` in `animal-shaders.ts`: change both together. To tune a species, change
// its `NECK_TURN` and `HEAD_TURN`; the stretch follows.

import { NECK } from './animal-meshes.ts';
import type { SpeciesMesh } from './animal-meshes.ts';

/** Fitted pose numbers a species' draw call passes to the shader. */
export interface Poses {
  /** Metres the body sinks when lying down (lowest torso point to the ground). */
  restDrop: number;
  /** `u_graze`: how much longer the neck grows (0.2 = a fifth), the radians the neck's end and the head turn by. */
  graze: [number, number, number];
}

/** Radians the neck and the head tip down when grazing: Cattle, Sheep, Pig, Chicken. */
const NECK_TURN = [-1.95, -1.9, -0.9, -2.15];
const HEAD_TURN = [-0.65, -0.7, -0.9, -1.1];
/** The share of the neck, from the shoulder, that bends; the rest hangs straight. */
export const NECK_BEND = 0.45;
/** Metres the muzzle stops above the ground, and the body sinks below its lowest point. */
const MUZZLE_CLEAR = 0.03;
const BELLY_SINK = 0.02;
const MAX_STRETCH = 1.5;

type Point = [number, number];

/** Where the point `rel` of the neck (else the head) goes; it and `poll` are from the head pivot. */
export function grazePoint(
  [x, y]: Point, [pollX, pollY]: Point, isNeck: boolean, stretch: number, neckTurn: number, headTurn: number,
): Point {
  const len = Math.hypot(pollX, pollY), k = 1 + stretch, dx = pollX / len, dy = pollY / len;
  const s = isNeck ? x * dx + y * dy : len, t = Math.min(Math.max(s / len, 0), 1), arc = Math.min(t / NECK_BEND, 1);
  const a = neckTurn * arc, r = (NECK_BEND * len * k) / neckTurn;
  const straight = (t - NECK_BEND * arc) * len * k + (s - t * len), c = Math.cos(a), n = Math.sin(a);
  let along = r * n + c * straight, up = r * (1 - c) + n * straight;
  if (isNeck) {
    const side = (y * dx - x * dy) * (1 + (1 / Math.sqrt(k) - 1) * Math.sin(Math.PI * t));
    along -= n * side;
    up += c * side;
  }
  const at: Point = [dx * along - dy * up, dy * along + dx * up];
  if (isNeck) return at;
  const hx = x - pollX, hy = y - pollY, hc = Math.cos(headTurn), hn = Math.sin(headTurn);
  return [at[0] + hx * hc - hy * hn, at[1] + hx * hn + hy * hc];
}

export function fitPoses(m: SpeciesMesh, species: number): Poses {
  const [px, py] = m.headPivot, poll: Point = [m.poll[0] - px, m.poll[1] - py];
  const neckTurn = NECK_TURN[species] ?? -1, headTurn = HEAD_TURN[species] ?? -1;
  let bellyY = Infinity;
  const head: { at: Point; neck: boolean }[] = [];
  for (let i = 0; i < m.verts.length; i += 10) {
    const x = m.verts[i]!, y = m.verts[i + 1]!, part = m.verts[i + 6]!;
    if (part === 0) bellyY = Math.min(bellyY, y);
    if (part === 1 || part === NECK) head.push({ at: [x - px, y - py], neck: part === NECK });
  }
  const lowest = (stretch: number): number =>
    Math.min(...head.map(({ at, neck }) => py + grazePoint(at, poll, neck, stretch, neckTurn, headTurn)[1]));
  let lo = 0, hi = lowest(0) <= MUZZLE_CLEAR ? 0 : MAX_STRETCH;
  for (let i = 0; i < 24 && hi > 0; i++) {
    const mid = (lo + hi) / 2;
    if (lowest(mid) > MUZZLE_CLEAR) lo = mid; else hi = mid;
  }
  return { restDrop: bellyY - BELLY_SINK, graze: [hi, neckTurn, headTurn] };
}
