// Gas Plant (GAS_PLANT, 3x3x4, x and y +-1.5, z +-2): two pressure spheres on their legs, a wash column with a bubbling glass
// section, the cold box beside it and a braced flare that burns while it works. Ports open in the base below z -1.36.
// The product display stands on the wash column's head.
import {box, cyl, solid, repeat, join} from '../components.mjs';
import {ends, corners, around, ball, cone, rod, tube, still} from '../shapes.mjs';
import {lamp} from '../props.mjs';
import {flame, gallery, ladder, rising, skid} from '../plant.mjs';

export const block = 'GAS_PLANT';
export const label = 'Gas Plant';
export const tiers = 1;
export const budgetClass = 'rare';

const DECK = -1.27, WASH = [-.62, .60], COLD = [.62, .62], MAST = [1.24, 1.24];
const sphere = (n, x, y) => join(
  ball(n, .43, [x, y, DECK + .72], 'ivory', 18, 12),
  cyl(n + 'Belt', .438, .036, [x, y, DECK + .72], 'poppy', 24),
  around(6, (a, k) => { const t = (a * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t); return join(
    cyl(n + 'Leg' + k, .034, .74, [x + .415 * c, y + .415 * s, DECK + .37], 'steel', 8),
    cyl(n + 'Pad' + k, .060, .030, [x + .415 * c, y + .415 * s, DECK + .015], 'graphite', 8)); }, 15),
  around(6, (a, k) => { const at = (d, z) => [x + .415 * Math.cos((d * Math.PI) / 180), y + .415 * Math.sin((d * Math.PI) / 180), z]; return rod(n + 'Brace' + k, at(a, DECK + (k % 2 ? .10 : .52)), at(a + 60, DECK + (k % 2 ? .52 : .10)), .011, 'zinc', 4); }, 15),
  cyl(n + 'Manway', .095, .080, [x, y, DECK + 1.165], 'steel', 12),
);

export const body = () => join(
  skid(3, 3, -2, {deck: 'cement'}),
  tube('gasA', [[-.72, -.68, -.06], [-.72, -.68, .10], [WASH[0], -.10, .10], [WASH[0], .26, .10 - .30]], .036, 'zinc', 8),
  tube('gasB', [[.46, -.74, -.06], [.46, -.74, .12], [COLD[0], .30, .12]], .036, 'zinc', 8),
  // The wash column.
  cyl('washSkirt', .43, .10, [...WASH, DECK + .05], 'graphite', 22),
  cyl('washLow', .39, 1.18, [...WASH, DECK + .69], 'ivory', 22),
  cyl('glass', .34, .60, [...WASH, .28], 'glass', 22),
  repeat(2, (k) => cyl('glassFlange' + k, .440, .050, [...WASH, -.055 + k * .67], 'steel', 22)),
  around(6, (a, k) => solid('tie' + k, `cyl(.016,.64,segs=6) | move(.410,0,0) | rot(0,0,${a}) | move(${WASH},.28)`, 'zinc')),
  cyl('washHigh', .39, .80, [...WASH, 1.02], 'ivory', 22),
  cyl('washMark', .398, .090, [...WASH, 1.32], 'poppy', 22),
  repeat(2, (k) => cyl('washBand' + k, .405, .036, [...WASH, [-.62, .90][k]], 'steel', 22)),
  cone('washHead', .39, .20, .20, [...WASH, 1.52], 'ivory', 22),
  cyl('stand', .23, .14, [...WASH, 1.69], 'steel', 18),
  ladder('ladder', [WASH[0], WASH[1] + .455], DECK, .74, 'x', 'zinc', .22),
  // The cold box: insulated panels in a steel frame.
  box('coldBox', [.66, .66, 2.30], [...COLD, DECK + 1.15], 'petrol'),
  corners((x, y, i) => box('coldPost' + i, [.070, .070, 2.34], [COLD[0] + x * .32, COLD[1] + y * .32, DECK + 1.17], 'ivory')),
  repeat(4, (k) => box('coldRing' + k, [.70, .70, .050], [...COLD, DECK + .30 + k * .62], 'ivory')),
  box('coldRoof', [.76, .76, .050], [...COLD, DECK + 2.365], 'steel', .03),
  cyl('coldVent', .070, .20, [COLD[0] + .16, COLD[1], DECK + 2.48], 'zinc', 10),
  tube('cross', [[WASH[0] + .37, WASH[1], .92], [COLD[0] - .32, COLD[1], .92]], .044, 'zinc', 8),
  tube('crossLow', [[WASH[0] + .37, WASH[1], -.90], [COLD[0] - .32, COLD[1], -.90]], .056, 'zinc', 8),
  // The flare on its three-legged mast.
  cyl('mast', .034, 2.84, [...MAST, DECK + 1.42], 'steel', 8),
  around(3, (a, k) => { const t = (a * Math.PI) / 180; return rod('stay' + k, [MAST[0] + .17 * Math.cos(t), MAST[1] + .17 * Math.sin(t), DECK], [...MAST, .30], .016, 'steel', 5); }, 45),
  cone('tip', .044, .070, .10, [...MAST, 1.60], 'graphite', 10),
);

export const parts = {
  /** The spheres, a mesh of their own. */
  spheres: {mesh: () => join(sphere('ballA', -.72, -.68), sphere('ballB', .46, -.74)), motion: still([0, 0, 0])},
  walk: {mesh: () => gallery('walk', [...WASH, .72], .39, .62, 'graphite', 'zinc', 10, 18), motion: still([0, 0, 0])},
  flare: flame([...MAST, 1.64], .075),
  bubbles: rising([...WASH, .06], 4, .13, (k, z) => ends((s, i) => ball('b' + k + i, .050, [s * .17, (k % 2 ? 1 : -1) * .30, z], 'glass_light', 7, 5)), 1.4),
  lamp: lamp([1.26, -1.30, DECK + .012], 'z', .055),
};
export const anchors = () => [{kind: 'display', at: [...WASH, 1.76], size: 1}];
