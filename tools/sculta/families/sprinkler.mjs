// Sprinkler (SPRINKLER, 1x1x1, every axis +-.5): a riser out of a four-way pipe cross on a plate, with a turning head of two nozzle
// arms. factory/process/sprinkler.rs throws the `drop`s from their mouths at radius .27, z .445.
import {box, cyl, solid, join} from '../components.mjs';
import {ends, corners, around, tube, cone} from '../shapes.mjs';

export const block = 'SPRINKLER';
export const label = 'Sprinkler';
export const tiers = 1;
export const budgetClass = 'common';

export const body = () => join(
  box('foot', [.64, .64, .050], [0, 0, -.475], 'cement', .05),
  corners((x, y, i) => cyl('bolt' + i, .024, .026, [x * .25, y * .25, -.440], 'zinc', 6)),
  cyl('stand', .13, .10, [0, 0, -.405], 'petrol', 14),
  // The four stubs pipes join.
  around(4, (a, k) => join(
    solid('stub' + k, `cyl(.080,.28,segs=12,axis=x) | move(.29,0,-.22) | rot(0,0,${a})`, 'steel'),
    solid('flange' + k, `cyl(.120,.040,segs=12,axis=x) | move(.44,0,-.22) | rot(0,0,${a})`, 'zinc'),
  )),
  cyl('cross', .150, .30, [0, 0, -.22], 'petrol', 14),
  cyl('crossLip', .165, .036, [0, 0, -.06], 'steel', 14),
  cyl('riser', .052, .34, [0, 0, .11], 'zinc', 12),
  cyl('mark', .058, .040, [0, 0, .06], 'poppy', 12),
  cyl('gland', .076, .070, [0, 0, .250], 'steel', 12),
);

export const parts = {
  arms: {
    mesh: () => join(
      cyl('head', .070, .070, [0, 0, 0], 'petrol', 12),
      cone('cap', .060, .034, .040, [0, 0, .054], 'steel', 12),
      ends((s, i) => join(
        tube('arm' + i, [[s * .05, 0, 0], [s * .17, 0, .010], [s * .245, 0, .070], [s * .255, s * -.040, .110]], .022, 'zinc', 8),
        solid('mouth' + i, `cone(.036,.022,.060,segs=8) | rot(${s * -65},0,0) | move(${s * .255},${s * -.080},.128)`, 'steel'),
        // The spring arm that knocks the head on.
        solid('knock' + i, `box(.026,.15,.040) | move(${s * .10},${s * .080},.020)`, 'steel'),
      )),
    ),
    motion: () => ({kind: 'spin', pivot: [0, 0, .315], rate: -4.2}),
  },
};

export const attachments = {
  drop: {budgetClass: 'item', mesh: () => solid('drop', 'sphere(.05,segs=6,rings=4)', 'water')},
};
