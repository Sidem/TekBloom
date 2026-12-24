// Electrolytic Cell (ELECTROLYTIC_CELL, 3x2x2, x +-1.5, y and z +-1): an aluminium pot: a steel shell in its cradle ribs, the glowing
// bath, six anodes hanging from the beam over it and settling as they burn away, the fume hood closed at the back.
// Ports open in the base below z -.36. The display stands on the beam.
import {box, cyl, solid, repeat, join} from '../components.mjs';
import {ends, plateX, still} from '../shapes.mjs';
import {lamp} from '../props.mjs';
import {skid} from '../plant.mjs';

export const block = 'ELECTROLYTIC_CELL';
export const label = 'Electrolytic Cell';
export const tiers = 1;
export const budgetClass = 'common';

const DECK = -.27, Y = .08;

export const body = () => join(
  skid(3, 2, -1),
  // The pot and its cradles.
  box('shell', [2.56, 1.14, .30], [0, Y, DECK + .15], 'petrol'),
  repeat(7, (k) => box('cradle' + k, [.060, 1.26, .31], [-1.14 + k * .38, Y, DECK + .155], 'steel')),
  box('dark', [2.50, 1.10, .020], [0, Y, .035], 'graphite'),
  ends((s, i) => box('rimX' + i, [2.66, .10, .080], [0, Y + s * .57, .065], 'ivory')),
  ends((s, i) => box('rimY' + i, [.10, 1.05, .078], [s * 1.28, Y, .065], 'ivory')),
  // The portal and the beam that carries the anodes.
  ends((s, i) => join(
    ends((t, k) => box('leg' + i + k, [.10, .10, .90], [s * 1.28, Y + t * .44, .54 - .02], 'ivory')),
    box('head' + i, [.12, 1.02, .12], [s * 1.28, Y, .90], 'ivory'),
  )),
  box('beam', [2.60, .24, .14], [0, Y, .74], 'petrol'),
  ends((s, i) => box('beamEdge' + i, [2.60, .30, .026], [0, Y, .74 + s * .078], 'steel')),
  box('beamMark', [.10, .252, .10], [-1.02, Y, .74], 'poppy'),
  cyl('stand', .22, .036, [0, Y, .845], 'steel', 16),
  // The hood's panels, let down at the back.
  repeat(6, (k) => plateX('hood' + k, [[.69, .10], [.72, .12], [.33, .86], [.29, .86]], -.99 + k * .396, .375, 'zinc')),
  cyl('duct', .075, 2.30, [0, .30, .90], 'zinc', 12, 'x'),
  // Bus bars up to the beam.
  ends((s, i) => box('riser' + i, [.090, .036, 1.00], [s * 1.10, -.45, .23], 'copper')),
  ends((s, i) => box('busTop' + i, [.090, .46, .036], [s * 1.10, -.24, .712], 'copper')),
  // The ladle and two cast ingots in front.
  cyl('ladle', .165, .27, [.80, -.76, DECK + .135], 'graphite', 16),
  solid('ladleRim', 'pipe(.185,.142,.030,segs=16) | move(.80,-.76,.000)', 'steel'),
  repeat(2, (k) => solid('ingot' + k, `loft([(0,[(-.16,-.075),(.16,-.075),(.16,.075),(-.16,.075)]),(.08,[(-.13,-.045),(.13,-.045),(.13,.045),(-.13,.045)])]) | move(${-.80 + k * .38},-.78,${DECK})`, 'zinc')),
);

export const parts = {
  bath: {mesh: () => box('pool', [2.44, 1.02, .030], [0, 0, 0], 'molten'), motion: still([0, Y, .055])},
  metal: {mesh: () => cyl('melt', .140, .020, [0, 0, 0], 'molten', 14), motion: still([.80, -.76, .000])},
  /** The anodes on their rods sink a little while they work. */
  anodes: {
    mesh: () => repeat(6, (k) => join(
      box('carbon' + k, [.28, .62, .19], [-.95 + k * .38, 0, -.255], 'graphite', .03),
      box('yoke' + k, [.060, .40, .050], [-.95 + k * .38, 0, -.135], 'steel'),
      box('rod' + k, [.050, .050, .42], [-.95 + k * .38, 0, .09], 'zinc'),
      box('clamp' + k, [.11, .11, .070], [-.95 + k * .38, 0, .19], 'steel'),
    )),
    motion: () => ({kind: 'slide', pivot: [0, Y, .40], axis: [0, 0, 1], rate: 1.1, amp: .030}),
  },
  lamp: lamp([1.26, -.80, DECK + .012], 'z', .050),
};
export const anchors = () => [{kind: 'display', at: [0, Y, .865], size: 1}];
