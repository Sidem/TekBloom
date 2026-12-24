// Town Depot (TOWN_DEPOT, 3x3x2, x and y +-1.5, z +-1): the town's market hall: glass walls between steel columns under a wide flat
// roof with a skylight, planters at its corners and a clock tower over the entrance. Ports open on every side below z -.36.
import {box, cyl, solid, repeat, join} from '../components.mjs';
import {ends, corners, around, ball, plateY, still} from '../shapes.mjs';
import {skid} from '../plant.mjs';

export const block = 'TOWN_DEPOT';
export const label = 'Town Depot';
export const tiers = 1;
export const budgetClass = 'rare';

const TOWER = [0, -.62], ROOF = .72, FACE = 1.22;

export const body = () => join(
  skid(3, 3, -1, {deck: 'cement'}),
  // The hall: glass on a sill between columns, its lit floor showing.
  box('sill', [2.06, 2.06, .12], [0, 0, -.21], 'stone'),
  box('hall', [1.96, 1.96, .80], [0, 0, .24], 'glass'),
  box('lit', [1.98, 1.98, .050], [0, 0, .54], 'lamp_warm'),
  repeat(5, (k) => ends((s, i) => join(
    box('colX' + k + i, [.055, .070, .84], [-.98 + k * .49, s * 1.00, .27], 'ivory'),
    box('colY' + k + i, [.070, .055, .84], [s * 1.00, -.98 + k * .49, .27], 'ivory'),
  ))),
  box('rail', [2.05, 2.05, .040], [0, 0, .20], 'ivory'),
  // The roof on four outer posts, its edge marked, and the skylight.
  box('roof', [2.66, 2.66, .070], [0, 0, ROOF], 'ivory', .06),
  box('roofEdge', [2.68, 2.68, .030], [0, 0, ROOF - .025], 'poppy', .06),
  box('roofDeck', [2.46, 2.46, .030], [0, 0, ROOF + .045], 'zinc', .06),
  corners((x, y, i) => cyl('post' + i, .036, .96, [x * 1.22, y * 1.22, .21], 'steel', 10)),
  box('curb', [1.30, 1.04, .10], [0, .40, ROOF + .10], 'steel'),
  plateY('skylight', [[-.61, ROOF + .15], [.61, ROOF + .15], [0, ROOF + .36]], .40, .98, 'glass_light'),
  repeat(4, (k) => plateY('skyRib' + k, [[-.64, ROOF + .15], [.64, ROOF + .15], [0, ROOF + .385]], -.08 + k * .32, .034, 'ivory')),
  // The clock tower.
  box('tower', [.52, .52, .74], [...TOWER, ROOF + .39], 'ivory', .03),
  box('towerFoot', [.62, .62, .12], [...TOWER, ROOF + .10], 'stone', .03),
  ends((s, i) => box('louvre' + i, [.530, .30, .12], [TOWER[0], TOWER[1], ROOF + .34 + i * .24], 'petrol')),
  box('cornice', [.64, .64, .060], [...TOWER, ROOF + .78], 'steel', .03),
  solid('spire', `cone(.40,.04,.26,segs=4) | rot(0,0,45) | move(${TOWER},${ROOF + .94})`, 'petrol'),
  cyl('mast', .012, .20, [...TOWER, ROOF + 1.14], 'steel', 6),
  cyl('clockRim', .225, .050, [0, TOWER[1] - .262, FACE], 'steel', 22, 'y'),
  cyl('clockFace', .195, .060, [0, TOWER[1] - .264, FACE], 'ivory', 22, 'y'),
  around(12, (a, k) => solid('hour' + k, `box(${k % 3 ? .012 : .020},.066,${k % 3 ? .024 : .040}) | move(0,0,.160) | rot(0,${a},0) | move(0,${TOWER[1] - .266},${FACE})`, 'petrol')),
  // The entrance: double doors under a canopy.
  box('gateFrame', [.76, .12, .64], [0, -1.02, .04], 'petrol'),
  ends((s, i) => box('gate' + i, [.30, .14, .54], [s * .165, -1.02, .02], 'lamp_warm')),
  ends((s, i) => box('handle' + i, [.020, .16, .16], [s * .040, -1.02, .00], 'steel')),
  box('canopy', [.98, .34, .040], [0, -1.16, .400], 'steel'),
  box('step', [.96, .30, .050], [0, -1.18, -.245], 'stone'),
);

export const parts = {
  /** The planters and benches, a mesh of their own. */
  gardens: {mesh: () => join(
    corners((x, y, i) => join(
      box('bed' + i, [.46, .46, .15], [x * .98 + x * .20, y * .72 + y * .04, -.195], 'cement', .03),
      box('soil' + i, [.40, .40, .020], [x * 1.18, y * .76, -.112], 'timber_dark'),
      ball('shrub' + i, .19, [x * 1.18, y * .76, .010], 'leaf', 9, 6),
      ball('shrubB' + i, .12, [x * 1.24, y * .90, -.050], 'leaf', 8, 5),
      ball('shrubC' + i, .11, [x * 1.10, y * .62, -.055], 'leaf', 8, 5),
    )),
    ends((s, i) => join(
      box('seat' + i, [.18, .60, .030], [s * 1.18, 0, -.110], 'timber'),
      ends((t, k) => box('seatLeg' + i + k, [.16, .036, .15], [s * 1.18, t * .22, -.195], 'steel')),
    )),
  ), motion: still([0, 0, 0])},
  /** The clock's hands: the long one goes twelve times as fast as the short one. */
  minute: {
    mesh: () => join(box('hand', [.018, .014, .150], [0, 0, .062], 'petrol'), cyl('pin', .020, .026, [0, 0, 0], 'steel', 8, 'y')),
    motion: () => ({kind: 'turn', pivot: [0, TOWER[1] - .312, FACE], axis: [0, 1, 0], rate: .36}),
  },
  hour: {
    mesh: () => box('hand', [.026, .012, .100], [0, 0, .040], 'poppy'),
    motion: () => ({kind: 'turn', pivot: [0, TOWER[1] - .301, FACE], axis: [0, 1, 0], rate: .03}),
  },
};
