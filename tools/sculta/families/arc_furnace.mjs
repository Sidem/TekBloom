// Electric Arc Furnace (ARC_FURNACE, 2x2x2, every axis +-1): a round steel shell with water-cooled panels under a brick roof; a mast
// behind it carries three black electrodes over the open throat, which factory/process/furnace_view.rs moves and sparks.
// Ports open in the base below z -.36. The display stands on the mast's head.
import {box, cyl, solid, repeat, join} from '../components.mjs';
import {ends, around, cone, tube, still} from '../shapes.mjs';
import {lamp} from '../props.mjs';
import {skid} from '../plant.mjs';

export const block = 'ARC_FURNACE';
export const label = 'Arc Furnace';
export const tiers = 1;
export const budgetClass = 'common';

const DECK = -.27, Y = -.05;

export const body = () => join(
  skid(2, 2, -1, {deck: 'graphite'}),
  // The hearth, the panels over it, the rim and the roof with its throat.
  cone('hearth', .50, .66, .20, [0, Y, DECK + .10], 'graphite', 24),
  cyl('shell', .66, .24, [0, Y, .05], 'petrol', 24),
  cyl('panels', .63, .17, [0, Y, .245], 'zinc', 24),
  around(12, (a, k) => solid('cooler' + k, `box(.036,.050,.165) | move(.640,0,.245) | rot(0,0,${a}) | move(0,${Y},0)`, 'steel'), 15),
  cyl('shellLine', .675, .040, [0, Y, .150], 'poppy', 24),
  cyl('rim', .69, .050, [0, Y, .335], 'steel', 24),
  cone('roof', .64, .37, .19, [0, Y, .450], 'brick_dark', 24),
  cyl('throatRing', .385, .055, [0, Y, .545], 'steel', 20),
  cyl('throat', .30, .062, [0, Y, .5425], 'graphite', 18),
  // The spout and the ladle under it.
  solid('spout', 'box(.22,.34,.13) | cut(box(.14,.38,.10) | move(0,0,.04)) | rot(14,0,0) | move(0,-.760,.08)', 'graphite'),
  cyl('ladle', .125, .20, [0, -.845, DECK + .10], 'graphite', 14),
  solid('ladleRim', 'pipe(.140,.108,.026,segs=16) | move(0,-.845,-.068)', 'steel'),
  box('door', [.090, .28, .24], [.650, Y, .06], 'steel'),
  // The mast: two square columns, their braces, the head that feeds the arms.
  ends((s, i) => box('mast' + i, [.11, .13, 1.52], [s * .20, .84, DECK + .76], 'ivory')),
  repeat(4, (k) => box('rung' + k, [.30, .060, .060], [0, .84, -.06 + k * .34], 'steel')),
  box('head', [.68, .34, .090], [0, .76, 1.27], 'petrol'),
  box('headLine', [.70, .36, .024], [0, .76, 1.255], 'steel'),
  cyl('stand', .17, .030, [0, .76, 1.330], 'steel', 16),
  // The transformer with its radiators and bushings.
  box('trafo', [.34, .30, .42], [-.70, .72, DECK + .25], 'zinc'),
  box('trafoFoot', [.38, .34, .050], [-.70, .72, DECK + .025], 'graphite'),
  repeat(5, (k) => box('fin' + k, [.024, .40, .32], [-.82 + k * .060, .72, DECK + .24], 'steel')),
  repeat(3, (k) => join(
    cyl('bushing' + k, .030, .14, [-.80 + k * .10, .72, DECK + .53], 'ivory', 8),
    cyl('terminal' + k, .014, .060, [-.80 + k * .10, .72, DECK + .63], 'copper', 6),
  )),
  // The cooling water's tank and lines.
  cyl('tank', .135, .40, [.72, .72, DECK + .20], 'ivory', 14),
  cyl('tankTop', .145, .030, [.72, .72, DECK + .41], 'steel', 14),
  tube('water', [[.72, .60, DECK + .30], [.72, .36, DECK + .30], [.54, .28, .10]], .030, 'zinc', 6),
);

export const parts = {
  slag: {mesh: () => box('hot', [.030, .20, .14], [0, 0, 0], 'molten'), motion: still([.688, Y, .06])},
  pour: {mesh: () => join(box('run', [.12, .24, .030], [0, 0, 0], 'molten'), cyl('pool', .104, .018, [0, -.045, -.140], 'molten', 14)), motion: still([0, -.80, .085])},
  lamp: lamp([.78, -.80, DECK + .012], 'z', .050),
};
export const attachments = {
  /** One electrode, its clamp at 0. */
  electrode: {budgetClass: 'common', mesh: () => join(
    cyl('stick', .070, .90, [0, 0, -.30], 'graphite', 14),
    repeat(2, (k) => cyl('joint' + k, .0715, .012, [0, 0, -.24 - k * .26], 'steel', 14)),
    cyl('clamp', .105, .110, [0, 0, 0], 'steel', 14),
    box('jaw', [.12, .10, .080], [0, .105, 0], 'petrol'),
  )},
  /** Its bus arm, a block long towards the mast, with the cables under it. */
  arm: {budgetClass: 'common', mesh: () => join(solid('bar', 'box(.090,1,.060) | move(0,.5,.012)', 'copper'), ends((s, i) => cyl('cable' + i, .022, .96, [s * .030, .5, -.040], 'graphite', 8, 'y')))},
};
export const anchors = () => [{kind: 'display', at: [0, .70, 1.345], size: 1}];
