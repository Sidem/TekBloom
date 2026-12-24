// Chip Fab (CHIP_FAB, 4x4x3, x and y +-2, z +-1.5): a clean room: white insulated panels with a band of golden light, filter fans and
// ducts on the roof, gas cylinders by the door, and a great wafer that turns in a round window over it.
// Ports open in the base below z -.86. The product display stands on the plinth in the middle of the roof.
import {box, cyl, solid, repeat, join} from '../components.mjs';
import {ends, around, cone, tube, still, r4} from '../shapes.mjs';
import {lamp} from '../props.mjs';
import {bolts, skid} from '../plant.mjs';

export const block = 'CHIP_FAB';
export const label = 'Chip Fab';
export const tiers = 1;
export const budgetClass = 'rare';

const DECK = -.77, TOP = .62, WAFER = [0, -1.62, .06], Y = .22, W = 3.36, D = 2.90;

export const body = () => join(
  skid(4, 4, -1.5, {deck: 'cement'}),
  // The room: panels, a band of golden windows, posts and a parapet.
  box('room', [W, D, 1.36], [0, Y, DECK + .68], 'ivory'),
  box('plinthBand', [W + .06, D + .06, .14], [0, Y, DECK + .07], 'graphite'),
  box('light', [W + .012, D + .012, .28], [0, Y, -.16], 'lamp_warm'),
  ends((s, i) => box('sill' + i, [W + .05, D + .05, .036], [0, Y, -.16 + s * .155], 'steel')),
  repeat(7, (k) => ends((s, i) => box('postX' + k + i, [.075, .060, 1.30], [r4(-W / 2 + .04 + k * (W - .08) / 6), Y + s * (D / 2 + .012), DECK + .68], 'petrol'))),
  repeat(5, (k) => ends((s, i) => box('postY' + k + i, [.060, .075, 1.30], [s * (W / 2 + .012), r4(Y - D / 2 + .36 + k * (D - .72) / 4), DECK + .68], 'petrol'))),
  box('parapet', [W + .12, D + .12, .12], [0, Y, TOP - .04], 'petrol', .03),
  box('parapetMark', [W + .135, D + .135, .036], [0, Y, TOP - .04], 'poppy', .03),
  box('roof', [W - .04, D - .04, .030], [0, Y, TOP + .020], 'zinc'),
  // The plinth of the display.
  box('plinth', [.52, .52, .24], [0, .30, TOP + .155], 'petrol', .03),
  cyl('plinthTop', .30, .050, [0, .30, TOP + .300], 'steel', 20),
  // The round window that shows the wafer: a steel drum bolted to the wall.
  cyl('drum', .72, .34, [0, -1.40, WAFER[2]], 'petrol', 28, 'y'),
  cyl('drumFlange', .78, .060, [0, -1.275, WAFER[2]], 'steel', 28, 'y'),
  solid('drumRim', `pipe(.735,.620,.080,segs=28) | rot(90,0,0) | move(0,-1.60,${WAFER[2]})`, 'steel'),
  around(12, (a, k) => solid('drumBolt' + k, `cyl(.026,.040,segs=6) | rot(90,0,0) | move(0,-1.645,.680) | rot(0,${a},0) | move(0,0,${WAFER[2]})`, 'zinc')),
  cyl('axle', .070, .14, [0, -1.60, WAFER[2]], 'steel', 12, 'y'),
  // The airlock under it.
  box('door', [.66, .34, .34], [0, -1.40, DECK + .17], 'ivory', .02),
  ends((s, i) => box('doorLeaf' + i, [.26, .012, .28], [s * .14, -1.576, DECK + .15], 'zinc')),
  // Cylinders of process gas in their racks on both sides.
  ends((s, i) => join(
    box('rack' + i, [.80, .040, .070], [s * 1.28, -1.42, DECK + .40], 'steel'),
    repeat(3, (k) => join(
      cyl('gas' + i + k, .105, .48, [s * (1.02 + k * .25), -1.56, DECK + .24], ['ivory', 'petrol', 'zinc'][(k + i) % 3], 14),
      cone('gasTop' + i + k, .105, .040, .070, [s * (1.02 + k * .25), -1.56, DECK + .515], ['ivory', 'petrol', 'zinc'][(k + i) % 3], 14),
      cyl('gasCap' + i + k, .032, .050, [s * (1.02 + k * .25), -1.56, DECK + .570], 'steel', 8),
    )),
  )),
);

const DIES = ['port_in', 'charge_flow', 'glass_light', 'grow', 'gold'];
const FAN = [1.02, -.42];
export const parts = {
  /** What stands on the roof, a mesh of its own. */
  roofs: {mesh: () => join(
    // Two filter fans in square housings.
    ends((s, i) => join(
      box('housing' + i, [1.16, 1.16, .26], [s * FAN[0], FAN[1], TOP + .165], 'ivory', .03),
      box('housingFoot' + i, [1.22, 1.22, .060], [s * FAN[0], FAN[1], TOP + .065], 'graphite'),
      solid('shroud' + i, `pipe(.545,.485,.10,segs=24) | move(${s * FAN[0]},${FAN[1]},${TOP + .325})`, 'steel'),
      cyl('well' + i, .490, .020, [s * FAN[0], FAN[1], TOP + .300], 'graphite', 24),
      repeat(2, (k) => box('guard' + i + k, k ? [1.00, .020, .016] : [.020, 1.00, .016], [s * FAN[0], FAN[1], TOP + .384 + k * .004], 'zinc')),
    )),
    // The air line that joins them behind the plinth.
    tube('duct', [[-1.02, .14, TOP + .20], [-1.02, 1.12, TOP + .20], [1.02, 1.12, TOP + .20], [1.02, .14, TOP + .20]], .13, 'zinc', 10),
    repeat(5, (k) => cyl('ductRing' + k, .148, .036, [-.60 + k * .30, 1.12, TOP + .20], 'steel', 14, 'x')),
    ends((s, i) => cyl('vent' + i, .070, .36, [s * .40, 1.44, TOP + .20], 'zinc', 10)),
    ends((s, i) => cyl('ventCap' + i, .10, .040, [s * .40, 1.44, TOP + .40], 'steel', 10)),
    bolts('plinthBolt', 8, .255, [0, .30, TOP + .330], .016),
  ), motion: still([0, 0, 0])},
  /** The wafer, its dies in the colours light takes on it. */
  wafer: {
    mesh: () => join(
      cyl('disc', .54, .050, [0, 0, 0], 'zinc', 28, 'y'),
      solid('edge', 'pipe(.560,.525,.060,segs=28) | rot(90,0,0)', 'steel'),
      repeat(37, (k) => { const [i, j] = [k % 7 - 3, Math.floor(k / 7) - 3]; return Math.hypot(i, j) < 3.3 ? box('die' + k, [.122, .062, .122], [i * .140, 0, j * .140], DIES[(i + j + 15) % 5]) : null; }),
      cyl('hub', .060, .10, [0, 0, 0], 'steel', 12, 'y'),
    ),
    motion: () => ({kind: 'turn', pivot: [0, -1.68, WAFER[2]], axis: [0, 1, 0], rate: .8}),
  },
  fan_l: {mesh: () => blades(), motion: () => ({kind: 'spin', pivot: [-FAN[0], FAN[1], TOP + .345], rate: 8})},
  fan_r: {mesh: () => blades(), motion: () => ({kind: 'spin', pivot: [FAN[0], FAN[1], TOP + .345], rate: -8})},
  lamp: lamp([.56, -1.80, DECK + .012], 'z', .050),
};
const blades = () => join(around(6, (a, k) => solid('blade' + k, `box(.34,.18,.014) | rot(18,0,0) | move(.270,0,0) | rot(0,0,${a})`, 'zinc')), cyl('hub', .11, .056, [0, 0, 0], 'graphite', 14));
export const anchors = () => [{kind: 'display', at: [0, .30, TOP + .325], size: 1}];
