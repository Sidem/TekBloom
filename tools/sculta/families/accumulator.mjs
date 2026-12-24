// Accumulator (ACCUMULATOR, 2x2x2, game x/y/z in +-1): four tall cells in a caged ring round a control post, bound with
// copper bus bars. factory/process/solar_view.rs stands `charge` in the cells from z CELL_FLOOR, as high as the stored
// share of CELL_HIGH, and runs `pulse` up them while charging and down while giving. The status lamp crowns the post at
// (0, 0, .90). Radii in a cell: core .27, charge .285, pulse .30-.32, cage from .325 out.
import {box, cyl, pipe, solid, repeat, join} from '../components.mjs';

export const block = 'ACCUMULATOR';
export const label = 'Accumulator';
export const tiers = 1;
export const budgetClass = 'common';

const AT = .475;
/** Matched by `CELL_FLOOR` in solar_view.rs; the charge mesh is as high as the cell. */
const FLOOR = -.70, HIGH = 1.16;
const cells = (fn) => repeat(4, (k) => fn(k % 2 ? AT : -AT, k > 1 ? AT : -AT, k));
const TOP = FLOOR + HIGH;
/** A lightning bolt in the x-z plane facing -y. */
const bolt = (name, scale, [x, y, z], mat) =>
  solid(name, `extrude2d([${[[.05, .20], [-.10, -.03], [-.015, -.03], [-.05, -.20], [.10, .05], [.015, .05]].map(([a, b]) => `(${+(a * scale).toFixed(4)},${+(b * scale).toFixed(4)})`)}],-.012,.012) | rot(90,0,0) | move(${x},${y},${z})`, mat);

export const body = () => join(
  // The skid on its feet.
  box('skid', [1.90, 1.90, .13], [0, 0, -.875], 'petrol', .10),
  box('skidTrim', [1.93, 1.93, .03], [0, 0, -.845], 'copper', .11),
  cells((x, y, k) => box('shoe' + k, [.34, .34, .06], [x * 1.45, y * 1.45, -.965], 'graphite')),
  cells((x, y, k) => join(
    cyl('seat' + k, .385, .10, [x, y, FLOOR - .05], 'ivory', 12),
    cyl('core' + k, .27, HIGH, [x, y, FLOOR + HIGH / 2], 'glass', 12),
    // The cage, its bars off the axes so the cell shows from the front.
    repeat(4, (i) => solid('bar' + k + i, `box(.045,.05,${HIGH}) | move(0,.352,0) | rot(0,0,${i * 90 + 45}) | move(${x},${y},${FLOOR + HIGH / 2})`, 'steel')),
    pipe('hoop' + k, .397, .326, .055, [x, y, FLOOR + HIGH / 2], 'petrol', 12),
    // The head: a shoulder, a ribbed porcelain neck and the terminal.
    cyl('cap' + k, .392, .10, [x, y, TOP + .05], 'ivory', 12),
    cyl('capBand' + k, .402, .03, [x, y, TOP + .03], 'copper', 12),
    solid('shoulder' + k, `cone(.32,.15,.11,segs=12) | move(${x},${y},${TOP + .155})`, 'petrol'),
    repeat(2, (i) => cyl('shed' + k + i, .135 - i * .02, .035, [x, y, TOP + .24 + i * .06], 'ivory', 8)),
    cyl('neck' + k, .075, .16, [x, y, TOP + .28], 'glass', 6),
    cyl('stud' + k, .06, .07, [x, y, TOP + .385], 'copper', 6),
  )),
  // The bus: a bar over each side pair, crossed at the post.
  repeat(2, (i) => box('bus' + i, [1.10, .085, .035], [0, i ? AT : -AT, TOP + .372], 'copper')),
  box('busCross', [.085, .95, .030], [0, 0, TOP + .372], 'copper'),
  // The control post in the middle and its crown.
  box('post', [.24, .24, 1.50], [0, 0, -.06], 'petrol', .04),
  box('postCollar', [.29, .29, .06], [0, 0, .62], 'ivory', .05),
  cyl('crown', .10, .05, [0, 0, .865], 'ivory', 10),
  // Front and back plates between the cells: a bolt over a row of vents.
  repeat(2, (i) => {
    const s = i ? 1 : -1, turned = (e) => i ? e.replace(' | mat', ' | rot(0,0,180) | mat') : e;
    return join(
      box('plate' + i, [.40, .07, .66], [0, s * .80, -.42], 'petrol', .02),
      box('face' + i, [.33, .05, .46], [0, s * .82, -.33], 'ivory', .02),
      turned(bolt('bolt' + i, .92, [0, -.850, -.33], 'copper')),
      repeat(2, (k) => box('vent' + i + k, [.28, .05, .025], [0, s * .815, -.62 - k * .055], 'graphite')),
      box('stay' + i, [.10, .60, .08], [0, s * .47, -.66], 'steel'),
    );
  }),
);

export const attachments = {
  /** The stored charge: a column in every cell from z 0 up, as high as a full cell. */
  charge: {budgetClass: 'common', mesh: () => join(cells((x, y, k) => cyl('column' + k, .285, HIGH, [x, y, HIGH / 2], 'charge', 12)))},
  /** A bright ring round every cell, at z 0. */
  pulse: {budgetClass: 'common', mesh: () => join(cells((x, y, k) => pipe('ring' + k, .320, .288, .06, [x, y, 0], 'charge_flow', 12)))},
};
