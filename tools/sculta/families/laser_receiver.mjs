// Laser Receiver (LASER_RECEIVER, 1x1x1, every axis +-.5): a glass target on a finned heat sink, caged between four posts. Beams come from
// any side and end in the glass at the cell's middle.
import {box, cyl, solid, repeat, join} from '../components.mjs';
import {ball, corners, cone} from '../shapes.mjs';
import {lamp} from '../props.mjs';

export const block = 'LASER_RECEIVER';
export const label = 'Laser Receiver';
export const tiers = 1;
export const budgetClass = 'common';

export const body = () => join(
  box('foot', [.92, .92, .080], [0, 0, -.460], 'petrol', .04),
  box('plate', [.84, .84, .024], [0, 0, -.410], 'steel', .03),
  corners((x, y, i) => cyl('bolt' + i, .030, .030, [x * .36, y * .36, -.385], 'zinc', 6)),
  // The heat sink and the cup the glass sits in.
  cyl('core', .085, .24, [0, 0, -.280], 'graphite', 14),
  repeat(5, (k) => cyl('fin' + k, .165, .016, [0, 0, -.365 + k * .042], 'zinc', 18)),
  cone('cup', .080, .128, .080, [0, 0, -.130], 'steel', 18),
  cyl('cupLine', .134, .020, [0, 0, -.098], 'poppy', 18),
  ball('heart', .125, [0, 0, 0], 'glass', 14, 9),
  // The cage, its posts on the diagonals and out of every beam's way.
  corners((x, y, i) => cyl('post' + i, .017, .69, [x * .175, y * .175, -.050], 'steel', 8)),
  solid('ring', 'pipe(.275,.225,.030,segs=20) | move(0,0,.295)', 'ivory'),
);

export const parts = {
  /** The glass's light and the sparks over it, on while a beam feeds it. */
  light: {
    mesh: () => join(ball('core', .132, [0, 0, 0], 'charge_flow', 12, 8), repeat(3, (k) => ball('mote' + k, .022, [.09 * Math.cos(k * 2.1), .09 * Math.sin(k * 2.1), .17 + k * .03], 'lamp_warm', 6, 4))),
    motion: () => ({kind: 'spin', pivot: [0, 0, 0], rate: 2.4, live: true}),
  },
  lamp: lamp([.33, -.20, -.386], 'z', .032),
};
