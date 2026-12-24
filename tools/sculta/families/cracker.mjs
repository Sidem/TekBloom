// Cracker (CRACKER, 2x2x3, x and y +-1, z +-1.5): a small catalytic cracking unit: a wide regenerator with its flue stack, a slim
// reactor with a walkway, the slanted standpipe between them and a glass leg in which the glowing catalyst climbs.
// Ports open in the base below z -.86. The display stands on the reactor.
import {box, cyl, solid, repeat, join} from '../components.mjs';
import {ball, tube, rod, ends, cone, still} from '../shapes.mjs';
import {lamp} from '../props.mjs';
import {skid, column, gallery, ladder, motor, rising} from '../plant.mjs';

export const block = 'CRACKER';
export const label = 'Cracker';
export const tiers = 1;
export const budgetClass = 'rare';

const DECK = -.77, FAT = [.38, .30], THIN = [-.48, .32], LEG = [-.06, -.52];

export const body = () => join(
  skid(2, 2, -1.5),
  // The regenerator, its burner door and the flue stack.
  column('regen', FAT, DECK, .34, .46, 'ivory', {bands: 2, hoop: 'steel', seg: 22}),
  cyl('flue', .125, .74, [...FAT, .88], 'zinc', 14),
  cyl('flueFoot', .165, .060, [...FAT, .55], 'steel', 14),
  cyl('flueMark', .131, .090, [...FAT, 1.09], 'poppy', 14),
  cyl('flueLip', .145, .036, [...FAT, 1.25], 'steel', 14),
  solid('doorRing', `pipe(.215,.165,.10,segs=16) | rot(90,0,0) | move(${FAT[0]},-.165,-.40)`, 'steel'),
  cyl('doorDark', .175, .080, [FAT[0], -.165, -.40], 'graphite', 16, 'y'),
  // The reactor.
  column('reactor', THIN, DECK, .92, .23, 'zinc', {bands: 3, hoop: 'steel', seg: 16}),
  cyl('standPost', .10, .12, [...THIN, 1.075], 'steel', 12),
  cyl('stand', .19, .030, [...THIN, 1.145], 'steel', 16),
  ladder('ladder', [THIN[0], THIN[1] - .285], DECK, .62, 'x', 'steel', .20),
  // The standpipe down to the regenerator with its slide valve.
  rod('standpipe', [THIN[0] + .16, .32, .02], [FAT[0] - .40, .31, -.34], .070, 'steel', 10),
  box('slide', [.13, .24, .13], [-.17, .315, -.16], 'petrol', .02),
  cyl('slideStem', .020, .22, [-.17, .12, -.16], 'zinc', 6, 'y'),
  // The catalyst's glass leg on its post, its bends to the two vessels.
  cyl('leg', .070, .92, [...LEG, -.04], 'glass', 14),
  ends((s, i) => cyl('legCap' + i, .100, .050, [...LEG, -.04 + s * .46], 'steel', 14)),
  tube('up', [[...LEG, .44], [...LEG, .66], [-.36, .10, .74]], .056, 'zinc', 8),
  tube('down', [[...LEG, -.50], [...LEG, -.62], [.12, -.04, -.62]], .056, 'zinc', 8),
  box('legPost', [.050, .050, 1.24], [LEG[0], LEG[1] + .125, DECK + .62], 'steel'),
  // The air blower in front of the regenerator.
  box('blowerBed', [.66, .26, .050], [.52, -.68, DECK + .025], 'graphite'),
  motor('motor', [.36, -.68, DECK + .17], .10, .26, 'x', 'petrol'),
  cyl('volute', .150, .12, [.66, -.68, DECK + .19], 'ivory', 16, 'x'),
  tube('air', [[.66, -.62, DECK + .29], [.66, -.36, DECK + .29], [.60, -.10, DECK + .24]], .050, 'zinc', 8),
);

export const parts = {
  catalyst: rising([LEG[0], LEG[1] - .076, -.40], 4, .21, (k, z) => ball('bead' + k, .036, [0, 0, z], 'molten', 8, 6), 1.5, false),
  fire: {mesh: () => repeat(4, (k) => box('bar' + k, [.045, .040, .20 - Math.abs(k - 1.5) * .05], [-.105 + k * .070, 0, 0], 'molten')), motion: still([FAT[0], -.195, -.40])},
  walk: {mesh: () => gallery('walk', [...THIN, .66], .23, .40, 'graphite', 'zinc', 8, 14), motion: still([0, 0, 0])},
  lamp: lamp([-.72, -.72, DECK + .012], 'z', .046),
};
export const anchors = () => [
  {kind: 'smoke', at: [...FAT, 1.30], size: .8},
  {kind: 'display', at: [...THIN, 1.16], size: 1},
];
