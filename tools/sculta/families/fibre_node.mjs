// Fibre Node (FIBRE_NODE, 1x1x1, every axis +-.5): a junction post for light cables: a bolted foot, a weatherproof box with a lit
// window on every side and the clamp on top. factory/fibre.rs hangs the cables from its head at z .42.
import {box, cyl, repeat, join} from '../components.mjs';
import {corners, cone} from '../shapes.mjs';

export const block = 'FIBRE_NODE';
export const label = 'Fibre Node';
export const tiers = 1;
export const budgetClass = 'common';

export const body = () => join(
  box('foot', [.52, .52, .070], [0, 0, -.465], 'cement', .03),
  box('plate', [.34, .34, .024], [0, 0, -.420], 'steel', .02),
  corners((x, y, i) => cyl('bolt' + i, .022, .030, [x * .130, y * .130, -.395], 'zinc', 6)),
  cyl('post', .050, .34, [0, 0, -.250], 'zinc', 12),
  // The box: a petrol case, lit panes, a lid that sheds rain.
  box('case', [.27, .27, .30], [0, 0, .060], 'petrol', .02),
  box('paneX', [.278, .150, .160], [0, 0, .070], 'charge_flow'),
  box('paneY', [.150, .278, .160], [0, 0, .070], 'charge_flow'),
  repeat(2, (k) => box('bar' + k, k ? [.284, .022, .170] : [.022, .284, .170], [0, 0, .070], 'petrol')),
  box('band', [.276, .276, .026], [0, 0, -.055], 'poppy', .02),
  box('lid', [.33, .33, .034], [0, 0, .227], 'ivory', .03),
  // The insulator and the clamp the cables hang from.
  repeat(2, (k) => cone('shed' + k, .075, .045, .040, [0, 0, .268 + k * .046], 'ivory', 14)),
  cyl('clamp', .088, .070, [0, 0, .410], 'steel', 14),
  cyl('cap', .050, .036, [0, 0, .462], 'graphite', 12),
);
