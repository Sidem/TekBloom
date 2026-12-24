// Grow Light (GROW_LIGHT, 1x1x1, every axis +-.5): a greenhouse lamp hung by two rods from a ceiling plate: a finned steel housing
// with a folded reflector, and three tubes under it that glow while it has power.
import {box, cyl, repeat, join} from '../components.mjs';
import {ends, plateX, still} from '../shapes.mjs';
import {lamp} from '../props.mjs';

export const block = 'GROW_LIGHT';
export const label = 'Grow Light';
export const tiers = 1;
export const budgetClass = 'common';

export const body = () => join(
  box('plate', [.62, .12, .030], [0, 0, .485], 'steel', .02),
  ends((s, i) => join(cyl('rod' + i, .012, .28, [s * .24, 0, .335], 'steel', 6), cyl('nut' + i, .030, .030, [s * .24, 0, .200], 'zinc', 6))),
  // The housing with its cooling fins and end caps.
  box('housing', [.80, .22, .090], [0, 0, .145], 'petrol', .02),
  repeat(11, (k) => box('fin' + k, [.020, .20, .036], [-.35 + k * .07, 0, .200], 'zinc')),
  ends((s, i) => box('end' + i, [.030, .25, .13], [s * .400, 0, .130], 'ivory', .01)),
  // The reflector, white inside.
  ends((s, i) => plateX('wing' + i, [[.080, .105], [.090, .125], [.330, .015], [.325, -.035], [.312, -.035], [.312, .005]].map(([y, z]) => [s * y, z]), 0, .84, 'ivory')),
  ends((s, i) => box('lip' + i, [.85, .020, .026], [0, s * .322, -.030], 'steel')),
  ends((s, i) => box('socket' + i, [.030, .24, .060], [s * .385, 0, .030], 'graphite')),
);

export const parts = {
  tubes: {
    mesh: () => join(repeat(3, (k) => cyl('tube' + k, .028, .74, [0, -.085 + k * .085, .030], 'grow', 10, 'x'))),
    motion: still(),
  },
  lamp: lamp([.418, 0, .130], 'x', .024),
};
