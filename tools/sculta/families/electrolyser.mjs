// Electrolyser (ELECTROLYSER, 2x2x2, every axis +-1): a filter-press stack of cells clamped between two end plates, a taller gas
// separator for the hydrogen and a shorter one for the oxygen behind it, bubbles rising in both, and the rectifier between.
// Ports open in the base below z -.36. The display stands on the hydrogen separator.
import {box, cyl, repeat, join} from '../components.mjs';
import {ends, corners, ball, tube, cone, still} from '../shapes.mjs';
import {lamp} from '../props.mjs';
import {skid, rising} from '../plant.mjs';

export const block = 'ELECTROLYSER';
export const label = 'Electrolyser';
export const tiers = 1;
export const budgetClass = 'rare';

const DECK = -.27, STACK = [0, -.38, .10], Y = .48;
/** The separators: [x, where the glass ends]. */
const TANKS = [[-.56, .66], [.56, .36]];

export const body = () => join(
  skid(2, 2, -1, {deck: 'cement'}),
  // The stack: cells between end plates, drawn together by tie rods.
  ends((s, i) => join(
    box('endPlate' + i, [.080, .68, .68], [s * .70, STACK[1], STACK[2]], 'petrol', .02),
    box('foot' + i, [.16, .62, .060], [s * .70, STACK[1], DECK + .03], 'graphite'),
    corners((x, y, k) => cyl('nut' + i + k, .045, .050, [s * .755, STACK[1] + x * .27, STACK[2] + y * .27], 'steel', 6, 'x')),
  )),
  repeat(12, (k) => box('cell' + k, [.074, .50, .50], [-.605 + k * .110, STACK[1], STACK[2]], k % 2 ? 'ivory' : 'zinc')),
  corners((x, y, k) => cyl('tie' + k, .022, 1.40, [0, STACK[1] + x * .27, STACK[2] + y * .27], 'steel', 8, 'x')),
  // The separators.
  TANKS.map(([x, top], i) => join(
    cyl('tankFoot' + i, .235, .060, [x, Y, DECK + .03], 'graphite', 18),
    cyl('tankLow' + i, .205, .22, [x, Y, DECK + .15], 'ivory', 18),
    cyl('glass' + i, .185, top + .02, [x, Y, (top - .02) / 2], 'glass', 18),
    ends((s, k) => cyl('flange' + i + k, .225, .040, [x, Y, k ? top : -.015], 'steel', 18)),
    cyl('tankTop' + i, .205, .080, [x, Y, top + .055], 'ivory', 18),
    cyl('mark' + i, .210, .030, [x, Y, top + .060], i ? 'steel' : 'poppy', 18),
    cone('head' + i, .205, .110, .070, [x, Y, top + .130], 'ivory', 18),
    tube('riser' + i, [[x, STACK[1], STACK[2] + .25], [x, STACK[1], STACK[2] + .36], [x, .06, STACK[2] + .36], [x, Y - .17, STACK[2] + .22]], .036, 'zinc', 8),
    tube('off' + i, [[x, Y + .16, top + .055], [x, .86, top + .055], [x, .86, DECK]], .034, 'zinc', 8),
  )),
  cyl('stand', .16, .040, [-.56, Y, .845], 'steel', 14),
  // The rectifier and its bus bars down to the end plates.
  box('rectifier', [.42, .34, .70], [0, .62, DECK + .35], 'ivory', .02),
  box('rectDoor', [.36, .012, .60], [0, .446, DECK + .34], 'zinc'),
  box('screen', [.20, .014, .10], [0, .438, DECK + .54], 'charge'),
  repeat(3, (k) => box('louvre' + k, [.26, .014, .020], [0, .438, DECK + .16 + k * .060], 'graphite')),
  box('rectTop', [.46, .38, .036], [0, .62, DECK + .715], 'petrol', .02),
  ends((s, i) => join(
    box('busA' + i, [.76, .035, .070], [s * .355, .05, DECK + .055], 'copper'),
    box('busB' + i, [.036, .40, .072], [s * .12, .245, DECK + .057], 'copper'),
  )),
);

const bubbles = (x, n, gap, r) => rising([x, Y - .165, .06], n, gap, (k, z) => ends((s, i) => ball('b' + k + i, r, [s * .070, (i ? .004 : 0), z + i * gap * .4], 'charge_flow', 6, 4)), 1.3);
export const parts = {
  /** The current through the cells: a thin lit seam between each two. */
  electrodes: {
    mesh: () => repeat(11, (k) => box('seam' + k, [.022, .512, .512], [-.55 + k * .110, 0, 0], 'charge_flow')),
    motion: still(STACK),
  },
  bubbles_h: bubbles(-.56, 5, .10, .026),
  bubbles_o: bubbles(.56, 3, .075, .030),
  lamp: lamp([.80, -.84, DECK + .012], 'z', .042),
};
export const anchors = () => [{kind: 'display', at: [-.56, Y, .865], size: 1}];
