// Gas Well (GAS_WELL, 2x2x3, x and y +-1, z +-1.5): a wellhead tree: casing head, two master valves, the cross with its wings and a
// swab valve, bolted flange on flange, with a gauge in front and a flow meter on top whose wheel turns while gas runs.
// Ports open in the base below z -.86.
import {box, cyl, solid, repeat, join} from '../components.mjs';
import {ends, corners, around, tube, still} from '../shapes.mjs';
import {handwheel, lamp} from '../props.mjs';
import {flame, skid, bolts} from '../plant.mjs';

export const block = 'GAS_WELL';
export const label = 'Gas Well';
export const tiers = 1;
export const budgetClass = 'rare';

const DECK = -.77, Y = .10;
const flange = (n, z, r = .205) => join(cyl(n, r, .060, [0, Y, z], 'steel', 18), bolts(n + 'Bolt', 6, r - .038, [0, Y, z + .040], .020));

export const body = () => join(
  skid(2, 2, -1.5),
  // The casing head.
  cyl('cellar', .46, .050, [0, Y, DECK + .025], 'cement', 24),
  cyl('casing', .24, .17, [0, Y, DECK + .13], 'petrol', 18),
  flange('flangeA', DECK + .24, .30),
  cyl('spool', .15, .16, [0, Y, -.44], 'petrol', 16),
  repeat(4, (k) => flange('flange' + k, -.37 + k * .36)),
  // Three valve blocks.
  repeat(3, (k) => box('block' + k, [.27, .27, .30], [0, Y, -.19 + k * .36], k === 1 ? 'ivory' : 'petrol', .05)),
  // The master and swab valves' stems, in front.
  [0, 2].map((k) => join(
    cyl('bonnet' + k, .075, .14, [0, Y - .20, -.19 + k * .36], 'steel', 12, 'y'),
    cyl('stem' + k, .024, .16, [0, Y - .33, -.19 + k * .36], 'zinc', 8, 'y'),
  )),
  // The wings on the cross.
  ends((s, i) => join(
    cyl('wing' + i, .070, .46, [s * .35, Y, .17], 'zinc', 12, 'x'),
    cyl('wingFlange' + i, .115, .045, [s * .22, Y, .17], 'steel', 14, 'x'),
    box('wingValve' + i, [.17, .19, .19], [s * .40, Y, .17], 'ivory', .03),
    cyl('wingEnd' + i, .115, .050, [s * .575, Y, .17], 'steel', 14, 'x'),
    cyl('wingStem' + i, .022, .16, [s * .40, Y, .33], 'zinc', 8),
  )),
  // The dial on the cross.
  cyl('dialRim', .100, .050, [0, Y - .155, .17], 'steel', 18, 'y'),
  cyl('dialFace', .080, .060, [0, Y - .158, .17], 'ivory', 18, 'y'),
  // The meter on top.
  cyl('cap', .10, .16, [0, Y, .85], 'steel', 14),
  solid('meter', `pipe(.215,.170,.13,segs=20) | rot(90,0,0) | move(0,${Y},1.10)`, 'petrol'),
  cyl('meterBack', .175, .020, [0, Y + .050, 1.10], 'graphite', 20, 'y'),
  // The flow line down into the base, and the pilot beside it.
  tube('flow', [[.60, Y, .17], [.80, Y, .17], [.80, Y, -.20], [.80, .50, -.42], [.80, .50, DECK]], .052, 'zinc', 8),
  cyl('flowMark', .058, .080, [.80, .50, -.56], 'poppy', 10),
  cyl('pilotFoot', .070, .050, [.40, .74, DECK + .025], 'graphite', 10),
  cyl('pilotPole', .024, .58, [.40, .74, DECK + .32], 'steel', 8),
  cyl('pilotCup', .055, .060, [.40, .74, -.165], 'graphite', 10),
  // A low guard rail round the front.
  corners((x, y, i) => cyl('railPost' + i, .024, .38, [x * .84, y * .78 - .06, DECK + .19], 'zinc', 8)),
  ends((s, i) => cyl('rail' + i, .018, 1.56, [s * .84, -.06, DECK + .375], 'zinc', 6, 'y')),
  cyl('railFront', .018, 1.68, [0, -.84, DECK + .375], 'zinc', 6, 'x'),
);

export const parts = {
  /** The handwheels, a mesh of their own. */
  wheels: {mesh: () => join(
    [0, 2].map((k) => handwheel('wheel' + k, [0, Y - .40, -.19 + k * .36], .125, 'poppy', 'y', 18)),
    ends((s, i) => handwheel('wingWheel' + i, [s * .40, Y, .41], .11, 'poppy', 'z', 16)),
  ), motion: still([0, 0, 0])},
  needle: {
    mesh: () => join(box('hand', [.014, .012, .078], [0, 0, .027], 'poppy'), cyl('pin', .016, .020, [0, 0, 0], 'graphite', 8, 'y')),
    motion: () => ({kind: 'rock', pivot: [0, Y - .197, .17], axis: [0, 1, 0], rate: 9, amp: .13, base: .75, rest: -1.2}),
  },
  /** The flow meter's wheel. */
  star: {
    mesh: () => join(
      around(6, (a, k) => solid('vane' + k, `box(.034,.036,.120) | rot(0,0,35) | move(0,0,.092) | rot(0,${a},0)`, k ? 'zinc' : 'poppy')),
      cyl('hub', .042, .060, [0, 0, 0], 'steel', 10, 'y')),
    motion: () => ({kind: 'turn', pivot: [0, Y - .010, 1.10], axis: [0, 1, 0], rate: 4}),
  },
  pilot: flame([.40, .74, -.13], .042),
  lamp: lamp([-.60, -.68, DECK + .012], 'z', .050),
};
