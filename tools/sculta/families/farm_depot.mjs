// Farm Depot (FARM_DEPOT, 2x2x2, every axis +-1): a farm hall: a steel frame with a seamed barrel roof over glazed sides, a workbench
// and sacks inside, open at the back (+y) where its tractor drives out. The three ports open in the walls below z -.36.
// The rig is a set of attachments about its own origin on the ground, its nose at +y: factory/process/farm_depot/view.rs
// drives it, turns `wheel`s, `discs` and `reel` about x and swaps its implements.
import {box, cyl, solid, repeat, join} from '../components.mjs';
import {ends, corners, around, cone, plateX, plateY, rod, shell, tube, r4} from '../shapes.mjs';
import {lamp, sack, crate} from '../props.mjs';

export const block = 'FARM_DEPOT';
export const label = 'Farm Depot';
export const tiers = 1;
export const budgetClass = 'rare';

/** The hall's line from the ground up to the ridge, in (out, z). */
const ARCH = [[.90, .14], [.84, .42], [.66, .68], [.36, .84], [0, .90]];
const roof = [...ARCH.map(([x, z]) => [-x, z]), ...ARCH.slice(0, -1).reverse()];
const band = (out, back) => [...roof.map(([x, z]) => [x * (1 + out), z + out * .9]), ...roof.map(([x, z]) => [x * (1 - back), z - back * .9]).reverse()];

export const body = () => join(
  box('slab', [1.92, 1.92, .10], [0, 0, -.95], 'cement', .03),
  // The walls: panels as high as the ports, glass above, square posts between.
  ends((s, i) => join(
    box('wall' + i, [.080, 1.76, .62], [s * .895, 0, -.590], 'petrol'),
    box('wallLine' + i, [.100, 1.77, .036], [s * .895, 0, -.268], 'poppy'),
    box('pane' + i, [.036, 1.74, .39], [s * .895, 0, -.055], 'glass'),
    repeat(4, (k) => box('post' + i + k, [.096, .070, 1.04], [s * .895, -.86 + k * .5733, -.38], 'ivory')),
  )),
  box('front', [1.70, .080, .62], [0, -.89, -.590], 'petrol'),
  box('frontLine', [1.70, .100, .036], [0, -.89, -.268], 'poppy'),
  // The front gable: glass behind three mullions.
  plateY('gable', [[-.86, -.25], [.86, -.25], [.86, .14], [.80, .40], [.63, .64], [.34, .79], [0, .85], [-.34, .79], [-.63, .64], [-.80, .40], [-.86, .14]], -.86, .036, 'glass'),
  repeat(3, (k) => box('gablePost' + k, [.050, .070, [.93, 1.09, .93][k]], [-.45 + k * .45, -.87, [.215, .295, .215][k]], 'ivory')),
  box('gableBar', [1.72, .066, .050], [0, -.87, .14], 'ivory'),
  // The roof and its seams, two of them the frame's arches.
  plateY('sheet', band(.0, .035), 0, 1.80, 'zinc'),
  repeat(7, (k) => plateY('seam' + k, band(k % 3 ? .018 : .040, k % 3 ? .02 : .07), -.87 + k * .29, k % 3 ? .024 : .060, k % 3 ? 'steel' : 'ivory')),
  box('vent', [.24, 1.30, .080], [0, -.04, .940], 'steel', .03),
  // Inside: a bench with a vice on one side, sacks and a crate on the other.
  box('bench', [.30, .80, .040], [-.68, -.40, -.56], 'timber'),
  ends((s, i) => box('benchLeg' + i, [.26, .050, .34], [-.68, -.40 + s * .34, -.74], 'steel')),
  box('vice', [.10, .12, .080], [-.62, -.20, -.50], 'petrol'),
  sack('sack', [.68, -.62, -.90], .30, .34, 'rope', 80),
  sack('sackB', [.66, -.28, -.90], .28, .30, 'rope', 100),
  crate('crate', [.68, .10, -.90], [.30, .34, .26]),
);

export const parts = {lamp: lamp([.60, -.945, -.230], 'z', .042)};

const tyre = (r, wide, hub, treads) => join(
  cyl('tyre', r, wide, [0, 0, 0], 'rubber', 18, 'x'),
  around(treads, (a, k) => solid('tread' + k, `box(${r4(wide * 1.08)},.040,.036) | move(0,0,${r4(r - .010)}) | rot(${a},0,0)`, 'graphite')),
  cyl('rim', r4(r * .62), r4(wide * 1.10), [0, 0, 0], 'ivory', 16, 'x'),
  cyl('dish', r4(r * .48), r4(wide * 1.14), [0, 0, 0], 'steel', 14, 'x'),
  cyl('hub', r4(hub * 1.2), r4(wide * 1.26), [0, 0, 0], 'graphite', 8, 'x'),
);

export const attachments = {
  /** The tractor without its wheels: a long bonnet with a grille, a glazed cab between posts, guards over the rear wheels. */
  tractor: {budgetClass: 'common', mesh: () => join(
    box('frame', [.34, 1.36, .16], [0, .05, .34], 'graphite', .02),
    shell('hood', [[.42, .42, .84, .04], [.70, .42, .84, .05], [.77, .34, .76, .05]], 'ivory', [0, .38, 0]),
    box('hoodLine', [.432, .70, .050], [0, .36, .600], 'poppy'),
    box('nose', [.34, .040, .28], [0, .800, .56], 'graphite'),
    repeat(4, (k) => box('vent' + k, [.32, .050, .018], [0, .802, .46 + k * .062], 'steel')),
    cyl('stack', .026, .40, [.13, .46, .94], 'steel', 8),
    ends((s, i) => join(
      box('eye' + i, [.070, .030, .050], [s * .135, .815, .715], 'lamp_warm'),
      plateX('guard' + i, [[-.90, .44], [-.84, .64], [-.66, .76], [-.32, .76], [-.14, .62], [-.10, .44], [-.14, .44], [-.18, .60], [-.34, .72], [-.64, .72], [-.80, .61], [-.86, .44]], s * .52, .26, 'ivory'),
      box('step' + i, [.20, .22, .030], [s * .34, .06, .24], 'steel'),
      box('stepArm' + i, [.030, .20, .16], [s * .25, .06, .31], 'graphite'),
    )),
    // The cab.
    box('cabBase', [.62, .58, .18], [0, -.24, .52], 'ivory', .03),
    shell('cab', [[.61, .60, .56, .03], [1.08, .54, .50, .03]], 'glass', [0, -.24, 0]),
    corners((x, y, i) => rod('cabPost' + i, [x * .298, -.24 + y * .278, .60], [x * .268, -.24 + y * .248, 1.10], .022, 'graphite', 6)),
    box('cabRoof', [.64, .62, .060], [0, -.24, 1.115], 'ivory', .05),
    box('hitch', [.16, .16, .10], [0, .90, .30], 'steel'),
  )},
  /** What it carries behind the cab: a grain tank for the harvest, else a tool box. */
  tank: {budgetClass: 'common', mesh: () => join(
    shell('hull', [[.42, .60, .42, .03], [.62, .90, .64, .03], [.98, .90, .64, .03]], 'ivory', [0, -.82, 0]),
    box('rim', [.95, .69, .036], [0, -.82, .985], 'steel'),
    box('mark', [.912, .652, .040], [0, -.82, .90], 'poppy'),
    shell('heap', [[.99, .78, .54, .10], [1.10, .36, .24, .08]], 'grain', [0, -.82, 0]),
    tube('auger', [[.40, -.62, .70], [.40, -.62, 1.12], [.40, -1.00, 1.24]], .046, 'steel', 8),
  )},
  box: {budgetClass: 'common', mesh: () => join(
    box('chest', [.68, .34, .24], [0, -.72, .56], 'steel', .02),
    box('chestLid', [.70, .36, .030], [0, -.72, .695], 'petrol', .02),
    repeat(2, (k) => box('latch' + k, [.050, .020, .070], [-.18 + k * .36, -.900, .650], 'zinc')),
    box('can', [.13, .16, .20], [-.18, -.72, .81], 'petrol', .02),
    box('canB', [.13, .16, .20], [.02, -.72, .81], 'poppy', .02),
  )},
  wheel: {budgetClass: 'common', mesh: () => tyre(.34, .22, .05, 12)},
  small: {budgetClass: 'common', mesh: () => tyre(.24, .16, .04, 10)},
  /** The disc harrow's frame, and one gang of discs about x. */
  harrow: {budgetClass: 'common', mesh: () => join(
    box('beam', [1.62, .10, .080], [0, 1.04, .435], 'petrol'),
    ends((s, i) => join(rod('link' + i, [s * .10, .88, .32], [s * .46, 1.04, .42], .028, 'graphite', 6), box('arm' + i, [.05, .07, .28], [s * .74, 1.05, .28], 'petrol'))),
    ends((s, i) => box('weight' + i, [.26, .16, .070], [s * .42, 1.03, .500], 'steel')),
    ends((s, i) => box('flag' + i, [.020, .11, .090], [s * .815, 1.04, .435], 'poppy')),
  )},
  discs: {budgetClass: 'common', mesh: () => join(
    cyl('axle', .024, 1.52, [0, 0, 0], 'steel', 8, 'x'),
    repeat(9, (k) => solid('disc' + k, `cone(.155,.060,.045,segs=14) | rot(0,90,0) | move(${r4(-.68 + k * .17)},0,0)`, 'zinc')),
    repeat(9, (k) => box('notch' + k, [.050, .040, .285], [r4(-.68 + k * .17), 0, 0], 'steel')),
  )},
  /** The seed drill: a long hopper on tubes. */
  drill: {budgetClass: 'common', mesh: () => join(
    shell('hopper', [[.30, 1.44, .16, .01], [.46, 1.56, .36, .02], [.56, 1.56, .36, .02]], 'petrol', [0, 1.06, 0]),
    box('hopperRim', [1.60, .40, .030], [0, 1.06, .550], 'steel'),
    box('seed', [1.48, .29, .030], [0, 1.06, .562], 'grain'),
    ends((s, i) => join(cyl('wheel' + i, .19, .060, [s * .80, 1.06, .19], 'rubber', 16, 'x'), cyl('wheelHub' + i, .11, .070, [s * .80, 1.06, .19], 'ivory', 12, 'x'))),
    repeat(7, (k) => rod('tube' + k, [-.60 + k * .20, 1.06, .31], [-.60 + k * .20, .98, .04], .024, 'steel', 6)),
    rod('drawbar', [0, .88, .32], [0, 1.00, .36], .040, 'graphite', 6),
  )},
  /** The combine's header without its reel. */
  header: {budgetClass: 'common', mesh: () => join(
    plateX('trough', [[.84, .10], [1.34, .06], [1.34, .10], [.94, .16], [.90, .50], [.84, .50]], 0, 1.84, 'zinc'),
    cyl('auger', .080, 1.76, [0, 1.02, .24], 'steel', 10, 'x'),
    ends((s, i) => join(
      plateX('cheek' + i, [[.84, .06], [1.52, .06], [1.44, .22], [1.28, .42], [1.08, .56], [.84, .58]], s * .940, .050, 'petrol'),
      cone('snout' + i, .050, .010, .20, [0, 0, 0], 'poppy', 8).replace(' | move(0,0,0)', ` | rot(-90,0,0) | move(${s * .94},1.60,.085)`),
      rod('reelArm' + i, [s * .90, .90, .52], [s * .90, 1.20, .56], .022, 'graphite', 6),
    )),
    repeat(12, (k) => tooth('tooth' + k, -.825 + k * .15)),
  )},
  reel: {budgetClass: 'common', mesh: () => join(
    cyl('axle', .030, 1.74, [0, 0, 0], 'graphite', 8, 'x'),
    repeat(5, (k) => join(
      solid('bat' + k, `box(1.70,.022,.060) | move(0,0,.230) | rot(${k * 72},0,0)`, 'ivory'),
      repeat(3, (n) => solid('spoke' + k + n, `box(.022,.022,.22) | move(${-.70 + n * .70},0,.11) | rot(${k * 72},0,0)`, 'steel')),
    )),
  )},
  /** A corner post of the field, its foot at z -.50: a stake with a reflector. */
  post: {budgetClass: 'common', mesh: () => join(
    box('stake', [.046, .046, .74], [0, 0, -.13], 'timber'),
    box('band', [.052, .052, .080], [0, 0, .14], 'poppy'),
    cyl('lens', .034, .040, [0, 0, .255], 'lamp_warm', 10),
    cone('cap', .044, .014, .030, [0, 0, .290], 'steel', 10),
  )},
  /** The amber light on the cab's roof. */
  beacon: {budgetClass: 'common', mesh: () => join(
    cyl('foot', .070, .030, [0, 0, .015], 'graphite', 12),
    cone('light', .054, .036, .080, [0, 0, .068], 'status_lamp', 12),
  )},
};
function tooth(n, x) {
  return solid(n, `extrude2d([(${r4(x - .035)},1.32),(${r4(x + .035)},1.32),(${r4(x)},1.44)],.066,.090)`, 'zinc');
}
