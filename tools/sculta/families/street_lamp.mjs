// Street Lamp (STREET and its three post cells, 1x1x4, z in +-2, the arm leaning towards +y): a tapered steel pole on a flanged foot,
// a bent arm and a plain shade. crates/engine/src/street/model.rs draws it and hangs the glowing glass (a tinted beacon) under
// the shade at (0, .3, 1.45).
import {box, cyl, join, solid} from '../components.mjs';
import {corners, tube, cone} from '../shapes.mjs';

export const block = 'STREET';
export const label = 'Street Lamp';
export const tiers = 1;
export const budgetClass = 'common';

const U = -.10;
export const body = () => join(
  box('footing', [.44, .44, .10], [0, U, -1.95], 'cement', .04),
  cyl('flange', .155, .034, [0, U, -1.884], 'steel', 14),
  corners((x, y, i) => cyl('bolt' + i, .016, .030, [x * .085, U + y * .085, -1.856], 'zinc', 6)),
  // The lower post with its service door, then the taper.
  cyl('base', .078, .56, [0, U, -1.60], 'petrol', 14),
  box('door', [.070, .020, .22], [0, U - .074, -1.60], 'steel', .01),
  cyl('collar', .084, .030, [0, U, -1.31], 'steel', 14),
  cone('pole', .058, .034, 2.56, [0, U, -.04], 'petrol', 12),
  cyl('mark', .058, .050, [0, U, -.90], 'poppy', 12),
  tube('arm', [[0, U, 1.22], [0, U + .015, 1.54], [0, U + .075, 1.73], [0, U + .18, 1.82], [0, U + .40, 1.82]], .030, 'petrol', 8),
  // The shade over the glass, and its fitting.
  cyl('fitting', .044, .20, [0, .30, 1.74], 'steel', 10),
  cone('shade', .185, .070, .100, [0, .30, 1.605], 'ivory', 18),
  solid('rim', 'cyl(.190,.022,segs=18) | move(0,.30,1.560)', 'steel'),
);
