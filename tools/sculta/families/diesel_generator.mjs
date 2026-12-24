// Diesel Generator (DIESEL_GENERATOR, 2x2x2, every axis +-1): a generator set as they are built: radiator and fan on the left, a
// four-cylinder engine, the alternator on the right, a silencer over the back, control cabinet and day tank in front.
// Ports open in the base below z -.36.
import {box, cyl, pipe, solid, repeat, join} from '../components.mjs';
import {ends, around, tube, cone} from '../shapes.mjs';
import {lamp} from '../props.mjs';
import {skid, drum} from '../plant.mjs';

export const block = 'DIESEL_GENERATOR';
export const label = 'Diesel Generator';
export const tiers = 1;
export const budgetClass = 'common';

const DECK = -.27, Y = .06, FAN = [-.885, Y, .22], STACK = [-.56, .72];

export const body = () => join(
  skid(2, 2, -1, {deck: 'steel'}),
  ends((s, i) => box('rail' + i, [1.76, .09, .10], [.02, Y + s * .24, DECK + .05], 'graphite')),
  // The engine: crankcase, block, four heads with their covers.
  box('sump', [.78, .40, .16], [-.16, Y, DECK + .17], 'graphite'),
  box('engine', [.84, .54, .34], [-.16, Y, DECK + .41], 'petrol', .03),
  box('seam', [.86, .56, .030], [-.16, Y, DECK + .30], 'steel', .03),
  repeat(4, (k) => join(
    box('head' + k, [.175, .46, .10], [-.475 + k * .21, Y, DECK + .63], 'steel'),
    box('cover' + k, [.150, .38, .075], [-.475 + k * .21, Y, DECK + .715], 'ivory', .03),
    cyl('port' + k, .036, .16, [-.475 + k * .21, Y + .27, DECK + .62], 'steel', 8, 'y'),
  )),
  cyl('filter', .060, .20, [.10, Y - .33, DECK + .36], 'ivory', 12),
  cyl('filterB', .060, .20, [-.06, Y - .33, DECK + .36], 'ivory', 12),
  // Exhaust: manifold, silencer, stack.
  cyl('manifold', .058, .82, [-.16, Y + .35, DECK + .62], 'steel', 10, 'x'),
  tube('riser', [[.18, Y + .35, DECK + .62], [.34, Y + .46, DECK + .84], [.34, STACK[1], DECK + .98]], .050, 'steel', 8),
  drum('silencer', [-.10, STACK[1], .71], .145, .72, 'zinc', {hoop: 'steel', seg: 14}),
  ends((s, i) => box('bracket' + i, [.050, .060, .86], [-.10 + s * .26, STACK[1] + .02, DECK + .43], 'steel')),
  cyl('stack', .058, .52, [...STACK, .94], 'zinc', 10),
  tube('elbow', [[-.44, STACK[1], .71], [-.56, STACK[1], .74]], .058, 'zinc', 10),
  // The radiator: core, tanks and the fan's shroud.
  box('core', [.12, .94, .74], [-.80, Y, .20], 'graphite'),
  ends((s, i) => box('tank' + i, [.16, 1.00, .11], [-.80, Y, .20 + s * .42], 'ivory', .03)),
  ends((s, i) => box('side' + i, [.15, .050, .76], [-.80, Y + s * .485, .20], 'ivory')),
  solid('shroud', `pipe(.355,.315,.060,segs=16) | rot(0,90,0) | move(${FAN[0] + .005},${FAN[1]},${FAN[2] - .02})`, 'steel'),
  tube('hose', [[-.70, Y, .60], [-.58, Y, .60], [-.52, Y, .36]], .040, 'rubber', 8),
  // The alternator.
  cyl('housing', .315, .080, [.31, Y, .12], 'steel', 18, 'x'),
  cyl('alternator', .280, .42, [.56, Y, .12], 'ivory', 18, 'x'),
  repeat(2, (k) => cyl('slot' + k, .286, .026, [.49 + k * .12, Y, .12], 'graphite', 18, 'x')),
  cyl('bell', .235, .080, [.80, Y, .12], 'steel', 16, 'x'),
  box('terminal', [.28, .24, .15], [.56, Y, .44], 'petrol', .03),
  // The control cabinet and the day tank.
  box('cabinet', [.40, .22, .70], [.66, -.70, DECK + .35], 'ivory', .02),
  box('door', [.34, .012, .60], [.66, -.812, DECK + .34], 'zinc'),
  box('screen', [.22, .014, .12], [.66, -.820, DECK + .54], 'charge'),
  cyl('stop', .026, .030, [.78, -.822, DECK + .36], 'poppy', 10, 'y'),
  ends((s, i) => box('tankFoot' + i, [.060, .26, .12], [-.40 + s * .24, -.70, DECK + .06], 'graphite')),
  drum('fuel', [-.40, -.70, DECK + .24], .165, .60, 'ivory', {hoop: 'poppy', seg: 14}),
  cyl('cap', .036, .060, [-.40, -.70, DECK + .42], 'graphite', 8),
);

export const parts = {
  fan: {
    mesh: () => join(
      around(6, (a, k) => solid('blade' + k, `box(.016,.115,.225) | rot(0,0,28) | move(0,0,.180) | rot(${a},0,0)`, 'zinc')),
      cyl('hub', .070, .050, [0, 0, 0], 'steel', 12, 'x')),
    motion: () => ({kind: 'turn', pivot: [FAN[0] - .005, FAN[1], FAN[2] - .02], axis: [1, 0, 0], rate: 13}),
  },
  /** The rain cap flutters on the exhaust. */
  cap: {
    mesh: () => join(cyl('lid', .072, .016, [.066, 0, .012], 'steel', 10), box('weight', [.050, .030, .026], [-.030, 0, .004], 'graphite')),
    motion: () => ({kind: 'rock', pivot: [STACK[0] - .066, STACK[1], 1.205], axis: [0, -1, 0], rate: 14, amp: .10, base: .55, rest: 0}),
  },
  lamp: lamp([.86, -.86, DECK + .012], 'z', .042),
};
export const anchors = () => [{kind: 'smoke', at: [...STACK, 1.24], size: .55}];
