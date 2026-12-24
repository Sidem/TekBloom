// Grain Silo (GRAIN_SILO, 2x2x4, x and y +-1, z +-2): a corrugated steel bin between upright stiffeners under a cone roof, with a
// ladder up its side. A strip of glass runs up the front, in which the grain rises. Ports open in the base up to z -1.36.
import {box, cyl, solid, repeat, join} from '../components.mjs';
import {ends, around, plateY, cone, tube} from '../shapes.mjs';
import {skid, ladder} from '../plant.mjs';

export const block = 'GRAIN_SILO';
export const label = 'Grain Silo';
export const tiers = 1;
export const budgetClass = 'common';

const LOW = -.95, HIGH = .86, R = .80;

export const body = () => join(
  skid(2, 2, -2, {deck: 'cement'}),
  cyl('foot', .88, .08, [0, 0, -1.23], 'cement', 24),
  cyl('bin', R, 2.34, [0, 0, -.06], 'zinc', 24),
  // The corrugation, and one marked ring.
  repeat(9, (k) => cyl('wave' + k, R + .018, .10, [0, 0, -1.08 + k * .245], k === 8 ? 'poppy' : 'zinc', 24)),
  around(8, (a, k) => solid('stiff' + k, `box(.036,.060,2.32) | move(${R + .020},0,-.06) | rot(0,0,${a})`, 'steel'), 22.5),
  // The roof with its seams, the cap and the filling pipe.
  cyl('eave', .87, .050, [0, 0, 1.12], 'steel', 24),
  cone('roof', .86, .20, .42, [0, 0, 1.350], 'zinc', 24),
  cyl('neck', .20, .12, [0, 0, 1.600], 'steel', 14),
  cone('cap', .27, .06, .11, [0, 0, 1.705], 'petrol', 14),
  tube('fill', [[.86, .86, -1.27], [.86, .86, 1.62], [.10, .10, 1.62]], .050, 'steel', 8),
  ladder('ladder', [-.60, -.66], -1.27, 1.12, 'x', 'steel', .24),
  // The sight glass with its marks.
  box('glassBack', [.22, .080, 1.98], [0, -.850, -.05], 'petrol', .02),
  box('slot', [.10, .054, 1.86], [0, -.876, -.05], 'glass'),
  repeat(7, (k) => box('mark' + k, [k % 3 ? .036 : .060, .050, .016], [.080 - (k % 3 ? 0 : .012), -.880, -.92 + k * .29], 'ivory')),
  ends((s, i) => box('rail' + i, [.022, .100, 2.00], [s * .121, -.850, -.05], 'steel')),
);

export const parts = {
  /** The grain seen in the glass, and an arrow that floats with it. */
  float: {
    mesh: () => join(
      box('surface', [.094, .040, .070], [0, 0, 0], 'grain'),
      plateY('arrow', [[-.115, -.045], [-.050, 0], [-.115, .045]], -.012, .040, 'poppy'),
    ),
    motion: () => ({kind: 'level', pivot: [0, -.890, LOW + .02], axis: [0, 0, 1], rate: 0, amp: HIGH - LOW}),
  },
};
