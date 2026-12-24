// Fish House (FISH_HOUSE, 2x2x2, every axis +-1): a harbour shed clad in sea-green sheet under a seamed roof, its front a sorting
// table under a canopy, with an ice hopper on the right wall and the smoker's flue behind. Ports open in the base's walls up
// to z -.36. The product display stands on the sorting table.
import {box, cyl, solid, repeat, join} from '../components.mjs';
import {ends, plateX, gable, shell, cone, still} from '../shapes.mjs';
import {lamp} from '../props.mjs';
import {skid} from '../plant.mjs';

export const block = 'FISH_HOUSE';
export const label = 'Fish House';
export const tiers = 1;
export const budgetClass = 'common';

export const body = () => join(
  skid(2, 2, -1, {deck: 'cement'}),
  // The shed, its sheets standing in ribs, and the roof.
  plateX('shed', [[-.26, -.27], [.86, -.27], [.86, .36], [.30, .68], [-.26, .36]], -.08, 1.50, 'tile'),
  repeat(7, (k) => box('sheet' + k, [.030, 1.150, .60], [-.74 + k * .22, .30, .05], 'tile')),
  repeat(4, (k) => ends((s, i) => box('rib' + k + i, [.020, .040, .60], [-.08 + s * .756, -.10 + k * .28, .05], 'petrol'))),
  gable('roof', .66, .372, .050, 1.68, [-.08, .30, .70], 'zinc'),
  repeat(6, (k) => gable('seam' + k, .66, .372, .072, .022, [-.78 + k * .28, .30, .70], 'steel')),
  cyl('ridge', .036, 1.70, [-.08, .30, .760], 'steel', 8, 'x'),
  // The front: a window band, a door and the canopy over the table.
  box('band', [.86, .030, .24], [-.32, -.270, .16], 'glass'),
  box('bandSill', [.92, .060, .030], [-.32, -.280, .025], 'ivory'),
  repeat(3, (k) => box('mullion' + k, [.026, .044, .24], [-.60 + k * .28, -.275, .16], 'ivory')),
  box('door', [.34, .040, .56], [.42, -.270, .02], 'ivory'),
  box('doorPane', [.20, .050, .18], [.42, -.272, .15], 'glass'),
  plateX('canopy', [[-.88, .330], [-.24, .435], [-.24, .470], [-.88, .365]], -.08, 1.42, 'ivory'),
  box('canopyEdge', [1.44, .030, .060], [-.08, -.885, .345], 'poppy'),
  ends((s, i) => box('canopyPost' + i, [.036, .036, .61], [-.08 + s * .66, -.84, .035], 'steel')),
  // The sorting table with its trays.
  box('table', [.96, .40, .040], [-.22, -.62, -.020], 'zinc'),
  ends((s, i) => box('tableLeg' + i, [.040, .36, .23], [-.22 + s * .42, -.62, -.155], 'steel')),
  box('tray', [.34, .30, .060], [-.50, -.62, .030], 'petrol'),
  box('ice', [.29, .25, .020], [-.50, -.62, .056], 'glass_light'),
  // The ice hopper on the right, on its own legs.
  shell('hopper', [[.06, .14, .22, .02], [.30, .24, .50, .02], [.56, .24, .50, .02]], 'zinc', [.82, .34, 0]),
  box('hopperLid', [.26, .54, .030], [.82, .34, .572], 'petrol'),
  ends((s, i) => box('hopperLeg' + i, [.036, .036, .60], [.90, .34 + s * .22, .02], 'steel')),
  // The smoker's flue.
  cyl('flue', .080, .86, [-.62, .74, .72], 'zinc', 12),
  cyl('flueRing', .092, .040, [-.62, .74, .92], 'steel', 12),
  cone('flueCap', .130, .030, .070, [-.62, .74, 1.20], 'steel', 12),
);

export const parts = {lamp: lamp([.82, -.82, -.258], 'z', .042)};

export const anchors = () => [
  {kind: 'smoke', at: [-.62, .74, 1.24], size: .30},
  {kind: 'display', at: [.06, -.62, .002], size: 1},
];
