// Sensor (SENSOR, 1x1x1, game x/y/z in +-.5): a field instrument. It listens through a copper horn at its back, shows what it
// reads on a dial that can be read from both sides, and says yes or no with a caged lamp at its front.
// Its front, where the signal leaves, is Sculta +y (game -z); the back is -y.
// factory/sensor/view.rs lays the sign of its mode on the bezel (.48 x .38 round (0, -.05), z -.05), swings `needle` about y
// at (0, -.32, .15), one for each side, leans `lever` about x at (0, -.05, -.02), stands `antenna` at (.30, -.30, -.07) with a ball in the
// channel's colour on it, and hangs the signal wires at (0, +-.46, -.16).
import {box, cyl, pipe, solid, repeat, join} from '../components.mjs';

export const block = 'SENSOR';
export const label = 'Sensor';
export const tiers = 1;
export const budgetClass = 'common';

const ends = (fn) => repeat(2, (i) => fn(i ? 1 : -1, i));
const arrow = '[(-.05,-.05),(0,-.02),(.05,-.05),(.05,.01),(0,.05),(-.05,.01)]';

export const body = () => join(
  box('plinth', [.82, .86, .08], [0, 0, -.46], 'graphite', .06),
  box('case', [.66, .74, .29], [0, 0, -.275], 'petrol', .05),
  box('lid', [.72, .80, .05], [0, 0, -.105], 'ivory', .07),
  box('bezel', [.55, .45, .025], [0, -.05, -.0705], 'copper', .03),
  // The horn it listens with.
  cyl('throat', .055, .08, [0, -.385, -.16], 'steel', 10, 'y'),
  solid('horn', 'cone(.060,.135,.085,segs=12) | rot(90,0,0) | move(0,-.4225,-.16)', 'copper'),
  cyl('ear', .108, .012, [0, -.4625, -.16], 'graphite', 12, 'y'),
  // The terminal the signal leaves by, on porcelain.
  repeat(2, (k) => cyl('shed' + k, .088 - k * .016, .026, [0, .384 + k * .034, -.16], 'ivory', 12, 'y')),
  cyl('stud', .032, .11, [0, .405, -.16], 'copper', 8, 'y'),
  // Arrows on the lid that point the way it runs.
  ends((s, i) => solid('arrow' + i, `extrude2d(${arrow},0,.012) | move(${s * .25},.275,-.0825)`, 'poppy')),
  // The lamp's seat and cage.
  cyl('seat', .125, .040, [0, .275, -.0675], 'graphite', 12),
  repeat(2, (k) => solid('cage' + k, `pipe(.128,.112,.020,segs=12) | rot(90,0,0) | rot(0,0,${k * 90 + 45}) | move(0,.275,-.045)`, 'steel')),
  // The dial on its neck, the same on both sides: each has its red mark at the high end, on its reader's right.
  box('neck', [.13, .07, .10], [0, -.32, -.04], 'petrol'),
  cyl('drum', .185, .084, [0, -.32, .15], 'petrol', 20, 'y'),
  solid('rim', 'pipe(.198,.166,.110,segs=20) | rot(90,0,0) | move(0,-.32,.15)', 'copper'),
  cyl('face', .166, .092, [0, -.32, .15], 'ivory', 20, 'y'),
  repeat(5, (k) => solid('tick' + k, `box(${k % 2 ? .012 : .018},.1040,${k % 2 ? .026 : .040}) | move(0,0,.135) | rot(0,${-70 + k * 35},0) | move(0,-.32,.15)`, 'graphite')),
  ends((s, i) => solid('zone' + i, `box(.040,.052,.022) | move(0,0,.112) | rot(0,${s * 52},0) | move(0,${-.32 - s * .0235},.15)`, 'poppy')),
  // Setting knobs and vents on the flanks.
  ends((s, i) => join(
    cyl('knob' + i, .055, .05, [s * .345, -.13, -.25], 'copper', 10, 'x'),
    box('grip' + i, [.075, .018, .085], [s * .345, -.13, -.25], 'ivory'),
    repeat(3, (k) => box('vent' + i + k, [.02, .035, .15], [s * .329, .03 + k * .07, -.27], 'steel')),
  )),
  repeat(4, (k) => cyl('foot' + k, .045, .03, [k % 2 ? .335 : -.335, k > 1 ? .355 : -.355, -.411], 'copper', 6)),
);

export const attachments = {
  /** The lamp and its small eyes on the flanks. */
  lens: {budgetClass: 'common', mesh: () => join(
    cyl('glass', .092, .06, [0, .275, -.025], 'status_lamp', 12),
    solid('dome', 'cone(.092,.045,.045,segs=12) | move(0,.275,.0275)', 'status_lamp'),
    ends((s, i) => cyl('eye' + i, .036, .03, [s * .336, .27, -.21], 'status_lamp', 8, 'x')),
  )},
  /** One side's needle on its arbor, pointing up, its reader towards -y. The engine draws one a side. */
  needle: {budgetClass: 'item', mesh: () => join(
    cyl('arbor', .024, .066, [0, -.033, 0], 'copper', 6, 'y'),
    box('hand', [.018, .008, .130], [0, -.059, .056], 'poppy'),
  )},
  /** A switch's lever, upright. */
  lever: {budgetClass: 'common', mesh: () => join(
    cyl('axle', .040, .11, [0, 0, 0], 'graphite', 10, 'x'),
    box('blade', [.045, .032, .20], [0, 0, .11], 'steel'),
    solid('grip', 'cone(.040,.064,.09,segs=10) | move(0,0,.235)', 'poppy'),
    solid('cap', 'cone(.064,.030,.03,segs=10) | move(0,0,.295)', 'poppy'),
  )},
  /** The radio mast without its ball. */
  antenna: {budgetClass: 'common', mesh: () => join(
    cyl('base', .042, .05, [0, 0, .018], 'graphite', 8),
    repeat(3, (k) => cyl('coil' + k, .032, .014, [0, 0, .058 + k * .024], 'copper', 8)),
    cyl('mast', .012, .34, [0, 0, .20], 'steel', 6),
    pipe('ring', .052, .040, .012, [0, 0, .30], 'copper', 8),
  )},
};
