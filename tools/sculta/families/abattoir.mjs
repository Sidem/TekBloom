// Abattoir (ABATTOIR, 2x2x2, every axis +-1): a cold store of insulated panels with a rolling door, a rail of hooks over it, a
// condenser with its fan on the roof and a flue. One orange line marks it. Ports open in the base's walls up to z -.36.
// The product display stands on the roof.
import {box, cyl, pipe, solid, repeat, join} from '../components.mjs';
import {ends, corners, around, tube} from '../shapes.mjs';
import {lamp} from '../props.mjs';
import {skid} from '../plant.mjs';

export const block = 'ABATTOIR';
export const label = 'Abattoir';
export const tiers = 1;
export const budgetClass = 'common';

const FRONT = -.74, TOP = .56, UNIT = [.46, .44];

export const body = () => join(
  skid(2, 2, -1, {deck: 'cement'}),
  box('store', [1.62, 1.46, .80], [0, .02, .13], 'ivory'),
  corners((x, y, i) => box('trim' + i, [.070, .070, .81], [x * .79, .02 + y * .71, .13], 'steel')),
  repeat(3, (k) => ends((s, i) => box('seam' + k + i, [.022, .020, .78], [s * .816, -.34 + k * .36, .13], 'steel').replace('box(0.022,0.02', 'box(0.02,0.022'))),
  box('line', [1.635, 1.475, .045], [0, .02, .40], 'poppy'),
  box('kick', [1.635, 1.475, .10], [0, .02, -.21], 'graphite'),
  box('roof', [1.74, 1.60, .060], [0, .02, TOP - .01], 'zinc', .03),
  // The rolling door, its box and guides, and the bumpers beside it.
  box('door', [.66, .040, .56], [-.18, FRONT + .006, .01], 'zinc'),
  repeat(6, (k) => box('slat' + k, [.66, .052, .016], [-.18, FRONT + .006, -.20 + k * .085], 'steel')),
  box('doorBox', [.78, .14, .12], [-.18, FRONT - .030, .335], 'petrol', .02),
  ends((s, i) => box('guide' + i, [.050, .070, .56], [-.18 + s * .355, FRONT - .004, .01], 'steel')),
  ends((s, i) => box('bumper' + i, [.070, .090, .20], [-.18 + s * .46, FRONT - .035, -.16], 'rubber')),
  box('window', [.26, .030, .22], [.52, FRONT + .010, .14], 'glass'),
  box('windowSill', [.32, .060, .030], [.52, FRONT, .010], 'steel'),
  // The condenser on the roof.
  box('unit', [.74, .66, .28], [...UNIT, TOP + .17], 'zinc', .03),
  repeat(3, (k) => box('fins' + k, [.752, .56, .026], [...UNIT, TOP + .10 + k * .065], 'graphite')),
  pipe('ring', .285, .245, .070, [...UNIT, TOP + .335], 'steel', 18),
  cyl('dark', .250, .016, [...UNIT, TOP + .312], 'graphite', 16),
  tube('cold', [[.10, .30, TOP + .14], [-.10, .30, TOP + .14], [-.10, .30, TOP]], .026, 'steel', 6),
  // The flue.
  cyl('flue', .085, .56, [-.62, .56, TOP + .28], 'zinc', 12),
  cyl('flueFoot', .125, .060, [-.62, .56, TOP + .04], 'steel', 12),
  solid('flueCap', `cone(.135,.030,.070,segs=12) | move(-.62,.56,${TOP + .64})`, 'steel'),
  ends((s, i) => box('flueStay' + i, [.016, .016, .11], [-.62 + s * .07, .56, TOP + .575], 'steel')),
  box('pad', [.52, .44, .024], [-.28, -.36, TOP + .030], 'steel'),
);

export const parts = {
  fan: {
    mesh: () => join(
      around(5, (a, k) => solid('blade' + k, `box(.17,.10,.012) | rot(20,0,0) | move(.142,0,0) | rot(0,0,${a})`, 'zinc')),
      cyl('hub', .055, .036, [0, 0, 0], 'petrol', 10),
    ),
    motion: () => ({kind: 'spin', pivot: [...UNIT, TOP + .350], rate: 8}),
  },
  lamp: lamp([.82, -.82, -.258], 'z'),
};

export const anchors = () => [
  {kind: 'smoke', at: [-.62, .56, TOP + .70], size: .36},
  {kind: 'display', at: [-.28, -.36, TOP + .042], size: 1},
];
