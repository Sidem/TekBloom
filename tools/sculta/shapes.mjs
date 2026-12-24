// Shapes shared by the newer families, on top of components.mjs: free beams and tubes between two points, plates cut to
// an outline, lofted shells, and helpers that repeat a part on both sides, on the corners or round an axis.
// Sculta coordinates (Z up, a machine's front is -y). Add a shape here once a second family needs it.
import {solid, repeat, join} from './components.mjs';

export const r4 = (v) => +v.toFixed(4);
/** The motion of a part that stands still but shows live status: a lamp, a fire (`parts`). */
export const still = (pivot = [0, 0, 0], live = false) => () => ({kind: 'slide', pivot, rate: 0, live});
const list = (points) => `[${points.map(([x, y]) => `(${r4(x)},${r4(y)})`).join(',')}]`;
const deg = (a) => r4((a * 180) / Math.PI);

/** `fn(side, i)` for the left (-1) and the right (1). */
export const ends = (fn) => repeat(2, (i) => fn(i ? 1 : -1, i));
/** `fn(x, y, i)` for the four corners, x and y -1 or 1. */
export const corners = (fn) => repeat(4, (i) => fn(i % 2 ? 1 : -1, i > 1 ? 1 : -1, i));
/** `fn(degrees, k)` for `n` places round a circle. */
export const around = (n, fn, from = 0) => repeat(n, (k) => fn(r4(from + (k * 360) / n), k));

/** A finished piece, or several, moved on by `then` (Sculta pipes, e.g. 'rot(0,0,45) | move(1,0,0)'). */
export const moved = (then, ...pieces) => join(...pieces).replaceAll(' | mat(', ` | ${then} | mat(`);

/** A square beam from `a` to `b` that may lean both ways; its ends stay level. `w` thick, `W` at `b`. */
export function rake(name, a, b, w, mat, W = w) {
  const [lo, hi, wl, wh] = a[2] < b[2] ? [a, b, w, W] : [b, a, W, w];
  const sq = ([x, y], s) => list([[x - s / 2, y - s / 2], [x + s / 2, y - s / 2], [x + s / 2, y + s / 2], [x - s / 2, y + s / 2]]);
  return solid(name, `loft([(${r4(lo[2])},${sq(lo, wl)}),(${r4(hi[2])},${sq(hi, wh)})])`, mat);
}

/** A round bar of radius `r` from `a` to `b`, any direction; `R` its radius at `b`. */
export function rod(name, a, b, r, mat, seg = 8, R = r) {
  const d = [0, 1, 2].map((i) => b[i] - a[i]), len = Math.hypot(...d);
  const lean = deg(Math.acos(d[2] / len)), turn = deg(Math.atan2(d[1], d[0]));
  const mid = [0, 1, 2].map((i) => r4((a[i] + b[i]) / 2));
  const form = R === r ? `cyl(${r},${r4(len)},segs=${seg})` : `cone(${r},${R},${r4(len)},segs=${seg})`;
  return solid(name, `${form} | rot(0,${lean},0) | rot(0,0,${turn}) | move(${mid})`, mat);
}

/** A bent tube through `points`, one straight bar a stretch, each run a little past its ends so the bends close. */
export const tube = (name, points, r, mat, seg = 8) => repeat(points.length - 1, (k) => {
  const [a, b] = [points[k], points[k + 1]], d = [0, 1, 2].map((i) => b[i] - a[i]), len = Math.hypot(...d);
  const past = (p, s) => p.map((v, i) => v + (d[i] / len) * s * r * .45);
  return rod(name + k, k ? past(a, -1) : a, k < points.length - 2 ? past(b, 1) : b, r, mat, seg);
});

/** A plate standing across y at `y`, `deep` thick: its outline in (x, z). */
export const plateY = (name, points, y, deep, mat, turn = '') =>
  solid(name, `extrude2d(${list(points)},${r4(-deep / 2)},${r4(deep / 2)}) | rot(90,0,0) | move(0,${r4(y)},0)${turn}`, mat);
/** A plate standing across x at `x`, `wide` thick: its outline in (y, z). */
export const plateX = (name, points, x, wide, mat, turn = '') =>
  solid(name, `extrude2d(${list(points)},${r4(-wide / 2)},${r4(wide / 2)}) | rot(90,0,0) | rot(0,0,90) | move(${r4(x)},0,0)${turn}`, mat);
/** A pitched roof, its ridge along x: `half` deep from the ridge at (y, z) `at` down to the eaves `fall` lower, `wide` along x. */
export const gable = (name, half, fall, thick, wide, [x, y, z], mat) => plateX(name,
  [[y - half, z - fall], [y, z], [y + half, z - fall], [y + half, z - fall + thick], [y, z + thick], [y - half, z - fall + thick]], x, wide, mat);
/** The same with its ridge along y, `deep` along it. */
export const gableY = (name, half, fall, thick, deep, [x, y, z], mat) => plateY(name,
  [[x - half, z - fall], [x, z], [x + half, z - fall], [x + half, z - fall + thick], [x, z + thick], [x - half, z - fall + thick]], y, deep, mat);
/** A level plate at `z`, `high` thick: its outline in (x, y). */
export const plateZ = (name, points, z, high, mat) => solid(name, `extrude2d(${list(points)},${r4(z - high / 2)},${r4(z + high / 2)})`, mat);

const oct = (w, d, c) => list([[-w / 2 + c, -d / 2], [w / 2 - c, -d / 2], [w / 2, -d / 2 + c], [w / 2, d / 2 - c], [w / 2 - c, d / 2], [-w / 2 + c, d / 2], [-w / 2, d / 2 - c], [-w / 2, -d / 2 + c]]);
/** A shell through level octagons `[z, width, depth, corner cut]`, moved by `at`. */
export const shell = (name, sections, mat, at = [0, 0, 0]) =>
  solid(name, `loft([${sections.map(([z, w, d, c]) => `(${r4(z)},${oct(w, d, c)})`)}]) | move(${at.map(r4)})`, mat);

/** The outline of a level rectangle `w` by `d`, its corners rounded by `c` in `n` steps. */
const rounded = (w, d, c, n) => [[1, -1, -90], [1, 1, 0], [-1, 1, 90], [-1, -1, 180]].flatMap(([x, y, from]) => repeat(n + 1, (k) => {
  const a = ((from + (k * 90) / n) * Math.PI) / 180;
  return [x * (w / 2 - c) + c * Math.cos(a), y * (d / 2 - c) + c * Math.sin(a)];
}));
/** A smooth body lying along y, its nose at -y, through sections `[y, width, foot, top, corner]` from the tail to the nose. */
export const along = (name, levels, mat, most = 4, n = Math.min(most, Math.round(2 + 6 * Math.max(...levels.map((l) => l[4]))))) =>
  solid(name, `loft([${levels.map(([y, w, lo, hi, c]) => `(${r4(-y)},${list(rounded(w, hi - lo, c, n).map(([x, v]) => [x, v + (lo + hi) / 2]))})`)}]) | rot(90,0,0)`, mat);

/** An upright cone, `r` wide at its foot and `R` at its top, its middle at `at`. */
export const cone = (name, r, R, h, at, mat, seg = 12) => solid(name, `cone(${r},${R},${r4(h)},segs=${seg}) | move(${at.map(r4)})`, mat);
export const ball = (name, r, at, mat, segs = 12, rings = 8) => solid(name, `sphere(${r},segs=${segs},rings=${rings}) | move(${at.map(r4)})`, mat);
/** A box turned by `deg` about the upright axis after it was moved to `at`. */
export const spoke = (name, size, at, turn, mat) => solid(name, `box(${size}) | move(${at.map(r4)}) | rot(0,0,${r4(turn)})`, mat);
