// Small things that dress more than one machine: a lamp, a barrel, a crate, a sack, a handwheel, a gauge, a lantern, a
// window. Sculta coordinates (Z up, the front is -y). Each takes a name prefix, so a recipe may use it more than once.
import {box, cyl, pipe, solid, repeat, join} from './components.mjs';
import {still, cone, ends, r4, tube} from './shapes.mjs';

/** The status lamp as a part: a copper foot and a light, standing (`z`), looking out of the front (`y`) or a side (`x`). */
export const lamp = (at, axis = 'z', r = .045) => ({
  mesh: () => {
    const turn = {z: '', y: ' | rot(90,0,0)', x: ' | rot(0,90,0)', '-x': ' | rot(0,-90,0)'}[axis];
    return join(
      solid('foot', `cyl(${r4(r * 1.25)},.024,segs=12)${turn}`, 'copper'),
      solid('light', `cone(${r},${r4(r * .6)},${r4(r * 1.3)},segs=12) | move(0,0,${r4(.012 + r * .65)})${turn}`, 'status_lamp'),
    );
  },
  motion: still(at),
});
/** A stave barrel standing on `at`, `r` at its belly. */
export const barrel = (n, [x, y, z], r, h, mat = 'timber', hoop = 'graphite', seg = 12) => join(
  cone(n + 'Low', r * .82, r, h / 2, [x, y, z + h / 4], mat, seg),
  cone(n + 'High', r, r * .82, h / 2, [x, y, z + h * .75], mat, seg),
  repeat(2, (k) => cyl(n + 'Hoop' + k, r4(r * .985), r4(h * .07), [x, y, r4(z + h * (k ? .76 : .24))], hoop, seg)),
  cyl(n + 'Lid', r4(r * .70), .012, [x, y, r4(z + h + .004)], 'timber_dark', seg),
);
/** A crate standing on `at`: a box in a frame of battens. */
export const crate = (n, [x, y, z], [w, d, h], mat = 'timber_light', trim = 'timber_dark') => join(
  box(n + 'Box', [w - .02, d - .02, h - .01], [x, y, r4(z + h / 2)], mat),
  repeat(2, (k) => box(n + 'Rim' + k, [w, d, .035], [x, y, r4(z + (k ? h - .0175 : .0175))], trim)),
  ends((s, i) => box(n + 'Post' + i, [.035, r4(d + .008), h - .075], [r4(x + s * (w / 2 - .0135)), y, r4(z + h / 2)], trim)),
);
/** A tied sack standing on `at`, `w` wide. */
export const sack = (n, [x, y, z], w, h, mat = 'rope', turn = 0) => {
  const oct = (a, b) => { const c = Math.min(a, b) * .3; return `[${[[-a + c, -b], [a - c, -b], [a, -b + c], [a, b - c], [a - c, b], [-a + c, b], [-a, b - c], [-a, -b + c]].map((p) => `(${p.map(r4)})`)}]`; };
  const at = (z, k) => `(${r4(z * h)},${oct(w * k / 2, w * k * .36)})`;
  return join(
    solid(n + 'Bag', `loft([${at(0, .82)},${at(.22, 1.02)},${at(.62, .94)},${at(.80, .42)}]) | rot(0,0,${turn}) | move(${r4(x)},${r4(y)},${r4(z)})`, mat),
    solid(n + 'Ear', `loft([${at(.80, .34)},${at(1, .62)}]) | rot(0,0,${turn}) | move(${r4(x)},${r4(y)},${r4(z)})`, mat),
    cyl(n + 'Tie', r4(w * .23), .022, [x, y, r4(z + h * .80)], 'poppy', 8),
  );
};
/** A handwheel round `at`, its axle along `axis`. */
export const handwheel = (n, at, r, mat = 'poppy', axis = 'y', seg = 14) => {
  const turn = {y: ' | rot(90,0,0)', x: ' | rot(0,90,0)', z: ''}[axis], put = ` | move(${at})`;
  return join(
    solid(n + 'Rim', `pipe(${r},${r4(r * .76)},.026,segs=${seg})${turn}${put}`, mat),
    repeat(2, (k) => solid(n + 'Arm' + k, `box(${r4(r * 1.7)},${r4(r * .17)},.018) | rot(0,0,${k * 90 + 30})${turn}${put}`, mat)),
    solid(n + 'Hub', `cyl(${r4(r * .22)},.046,segs=8)${turn}${put}`, 'copper'),
  );
};
/** A dial on the front at `at`. */
export const gauge = (n, [x, y, z], r, needle = 40) => join(
  cyl(n + 'Case', r, .040, [x, y, z], 'copper', 14, 'y'),
  cyl(n + 'Face', r4(r * .80), .046, [x, y, z], 'ivory', 14, 'y'),
  solid(n + 'Needle', `box(.014,.052,${r4(r * .62)}) | move(0,0,${r4(r * .24)}) | rot(0,${needle},0) | move(${x},${y},${z})`, 'poppy'),
);
/** A lantern hanging from `at`. */
export const lantern = (n, [x, y, z], s = 1) => join(
  cyl(n + 'Hook', r4(.010 * s), r4(.08 * s), [x, y, r4(z - .03 * s)], 'graphite', 6),
  cone(n + 'Cap', .062 * s, .020 * s, .045 * s, [x, y, z - .09 * s], 'copper', 8),
  cyl(n + 'Glass', r4(.042 * s), r4(.085 * s), [x, y, r4(z - .155 * s)], 'lamp_warm', 8),
  cyl(n + 'Base', r4(.055 * s), r4(.022 * s), [x, y, r4(z - .205 * s)], 'copper', 8),
);
/** A window in a wall facing the front at `at`: frame, pane and a cross. */
export const window = (n, [x, y, z], [w, h], mat = 'ivory', pane = 'glass') => join(
  box(n + 'Frame', [w, .050, h], [x, y, z], mat),
  box(n + 'Pane', [w - .07, .056, h - .07], [x, y, z], pane),
  box(n + 'Bar', [.022, .062, h - .068], [x, y, z], mat),
  box(n + 'Cross', [w - .068, .0605, .022], [x, y, z], mat),
);
/** A pipe with a flange at each end of its run. */
export const flanged = (n, points, r, mat, seg = 8) => join(
  tube(n, points, r, mat, seg),
  [points[0], points.at(-1)].map(([x, y, z], i) => cyl(n + 'Flange' + i, r4(r * 1.6), .030, [x, y, z], 'copper', seg)),
);
/** Upright ribbed glass or metal rings: `n` rings of `r` from `z` up, `gap` apart. */
export const rings = (n, [x, y, z], r, count, gap, mat, thick = .03, seg = 14) => repeat(count, (k) => cyl(n + k, r, thick, [x, y, r4(z + k * gap)], mat, seg));
export {pipe};