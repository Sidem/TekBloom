// Refinery (REFINERY, 3x3x4, x and y +-1.5, z +-2): a compact crude unit on a skid: the distillation column with its walkways
// and ladder, a slim stripper beside it, a fired heater with its stack, the reflux drum on saddles, a pump and a flare.
// Ports open in the base below z -1.36. The product display stands on the main column's head.
import {box, cyl, solid, repeat, join} from '../components.mjs';
import {ends, tube, cone, still} from '../shapes.mjs';
import {lamp, flanged} from '../props.mjs';
import {skid, column, gallery, ladder, drum, flame, valve} from '../plant.mjs';

export const block = 'REFINERY';
export const label = 'Refinery';
export const tiers = 1;
export const budgetClass = 'rare';

const DECK = -1.27, MAIN = [-.52, .52], SLIM = [.66, .74], HEAT = [.66, -.70], PUMP = [-.30, -1.16, -1.06];

export const body = () => join(
  skid(3, 3, -2, {deck: 'cement'}),
  column('main', MAIN, DECK, 1.50, .46, 'ivory', {bands: 4, hoop: 'steel', seg: 20}),
  cyl('mark', .468, .11, [...MAIN, 1.36], 'poppy', 20),
  cyl('stand', .26, .050, [...MAIN, 1.745], 'steel', 16),
  ladder('ladder', [MAIN[0], MAIN[1] - .52], DECK, 1.02, 'x', 'zinc', .22),
  column('slim', SLIM, DECK, .74, .26, 'zinc', {bands: 3, hoop: 'steel', seg: 16}),
  // The overhead line, down into the reflux drum, and the draw between the columns.
  tube('over', [[MAIN[0], MAIN[1], 1.64], [MAIN[0], MAIN[1] + .60, 1.64], [MAIN[0], MAIN[1] + .60, -1.10]], .055, 'zinc', 8),
  flanged('drawHigh', [[-.10, .56, .10], [.44, .70, .10]], .045, 'steel'),
  flanged('drawLow', [[-.10, .56, -.72], [.44, .70, -.72]], .060, 'steel'),
  // The fired heater: a steel box between buckstays, its burner behind a grate, and the stack.
  box('heater', [1.02, .82, .66], [...HEAT, DECK + .42], 'petrol', .03),
  repeat(4, (k) => box('buck' + k, [.045, .87, .68], [HEAT[0] - .45 + k * .30, HEAT[1], DECK + .42], 'steel')),
  box('heaterFoot', [1.08, .88, .10], [...HEAT, DECK + .05], 'graphite'),
  solid('hood', `loft([(${DECK + .74},[(-.51,-.41),(.51,-.41),(.51,.41),(-.51,.41)]),(${DECK + .96},[(-.18,-.18),(.18,-.18),(.18,.18),(-.18,.18)])]) | move(${HEAT},0)`, 'steel'),
  box('grate', [.46, .050, .34], [HEAT[0] - .15, HEAT[1] - .425, DECK + .40], 'graphite'),
  cyl('stack', .125, 1.02, [...HEAT, DECK + 1.44], 'zinc', 14),
  cyl('stackMark', .131, .10, [...HEAT, DECK + 1.82], 'poppy', 14),
  cyl('stackLip', .145, .040, [...HEAT, DECK + 1.95], 'steel', 14),
  // The reflux drum.
  ends((s, i) => box('saddle' + i, [.10, .40, .28], [-.86 + s * .26, -.52, DECK + .14], 'steel')),
  drum('reflux', [-.86, -.52, DECK + .46], .25, .72, 'ivory', {hoop: 'steel', seg: 16}),
  valve('refluxValve', [-.86, -.52, DECK + .82], .055, 'x', 'steel'),
  // The feed pump: motor, coupling guard and volute on a bed.
  box('pumpBed', [.74, .24, .060], [PUMP[0], PUMP[1], DECK + .03], 'graphite'),
  cyl('motor', .105, .30, [PUMP[0] - .18, PUMP[1], PUMP[2]], 'petrol', 12, 'x'),
  repeat(4, (k) => cyl('fin' + k, .120, .014, [PUMP[0] - .27 + k * .06, PUMP[1], PUMP[2]], 'steel', 12, 'x')),
  cyl('volute', .125, .11, [PUMP[0] + .27, PUMP[1], PUMP[2]], 'ivory', 14, 'x'),
  tube('discharge', [[PUMP[0] + .27, PUMP[1], PUMP[2]], [PUMP[0] + .27, PUMP[1], -.66], [PUMP[0] + .27, -.60, -.66], [HEAT[0] - .40, -.60, -.66]], .040, 'zinc', 8),
  // The flare.
  cyl('flareMast', .036, 2.90, [1.28, 1.26, DECK + 1.45], 'steel', 8),
  cone('flareTip', .044, .070, .12, [1.28, 1.26, 1.66], 'graphite', 10),
  cyl('flareFoot', .085, .20, [1.28, 1.26, DECK + .10], 'graphite', 10),
);

export const parts = {
  /** The walkways, a mesh of their own. */
  walks: {mesh: () => join(
    gallery('high', [...MAIN, 1.02], .46, .70, 'graphite', 'zinc', 8, 16),
    gallery('low', [...MAIN, -.16], .46, .70, 'graphite', 'zinc', 8, 16),
    gallery('slimWalk', [...SLIM, .44], .26, .44, 'graphite', 'zinc', 6, 12),
  ), motion: still([0, 0, 0])},
  flare: flame([1.28, 1.26, 1.71], .075),
  fire: {
    mesh: () => repeat(5, (k) => box('bar' + k, [.045, .062, .25], [-.16 + k * .08, 0, 0], 'molten')),
    motion: still([HEAT[0] - .15, HEAT[1] - .430, DECK + .40]),
  },
  /** The pump's coupling. */
  shaft: {
    mesh: () => join(cyl('coupling', .050, .10, [0, 0, 0], 'steel', 8, 'x'), box('bolt', [.060, .13, .030], [0, 0, 0], 'poppy')),
    motion: () => ({kind: 'turn', pivot: [PUMP[0] + .10, PUMP[1], PUMP[2]], axis: [1, 0, 0], rate: 11}),
  },
  lamp: lamp([1.30, -1.34, DECK + .012], 'z', .055),
};
export const anchors = () => [
  {kind: 'smoke', at: [...HEAT, .74], size: .7},
  {kind: 'display', at: [...MAIN, 1.77], size: 1},
];
