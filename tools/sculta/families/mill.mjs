// Mill (MILL, 2x2x2, every axis +-1): a roller mill: grain falls from the hopper on top into the stand, whose rolls show behind
// glass and are driven by a big pulley on the front; a cyclone behind it takes the flour dust. Ports open in the base's
// walls up to z -.36. The product display stands on the hopper's lid.
import {box, cyl, solid, repeat, join} from '../components.mjs';
import {ends, around, shell, tube, cone} from '../shapes.mjs';
import {lamp} from '../props.mjs';
import {skid, motor} from '../plant.mjs';

export const block = 'MILL';
export const label = 'Mill';
export const tiers = 1;
export const budgetClass = 'common';

/** The big pulley's middle, and the motor's. */
const HUB = [-.34, -.62, .16], DRIVE = [.44, -.62, -.10];

export const body = () => join(
  skid(2, 2, -1, {deck: 'cement'}),
  // The stand: two housings with the rolls behind glass between them.
  box('plinth', [1.30, .86, .08], [0, -.06, -.23], 'graphite'),
  ends((s, i) => box('house' + i, [.44, .80, .72], [s * .40, -.06, .17], 'ivory', .04)),
  box('core', [.40, .72, .70], [0, -.06, .16], 'graphite'),
  box('pane', [.34, .030, .34], [0, -.432, .28], 'glass'),
  repeat(2, (k) => cyl('roll' + k, .075, .32, [0, -.445, .20 + k * .16], 'zinc', 12, 'x')),
  box('chute', [.30, .10, .16], [0, -.45, -.06], 'steel'),
  box('top', [1.28, .86, .06], [0, -.06, .56], 'petrol', .04),
  // The hopper and its lid.
  shell('hopper', [[.58, .34, .34, .03], [.90, .92, .74, .06], [1.00, .92, .74, .06]], 'zinc', [0, -.06, 0]),
  box('hopperRim', [.98, .80, .050], [0, -.06, .995], 'steel', .05),
  box('mark', [.940, .760, .060], [0, -.06, .925], 'poppy', .06),
  // The cyclone.
  cyl('cycloneTop', .20, .36, [.62, .62, .78], 'zinc', 14),
  cone('cyclone', .060, .20, .56, [.62, .62, .32], 'zinc', 14),
  cyl('cycloneOut', .075, .14, [.62, .62, 1.02], 'steel', 10),
  ends((s, i) => box('leg' + i, [.040, .040, .92], [.62 + s * .19, .70, .19], 'steel')),
  cyl('bin', .13, .22, [.62, .62, -.16], 'petrol', 12),
  tube('duct', [[-.40, .24, .40], [-.40, .62, .40], [-.40, .62, .84], [.44, .72, .84]], .065, 'zinc', 8),
  // The drive.
  motor('motor', [DRIVE[0], DRIVE[1] + .20, DRIVE[2]], .115, .30, 'y'),
  cyl('small', .070, .080, DRIVE, 'graphite', 12, 'y'),
  tube('belt', [[HUB[0] + .10, HUB[1], HUB[2] + .245], [DRIVE[0] + .02, DRIVE[1], DRIVE[2] + .074]], .020, 'rubber', 5),
  tube('beltLow', [[HUB[0] - .02, HUB[1], HUB[2] - .262], [DRIVE[0] - .02, DRIVE[1], DRIVE[2] - .072]], .020, 'rubber', 5),
  cyl('shaft', .040, .34, [HUB[0], HUB[1] + .12, HUB[2]], 'steel', 8, 'y'),
);

export const parts = {
  pulley: {
    mesh: () => join(
      solid('rim', 'pipe(.265,.215,.080,segs=20) | rot(90,0,0)', 'petrol'),
      around(5, (a, k) => solid('spoke' + k, `box(.045,.036,.19) | move(0,0,.135) | rot(0,${a},0)`, 'petrol')),
      cyl('hub', .060, .11, [0, 0, 0], 'steel', 12, 'y'),
    ),
    motion: () => ({kind: 'turn', pivot: HUB, axis: [0, 1, 0], rate: 3.2}),
  },
  lamp: lamp([.80, -.80, -.258], 'z'),
};

export const anchors = () => [{kind: 'display', at: [0, -.06, 1.02], size: 1}];
