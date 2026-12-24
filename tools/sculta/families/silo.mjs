// Silo (SILO, 2x2x3, game x/z in +-1, y in -1.5..+1.5): a petrol port house over the banded plinth, an ivory staved drum
// in copper hoops under a steel cone roof, a bucket elevator up one corner that pours in at the hatch, a caged ladder
// up another, and a level board on the front whose pointer climbs as the silo fills (motion kind `level`).
// Ports open in the house's walls up to z -.86 (port_mouth.rs); the status lamp sits on its front at (0, -.965, -1.10).
import {box, cyl, pipe, solid, repeat, join} from '../components.mjs';
import {strut} from '../quarry-components.mjs';

export const block = 'SILO';
export const label = 'Silo';
export const tiers = 1;
export const budgetClass = 'common';

const ends = (fn) => repeat(2, (i) => fn(i ? 1 : -1, i));
/** A box at radius `r` from the drum's axis, turned `deg` about it: `size` is [tangential, radial, high]. */
const around = (name, size, r, deg, z, mat) =>
  solid(name, `box(${size}) | move(0,${r},0) | rot(0,0,${deg}) | move(0,0,${z})`, mat);
/** The level board's run, bottom to top. */
const LOW = -.50, HIGH = .66;

export const body = () => join(
  // The house the ports open in.
  box('house', [1.90, 1.90, .52], [0, 0, -1.06], 'petrol', .05),
  box('deck', [1.95, 1.95, .06], [0, 0, -.775], 'steel', .07),
  solid('skirt', 'cone(.93,.84,.12,segs=20) | move(0,0,-.69)', 'petrol'),
  // The drum: staves in hoops with their lugs.
  cyl('drum', .84, 1.62, [0, 0, .10], 'ivory', 20),
  repeat(10, (k) => around('stave' + k, [.05, .03, 1.52], .838, k * 36, .10, 'ivory')),
  repeat(4, (k) => join(
    cyl('hoop' + k, .872, .055, [0, 0, -.46 + k * .38], 'copper', 20),
    around('lug' + k, [.10, .05, .085], .875, 62, -.46 + k * .38, 'graphite'),
  )),
  // The roof: a seamed cone, a walkway rail, the hatch and its handwheel.
  cyl('eave', .925, .05, [0, 0, .925], 'petrol', 20),
  solid('roof', 'cone(.90,.30,.30,segs=20) | move(0,0,1.09)', 'steel'),
  repeat(6, (k) => solid('seam' + k, `box(.035,.665,.03) | rot(-26.6,0,0) | move(0,.60,1.098) | rot(0,0,${k * 60 + 15})`, 'graphite')),
  pipe('rail', .945, .92, .025, [0, 0, 1.17], 'copper', 16),
  repeat(8, (k) => around('railPost' + k, [.022, .022, .24], .930, k * 45 + 22.5, 1.06, 'copper')),
  cyl('hatch', .27, .12, [0, 0, 1.275], 'petrol', 16),
  cyl('hatchLid', .29, .035, [0, 0, 1.34], 'ivory', 16),
  pipe('wheel', .115, .09, .02, [0, 0, 1.415], 'copper', 10),
  repeat(2, (k) => solid('wheelSpoke' + k, `box(.20,.02,.018) | rot(0,0,${k * 90 + 20}) | move(0,0,1.415)`, 'copper')),
  cyl('wheelStem', .02, .10, [0, 0, 1.385], 'steel', 8),
  // The bucket elevator in the back left corner: boot, leg, head house and the spout down to the hatch.
  box('boot', [.26, .26, .24], [-.80, .80, -.63], 'petrol', .02),
  box('leg', [.17, .19, 1.90], [-.80, .80, .36], 'steel'),
  repeat(4, (k) => box('legFlange' + k, [.205, .225, .035], [-.80, .80, -.28 + k * .42], 'graphite')),
  box('headHouse', [.27, .30, .24], [-.80, .80, 1.42], 'petrol', .03),
  box('headLid', [.30, .33, .04], [-.80, .80, 1.55], 'ivory', .03),
  cyl('headPulley', .075, .32, [-.80, .80, 1.42], 'copper', 12, 'x'),
  solid('spout', 'box(.15,.88,.12) | rot(-12.5,0,0) | move(0,.62,0) | rot(0,0,45) | move(0,0,1.40)', 'steel'),
  solid('spoutBand', 'box(.17,.05,.14) | rot(-12.5,0,0) | move(0,.70,.016) | rot(0,0,45) | move(0,0,1.40)', 'tier'),
  repeat(2, (k) => solid('bracket' + k, `box(.05,.30,.05) | move(0,.97,0) | rot(0,0,45) | move(0,0,${k ? .55 : -.18})`, 'graphite')),
  // The ladder in the front right corner, inside its safety hoops.
  ends((s, i) => solid('stile' + i, `box(.028,.028,1.66) | move(${s * .10},-.915,.14) | rot(0,0,42)`, 'steel')),
  repeat(9, (k) => solid('rung' + k, `box(.19,.02,.02) | move(0,-.915,${(-.60 + k * .185).toFixed(3)}) | rot(0,0,42)`, 'steel')),
  repeat(4, (k) => solid('cage' + k, `pipe(.165,.145,.03,segs=8) | move(0,-1.03,${(-.06 + k * .29).toFixed(3)}) | rot(0,0,42)`, 'copper')),
  repeat(3, (k) => solid('cageBar' + k, `box(.018,.018,.92) | move(${(k - 1) * .11},${k === 1 ? -1.183 : -1.142},.385) | rot(0,0,42)`, 'copper')),
  // The level board.
  box('board', [.30, .06, 1.36], [0, -.895, .08], 'petrol', .02),
  box('boardFace', [.24, .05, 1.28], [0, -.906, .08], 'ivory', .02),
  box('slot', [.03, .05, 1.20], [-.05, -.912, .08], 'graphite'),
  repeat(9, (k) => box('mark' + k, [k % 4 ? .05 : .09, .05, k % 4 ? .014 : .024], [k % 4 ? .085 : .065, -.910, +(LOW + k * (HIGH - LOW) / 8).toFixed(3)], 'graphite')),
  cyl('boardPulley', .05, .05, [-.05, -.905, .80], 'copper', 12, 'y'),
);

export const parts = {
  /** The board's pointer, at the bottom when empty. */
  pointer: {
    mesh: () => join(
      solid('arrow', 'extrude2d([(-.095,-.055),(-.02,-.055),(.045,0),(-.02,.055),(-.095,.055)],-.0125,.0125) | rot(90,0,0)', 'poppy'),
      cyl('stud', .02, .035, [-.05, 0, 0], 'copper', 8, 'y'),
    ),
    motion: () => ({kind: 'level', pivot: [0, -.955, LOW], axis: [0, 0, 1], rate: 0, amp: +(HIGH - LOW).toFixed(3)}),
  },
};
