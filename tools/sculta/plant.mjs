// Pieces the chemical and power plants share: the house their ports open in, columns, galleries, ladders, lying drums,
// flames and rows of like things in motion. Sculta coordinates (Z up, the front is -y); each takes a name prefix.
import {box, cyl, solid, repeat, join} from './components.mjs';
import {still, cone, around, corners, ends, rod, r4} from './shapes.mjs';

/**
 * The lowest storey of a machine `w` by `d` whose floor is at `z`: the ports open in its walls (up to z + .64), its deck
 * is level at z + .73.
 */
export const portHouse = (w, d, z, wall, {foot = 'graphite', deck = 'steel', band = 'petrol'} = {}) => join(
  box('houseFoot', [w - .08, d - .08, .10], [0, 0, r4(z + .05)], foot, .04),
  box('houseWall', [w - .14, d - .14, .58], [0, 0, r4(z + .38)], wall, .05),
  box('houseBand', [w - .115, d - .115, .05], [0, 0, r4(z + .655)], band, .055),
  box('houseDeck', [w - .06, d - .06, .05], [0, 0, r4(z + .705)], deck, .05),
);
/**
 * The skid a plant machine stands on, `w` by `d` with its floor at `z`: panelled walls between square posts, a flat frame on
 * top. Ports open in its walls (up to z + .64); its deck is level at z + .73.
 */
export const skid = (w, d, z, {wall = 'petrol', frame = 'ivory', deck = 'steel', line = 'steel', foot = 'graphite'} = {}) => join(
  box('baseFoot', [w - .08, d - .08, .10], [0, 0, r4(z + .05)], foot, .03),
  box('baseWall', [w - .16, d - .16, .56], [0, 0, r4(z + .36)], wall),
  corners((x, y, i) => box('basePost' + i, [.13, .13, .56], [r4(x * (w / 2 - .105)), r4(y * (d / 2 - .105)), r4(z + .37)], frame, .02)),
  box('baseLine', [w - .10, d - .10, .026], [0, 0, r4(z + .627)], line),
  box('baseFrame', [w - .04, d - .04, .065], [0, 0, r4(z + .672)], frame, .04),
  box('baseDeck', [w - .16, d - .16, .040], [0, 0, r4(z + .710)], deck),
);
/** An upright column from `z0` to `z1` with a domed head (`r` * .45 higher) and `bands` hoops. */
export const column = (n, [x, y], z0, z1, r, mat, {bands = 3, hoop = 'copper', head = mat, seg = 16} = {}) => join(
  cyl(n + 'Shell', r, r4(z1 - z0), [x, y, r4((z0 + z1) / 2)], mat, seg),
  cyl(n + 'Skirt', r4(r + .035), .10, [x, y, r4(z0 + .05)], 'graphite', seg),
  repeat(bands, (k) => cyl(n + 'Band' + k, r4(r + .022), .045, [x, y, r4(z0 + (z1 - z0) * (k + 1) / (bands + .6))], hoop, seg)),
  cone(n + 'Head', r, r * .52, r * .45, [x, y, z1 + r * .225], head, seg),
);
/** A round walkway about a column of radius `r`, `R` wide, with posts and a rail. */
export const gallery = (n, [x, y, z], r, R, mat = 'graphite', rail = 'gold', posts = 8, seg = 16) => join(
  solid(n + 'Floor', `pipe(${R},${r4(r - .01)},.035,segs=${seg}) | move(${x},${y},${z})`, mat),
  solid(n + 'Rail', `pipe(${r4(R - .005)},${r4(R - .030)},.024,segs=${seg}) | move(${x},${y},${r4(z + .20)})`, rail),
  around(posts, (a, k) => solid(n + 'Post' + k, `box(.018,.018,.20) | move(${r4(R - .018)},0,.10) | rot(0,0,${a}) | move(${x},${y},${z})`, rail)),
);
/** A ladder from `z0` to `z1` at `x, y`, its rungs along `axis`. */
export const ladder = (n, [x, y], z0, z1, axis = 'x', mat = 'steel', step = .17) => {
  const off = (s) => (axis === 'x' ? [x + s, y] : [x, y + s]);
  return join(
    ends((s, i) => box(n + 'Stile' + i, [.026, .026, r4(z1 - z0)], [...off(s * .085), r4((z0 + z1) / 2)], mat)),
    repeat(Math.floor((z1 - z0) / step), (k) => cyl(n + 'Rung' + k, .010, .17, [x, y, r4(z0 + .08 + k * step)], mat, 5, axis)),
  );
};
/** A drum lying along `axis`, `long` between its domed ends, with two hoops. */
export const drum = (n, [x, y, z], r, long, mat, {axis = 'x', hoop = 'copper', end = mat, seg = 16} = {}) => {
  const at = (d) => (axis === 'x' ? [r4(x + d), y, z] : [x, r4(y + d), z]);
  const cap = (s) => (axis === 'x' ? `rot(0,${s * 90},0)` : `rot(${s * -90},0,0)`);
  return join(
    cyl(n + 'Shell', r, long, [x, y, z], mat, seg, axis),
    ends((s, i) => join(
      solid(n + 'End' + i, `cone(${r},${r4(r * .55)},${r4(r * .35)},segs=${seg}) | ${cap(s)} | move(${at(s * (long / 2 + r * .175))})`, end),
      cyl(n + 'Hoop' + i, r4(r + .022), .050, at(s * long * .34), hoop, seg, axis),
    )),
  );
};
/** Flames that burn at `at` while the machine works, `r` wide. */
export const flame = (at, r = .09) => ({
  mesh: () => join(
    cone('outer', r, r * .12, r * 3.4, [0, 0, r * 1.7], 'flame', 8),
    cone('tongueA', r * .55, r * .06, r * 2.2, [r * .55, r * .2, r * 1.1], 'flame', 6),
    cone('tongueB', r * .50, r * .06, r * 1.8, [-r * .55, -r * .25, r * .9], 'flame', 6),
  ),
  motion: still(at, true),
});
/** `count` like things `gap` apart along z that rise (or sink) without end: bubbles, buckets, beads. */
export const rising = (at, count, gap, thing, rate = 1, live = true) => ({
  mesh: () => repeat(count, (k) => thing(k, r4(k * gap))),
  motion: () => ({kind: 'run', pivot: at, axis: [0, 0, rate < 0 ? -1 : 1], rate: Math.abs(rate), amp: gap, live}),
});
/** An electric motor along `axis`, `long` between its end bells: a finned body and a terminal box on top. */
export const motor = (n, [x, y, z], r, long, axis = 'x', mat = 'petrol', seg = 12) => {
  const at = (d) => (axis === 'x' ? [r4(x + d), y, z] : axis === 'y' ? [x, r4(y + d), z] : [x, y, r4(z + d)]);
  return join(
    cyl(n + 'Body', r, long, [x, y, z], mat, seg, axis),
    repeat(3, (k) => cyl(n + 'Fin' + k, r4(r * 1.10), r4(long * .07), at((k - 1) * long * .24), 'steel', seg, axis)),
    axis === 'z' ? null : box(n + 'Terminal', [r * .9, r * .9, r * .6], [x, y, r4(z + r * 1.15)], mat),
  );
};
/** `count` bolts of radius `r` round `at` at radius `R`. */
export const bolts = (n, count, R, [x, y, z], r = .025, mat = 'zinc', from = 0) =>
  around(count, (a, k) => solid(n + k, `cyl(${r},${r4(r * 1.2)},segs=6) | move(${r4(R)},0,0) | rot(0,0,${a}) | move(${x},${y},${z})`, mat), from);
/** A valve on a pipe along `axis` at `at`: a body, a stem and a wheel on top. */
export const valve = (n, [x, y, z], r = .07, axis = 'x', body = 'steel') => join(
  cyl(n + 'Body', r, r4(r * 2.2), [x, y, z], body, 10, axis),
  cyl(n + 'Stem', r4(r * .25), r4(r * 1.8), [x, y, r4(z + r * 1.5)], 'copper', 6),
  solid(n + 'Wheel', `pipe(${r4(r * 1.15)},${r4(r * .80)},.022,segs=10) | move(${x},${y},${r4(z + r * 2.3)})`, 'poppy'),
  box(n + 'Spoke', [r4(r * 2), r4(r * .28), .016], [x, y, r4(z + r * 2.3)], 'poppy'),
);
/** Straight stays from `[x, y, z]` out to a ring of `n` feet at radius `R` on height `z0`. */
export const stays = (n, [x, y, z], R, z0, count = 3, mat = 'graphite', r = .010) =>
  around(count, (a, k) => { const t = (a * Math.PI) / 180; return rod(n + k, [x, y, z], [r4(x + R * Math.cos(t)), r4(y + R * Math.sin(t)), z0], r, mat, 4); }, 30);
