// Laser Emitter (LASER_EMITTER, 1x1x1, every axis +-.5): a laser head in a bracket: a finned housing, a stepped barrel with two
// glowing rings and the lens. The beam leaves the front, -y, at the cell's middle.
import {box, cyl, solid, repeat, join} from '../components.mjs';
import {ends, corners, still} from '../shapes.mjs';
import {lamp} from '../props.mjs';

export const block = 'LASER_EMITTER';
export const label = 'Laser Emitter';
export const tiers = 1;
export const budgetClass = 'common';

export const body = () => join(
  box('foot', [.92, .92, .080], [0, 0, -.460], 'petrol', .04),
  box('plate', [.84, .84, .024], [0, 0, -.410], 'steel', .03),
  corners((x, y, i) => cyl('bolt' + i, .030, .030, [x * .36, y * .36, -.385], 'zinc', 6)),
  // The bracket.
  box('pedestal', [.34, .42, .12], [0, .10, -.340], 'graphite'),
  ends((s, i) => box('arm' + i, [.050, .26, .42], [s * .265, .10, -.190], 'ivory')),
  ends((s, i) => cyl('pin' + i, .050, .060, [s * .295, .10, -.020], 'steel', 12, 'x')),
  // The housing with its cooling fins, a power plug behind.
  box('housing', [.44, .58, .38], [0, .13, 0], 'ivory', .02),
  repeat(6, (k) => box('fin' + k, [.46, .026, .42], [0, .16 + k * .048, .006], 'steel')),
  box('stripe', [.448, .050, .388], [0, -.090, 0], 'poppy', .02),
  cyl('plug', .055, .070, [0, .455, -.060], 'graphite', 10, 'y'),
  // The barrel.
  cyl('collar', .175, .050, [0, -.180, 0], 'steel', 20, 'y'),
  cyl('barrel', .120, .20, [0, -.280, 0], 'petrol', 18, 'y'),
  solid('mouth', 'pipe(.135,.086,.050,segs=18) | rot(90,0,0) | move(0,-.395,0)', 'steel'),
);

export const parts = {
  /** The rings round the barrel and the lens itself, dark until it shoots. */
  coil: {
    mesh: () => join(
      repeat(2, (k) => solid('glow' + k, `pipe(.140,.110,.026,segs=18) | rot(90,0,0) | move(0,${[-.250, -.320][k]},0)`, 'charge_flow')),
      cyl('lens', .090, .018, [0, -.400, 0], 'charge_flow', 14, 'y'),
    ),
    motion: still([0, 0, 0], true),
  },
  lamp: lamp([.33, -.20, -.386], 'z', .034),
};
