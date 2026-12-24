// Long-Distance Pole (LONG_POLE, 2x2x4, game x/z in +-1, y in +-2): a transmission pylon. Four petrol legs sweep in from
// wide feet to a slim ivory mast with two pairs of arms, red obstruction lights at its tips. factory/pole_tower.rs shares the
// numbers here: the wires hang from the clamps under the arm tips (`ARMS`, `DROP`), the grid's colour goes round the legs
// at z BAND (leg() must match `LEGS` there) and the arm tips, and the peak ends at z 1.95.
import {box, cyl, solid, repeat, join} from '../components.mjs';

export const block = 'LONG_POLE';
export const label = 'Long-Distance Pole';
export const tiers = 1;
export const budgetClass = 'common';

/** Heights and the legs' distance from the middle there (both ways), feet to head. */
const LEGS = [[-1.84, .80], [-1.05, .50], [-.15, .32], [.85, .235], [1.66, .15]];
/** The arms' height and reach, lower pair first, and how far the clamp hangs under a tip. */
const ARMS = [[.85, .92], [1.45, .70]], DROP = .31;
const leg = (z) => {
  const up = LEGS.findIndex(([top]) => z <= top), i = up < 0 ? LEGS.length - 1 : Math.max(1, up);
  const [[z0, w0], [z1, w1]] = [LEGS[i - 1], LEGS[i]];
  return w0 + (w1 - w0) * (z - z0) / (z1 - z0);
};
/** A square bar `t` thick from `a` to `b`, `over` longer at both ends so joints close. */
const bar = (name, a, b, t, mat, over = t / 3) => {
  const [dx, dy, dz] = b.map((v, i) => v - a[i]), flat = Math.hypot(dx, dy), deg = (r) => +(r * 180 / Math.PI).toFixed(3);
  const mid = a.map((v, i) => +((v + b[i]) / 2).toFixed(4));
  return solid(name, `box(${t},${t},${(Math.hypot(flat, dz) + 2 * over).toFixed(4)}) | rot(${deg(Math.atan2(flat, dz))},0,0) | rot(0,0,${flat > 1e-9 ? deg(Math.atan2(dx, -dy)) : 0}) | move(${mid})`, mat);
};
const ends = (fn) => repeat(2, (i) => fn(i ? 1 : -1, i));
const corners = (fn) => repeat(4, (k) => fn(k % 2 ? 1 : -1, k > 1 ? 1 : -1, k));
/** Point on face `f` of the tower: `u` across it (-1..1), at height `z`, `out` off the legs' plane. */
const onFace = (f, u, z, out = 0) => {
  const w = leg(z), [a, n] = [u * w, -(w + out)];
  return [[a, n], [-n, a], [-a, -n], [n, -a]][f].concat(z);
};
const bolt = [[.05, .20], [-.10, -.03], [-.015, -.03], [-.05, -.20], [.10, .05], [.015, .05]];

export const body = () => join(
  // Stepped footings and the legs, petrol to the waist and ivory above it.
  corners((x, y, k) => join(
    box('pad' + k, [.36, .36, .10], [x * .81, y * .81, -1.95], 'graphite', .05),
    box('shoe' + k, [.23, .23, .09], [x * .80, y * .80, -1.86], 'copper', .04),
    repeat(4, (i) => bar('leg' + k + i, [x * LEGS[i][1], y * LEGS[i][1], LEGS[i][0]], [x * LEGS[i + 1][1], y * LEGS[i + 1][1], LEGS[i + 1][0]],
      [.095, .085, .075, .06][i], i < 2 ? 'petrol' : 'ivory')),
  )),
  // Bracing: one X a panel on every face, one bar a little inside the other.
  repeat(4, (f) => repeat(4, (i) => {
    const [z0, z1] = [[-1.76, -1.08], [-1.02, -.18], [-.12, .82], [.88, 1.42]][i], mat = i < 2 ? 'steel' : 'petrol', t = [.045, .04, .035, .03][i];
    return join(
      bar(`braceA${f}${i}`, onFace(f, -1, z0), onFace(f, 1, z1), t, mat),
      bar(`braceB${f}${i}`, onFace(f, 1, z0, -.022), onFace(f, -1, z1, -.022), t, mat),
    );
  })),
  // Belts where the legs bend.
  repeat(4, (f) => repeat(3, (i) => {
    const z = LEGS[i + 1][0];
    return bar(`belt${f}${i}`, onFace(f, -1, z, .004 * (f % 2)), onFace(f, 1, z, .004 * (f % 2)), [.05, .055, .064][i], i === 1 ? 'copper' : 'petrol', .02);
  })),
  // The arms: two low chords and a stay from above meet in the tip; discs of porcelain hang the clamp from it.
  ARMS.map(([z, reach], n) => ends((s, i) => {
    const w = leg(z), up = Math.min(z + .26, 1.66), id = `${n}${i}`, tip = [s * (reach - .02), 0, z];
    return join(
      ends((t, k) => bar(`chord${id}${k}`, [s * w, t * w, z + .002 * k], tip, .05, 'ivory')),
      bar('stay' + id, [s * leg(up) * .9, 0, up], [tip[0], 0, z + .03], .04, 'ivory'),
      bar('lace' + id, [s * (w + reach) / 2, 0, z + .01], [s * (w + (reach - w) * .28), 0, z + .20], .03, 'petrol'),
      box('tip' + id, [.15, .075, .075], [s * (reach - .045), 0, z], 'petrol'),
      cyl('rod' + id, .018, DROP - .04, [s * reach, 0, z - DROP / 2], 'graphite', 6),
      repeat(4, (k) => cyl(`disc${id}${k}`, .068 - k * .004, .026, [s * reach, 0, z - .075 - k * .048], k % 2 ? 'glass' : 'ivory', 10)),
      box('clamp' + id, [.09, .06, .045], [s * reach, 0, z - DROP], 'copper'),
      n === 0 && cyl('light' + id, .032, .05, [s * (reach - .06), 0, z + .06], 'beacon', 8),
    );
  })),
  // The peak: the four legs close under a finial with the top light.
  corners((x, y, k) => bar('peak' + k, [x * LEGS[4][1], y * LEGS[4][1], LEGS[4][0]], [0, 0, 1.84], .045, 'petrol')),
  repeat(4, (f) => bar('headBelt' + f, onFace(f, -1, 1.64, .004 * (f % 2)), onFace(f, 1, 1.64, .004 * (f % 2)), .045, 'copper', .015)),
  cyl('finial', .055, .05, [0, 0, 1.83], 'copper', 8),
  cyl('topLight', .042, .055, [0, 0, 1.875], 'beacon', 8),
  cyl('spike', .013, .06, [0, 0, 1.92], 'copper', 6),
  // A ladder up the front face to the waist, and the warning plate beside it.
  repeat(3, (i) => {
    const [z0, z1] = [LEGS[i][0] - (i ? 0 : .10), LEGS[i + 1][0]], at = (z, x) => [x, -(leg(Math.max(z, LEGS[0][0])) + .045), z];
    return join(
      ends((s, k) => bar(`stile${i}${k}`, at(z0, s * .075), at(z1, s * .075), .022, 'steel')),
      repeat(4, (k) => box(`rung${i}${k}`, [.14, .018, .018], at(+(z0 + (k + .5) * (z1 - z0) / 4).toFixed(3), 0).map((v) => +v.toFixed(4)), 'steel')),
    );
  }),
  solid('plate', 'box(.26,.02,.30) | rot(-20.8,0,0) | move(.28,-.655,-1.40)', 'ivory'),
  solid('flash', `extrude2d([${bolt.map(([x, y]) => `(${+(x * .62).toFixed(4)},${+(y * .62).toFixed(4)})`)}],-.008,.018) | rot(90,0,0) | rot(-20.8,0,0) | move(.28,-.665,-1.40)`, 'copper'),
);
