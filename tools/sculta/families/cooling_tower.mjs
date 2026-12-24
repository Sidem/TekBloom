// Cooling Tower (COOLING_TOWER, 3x3x5, x and y +-1.5, z +-2.5): a small hyperbolic tower: a smooth concrete shell on raking columns
// over its basin, rain falling in the air gap, a walkway and ladder outside, a slow fan in the mouth and a marking ring.
// Its water inlet opens in the kerb on the left.
import {box, cyl, pipe, solid, repeat, join} from '../components.mjs';
import {around, rod, still} from '../shapes.mjs';
import {lamp} from '../props.mjs';
import {ladder, rising} from '../plant.mjs';

export const block = 'COOLING_TOWER';
export const label = 'Cooling Tower';
export const tiers = 1;
export const budgetClass = 'rare';

const FLOOR = -2.5, SEG = 32, COLUMNS = 10;
/** The shell's line: [height, radius], drawn in to a throat and out again to the mouth. */
const SHELL = [[-1.62, 1.34], [-1.10, 1.19], [-.40, 1.035], [.40, .940], [1.00, .925], [1.70, .975], [2.40, 1.075]];
const outline = (d) => SHELL.map(([z, r], k) => `(${z + (d && k === 0 ? -.01 : d && k === 6 ? .01 : 0)},[${repeat(SEG, (n) => {
  const a = (n * 2 * Math.PI) / SEG;
  return `(${((r - d) * Math.cos(a)).toFixed(4)},${((r - d) * Math.sin(a)).toFixed(4)})`;
})}])`);
const at = (r, deg, z) => [r * Math.cos(deg * Math.PI / 180), r * Math.sin(deg * Math.PI / 180), z];

export const body = () => join(
  box('kerb', [2.92, 2.92, .50], [0, 0, FLOOR + .25], 'cement', .06),
  box('kerbLip', [2.96, 2.96, .060], [0, 0, FLOOR + .53], 'stone', .08),
  cyl('pool', 1.37, .020, [0, 0, FLOOR + .568], 'water', 28),
  // Raking columns in pairs, from the basin's rim up under the shell.
  around(COLUMNS, (a, k) => [-1, 1].map((s, i) => rod('leg' + k + i, at(1.38, a, FLOOR + .54), at(1.31, a + s * 17, -1.58), .042, 'cement', 6))),
  solid('shell', `loft([${outline(0)}]) | cut(loft([${outline(.060)}]))`, 'cement'),
  pipe('foot', 1.375, 1.26, .10, [0, 0, -1.60], 'stone', SEG),
  pipe('rim', 1.115, 1.00, .070, [0, 0, 2.42], 'stone', SEG),
  // The aviation marking under the rim.
  belt2('mark', 1.053, 2.18, .16, 'poppy'),
  // The fan's beam and gearbox.
  box('beam', [2.06, .10, .10], [0, 0, 2.12], 'steel'),
  cyl('gearbox', .15, .16, [0, 0, 2.19], 'petrol', 14),
);
/** A band on the shell's outside, `h` high about `z`. */
function belt2(name, r, z, h, mat) { return solid(name, `pipe(${r},${(r - .045).toFixed(3)},${h},segs=${SEG}) | move(0,0,${z})`, mat); }

export const parts = {
  fan: {
    mesh: () => join(
      around(6, (a, k) => solid('blade' + k, `box(.72,.20,.022) | bevel(vertical,.05) | rot(14,0,0) | move(.50,0,0) | rot(0,0,${a})`, 'zinc')),
      cyl('hub', .16, .090, [0, 0, 0], 'steel', 14)),
    motion: () => ({kind: 'spin', pivot: [0, 0, 2.33], rate: 3.0}),
  },
  /** Walkway, rail and ladder outside the shell. */
  walk: {mesh: () => join(
    solid('floor', 'pipe(1.23,1.00,.040,segs=24) | move(0,0,1.62)', 'graphite'),
    solid('rail', 'pipe(1.225,1.205,.024,segs=24) | move(0,0,1.84)', 'zinc'),
    around(12, (a, k) => solid('post' + k, `box(.020,.020,.22) | move(1.215,0,1.73) | rot(0,0,${a})`, 'zinc')),
    ladder('climb', [0, -1.18], FLOOR + .56, 1.62, 'x', 'zinc', .24),
    [-.9, .1, 1.0].map((z, k) => box('tie' + k, [.17, .26, .026], [0, -1.08, z], 'steel')),
  ), motion: still([0, 0, 0])},
  /** Rain in the air gap. */
  rain: rising([0, 0, -1.90], 3, .22, (k, z) => around(9, (a, n) => { const t = a * Math.PI / 180; return solid('drop' + k + n, `box(.016,.016,.12) | move(${(1.05 * Math.cos(t)).toFixed(3)},${(1.05 * Math.sin(t)).toFixed(3)},${(z + (n % 3) * .06).toFixed(3)})`, 'water'); }, k * 13), -2.6),
  lamp: lamp([1.30, -1.30, FLOOR + .572], 'z', .060),
};
export const anchors = () => [{kind: 'smoke', at: [0, 0, 2.46], size: 1.5}];
