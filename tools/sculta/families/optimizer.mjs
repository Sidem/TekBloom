// Optimizer (OPTIMIZER, 2x2x2, every axis +-1): it sets the pace for the machines around it: a precision gyroscope, three nested rings
// each on its own axis round a flywheel, in a fork on a cast base with its control panel.
import {box, cyl, solid, repeat, join} from '../components.mjs';
import {ends, corners, around, plateY} from '../shapes.mjs';
import {lamp} from '../props.mjs';

export const block = 'OPTIMIZER';
export const label = 'Optimizer';
export const tiers = 1;
export const budgetClass = 'rare';

const MID = [0, 0, .30];

export const body = () => join(
  box('foot', [1.92, 1.92, .10], [0, 0, -.95], 'graphite', .04),
  box('base', [1.80, 1.80, .20], [0, 0, -.80], 'petrol', .03),
  box('top', [1.84, 1.84, .050], [0, 0, -.680], 'ivory', .04),
  corners((x, y, i) => cyl('bolt' + i, .040, .034, [x * .80, y * .80, -.640], 'zinc', 6)),
  // The fork: a turned pedestal, a yoke and its two bearings, clear of the outer ring.
  cyl('pedestal', .40, .10, [0, 0, -.610], 'steel', 24),
  cyl('column', .26, .10, [0, 0, -.530], 'ivory', 20),
  plateY('yoke', [[-.96, .40], [-.96, -.18], [-.62, -.58], [.62, -.58], [.96, -.18], [.96, .40], [.84, .40], [.84, -.14], [.58, -.475], [-.58, -.475], [-.84, -.14], [-.84, .40]], 0, .24, 'ivory'),
  ends((s, i) => join(
    cyl('bearing' + i, .13, .15, [s * .900, 0, MID[2]], 'steel', 18, 'x'),
    cyl('bearingCap' + i, .085, .19, [s * .900, 0, MID[2]], 'poppy', 14, 'x'),
  )),
  // The panel in front.
  box('panel', [.70, .16, .16], [0, -.80, -.590], 'ivory', .02),
  box('screen', [.34, .014, .090], [-.12, -.885, -.585], 'charge'),
  repeat(3, (k) => cyl('knob' + k, .026, .040, [.14 + k * .080, -.890, -.585], 'graphite', 10, 'y')),
);

const ring = (R, w, mat, line) => (turn) => join(
  solid('ring', `pipe(${R},${R - w},.085,segs=32) | ${turn}`, mat),
  solid('line', `pipe(${R + .008},${R - w - .008},.026,segs=32) | ${turn}`, line),
);
export const parts = {
  outer: {
    mesh: () => join(ring(.74, .060, 'zinc', 'steel')('rot(90,0,0)'), ends((s, i) => cyl('pin' + i, .045, .10, [0, 0, s * .690], 'steel', 10))),
    motion: () => ({kind: 'spin', pivot: MID, rate: 1.1}),
  },
  middle: {
    mesh: () => join(ring(.60, .055, 'petrol', 'charge')('rot(0,90,0)'), ends((s, i) => cyl('pin' + i, .040, .10, [0, s * .550, 0], 'steel', 10, 'y'))),
    motion: () => ({kind: 'turn', pivot: MID, axis: [0, 1, 0], rate: -1.7}),
  },
  inner: {
    mesh: () => join(ring(.47, .050, 'ivory', 'steel')('rot(0,0,0)'), ends((s, i) => cyl('pin' + i, .036, .10, [s * .420, 0, 0], 'steel', 10, 'x'))),
    motion: () => ({kind: 'turn', pivot: MID, axis: [1, 0, 0], rate: 2.4}),
  },
  /** The flywheel, two marks on its rim to show its speed. */
  heart: {
    mesh: () => join(
      cyl('wheel', .30, .11, [0, 0, 0], 'gold', 26),
      ends((s, i) => cyl('web' + i, .215, .010, [0, 0, s * .056], 'steel', 22)),
      cyl('hub', .070, .24, [0, 0, 0], 'steel', 12),
      cyl('pin', .020, .80, [0, 0, 0], 'zinc', 8),
      around(2, (a, k) => solid('mark' + k, `box(.050,.070,.112) | move(.280,0,0) | rot(0,0,${a})`, 'graphite')),
    ),
    motion: () => ({kind: 'spin', pivot: MID, rate: 3.2}),
  },
  lamp: lamp([.54, -.80, -.643], 'z', .046),
};
