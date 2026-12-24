// Pod Launcher (POD_LAUNCHER, 3x3x3, every axis +-1.5): a coil gun that throws a pod into the sky: a steel tube in heavy coils between four
// braced frames, dampers under each, the power cabinets at its foot and a ring of light that runs round the mouth.
// The rising pod leaves the mouth from z .8 (process/pods.rs TUBE_TOP). Ports open in all four walls below z -.86; the
// channel's colour shows in the frame in front at z -.42.
import {box, cyl, solid, repeat, join} from '../components.mjs';
import {ends, around, cone, plateY, still} from '../shapes.mjs';
import {bolts, skid} from '../plant.mjs';
import {lamp} from '../props.mjs';

export const block = 'POD_LAUNCHER';
export const label = 'Pod Launcher';
export const tiers = 1;
export const budgetClass = 'rare';

const DECK = -.77;

export const body = () => join(
  skid(3, 3, -1.5),
  cyl('foot', .98, .070, [0, 0, DECK + .035], 'graphite', 28),
  cyl('flange', .84, .070, [0, 0, DECK + .105], 'steel', 28),
  // The tube and its coils.
  cyl('tube', .64, 1.46, [0, 0, .07], 'petrol', 28),
  repeat(4, (k) => join(
    cyl('coil' + k, .745, .150, [0, 0, -.40 + k * .30], 'zinc', 28),
    cyl('coilWire' + k, .752, .070, [0, 0, -.40 + k * .30], 'copper', 28),
  )),
  solid('mouth', 'cone(.68,.78,.24,segs=28) | cut(cyl(.57,.31,segs=22)) | move(0,0,.92)', 'ivory'),
  solid('mouthRim', 'pipe(.805,.60,.050,segs=28) | move(0,0,1.055)', 'steel'),
  solid('mouthMark', 'pipe(.752,.660,.050,segs=28) | move(0,0,.92)', 'poppy'),
  cyl('bore', .58, .020, [0, 0, .80], 'graphite', 22),
  // Four frames that brace it, a damper at the foot of each.
  around(4, (a, k) => join(
    plateY('gusset' + k, [[.70, DECK], [1.42, DECK], [1.42, -.56], [.98, .52], [.74, .74], [.70, .74]], 0, .12, 'ivory', ` | rot(0,0,${a})`),
    plateY('web' + k, [[1.400, DECK + .04], [1.445, DECK + .04], [1.445, -.555], [1.000, .54], [.955, .54], [1.400, -.57]], 0, .22, 'petrol', ` | rot(0,0,${a})`),
  ), 45),
  ends((s, i) => join(
    cyl('damper' + i, .085, .34, [s * 1.12, .34, DECK + .17], 'zinc', 12),
    cyl('ram' + i, .046, .34, [s * 1.12, .34, DECK + .48], 'steel', 10),
    box('link' + i, [.46, .12, .10], [s * .96, .34, DECK + .68], 'steel'),
  )),
  // Two power cabinets at the back, cables to the coils.
  ends((s, i) => join(
    box('cabinet' + i, [.40, .30, .66], [s * .36, 1.18, DECK + .33], 'ivory', .02),
    box('cabinetTop' + i, [.44, .34, .036], [s * .36, 1.18, DECK + .68], 'petrol', .02),
    box('cabinetDoor' + i, [.32, .012, .54], [s * .36, 1.336, DECK + .33], 'zinc'),
    cyl('cable' + i, .040, .40, [s * .36, .90, DECK + .50], 'rubber', 8, 'y'),
  )),
  // The channel's frame in front.
  box('frame', [.68, .16, .42], [0, -.98, -.42], 'petrol', .02),
  box('frameLip', [.72, .18, .030], [0, -.98, -.202], 'steel', .02),
  box('framePost', [.30, .14, .20], [0, -.96, DECK + .10], 'graphite'),
);

export const parts = {
  /** The pod waiting in the tube, and the rim's bolts, a mesh of their own. */
  pod: {mesh: () => join(
    cone('podLow', .42, .38, .22, [0, 0, .91], 'ivory', 20),
    cone('podMid', .38, .24, .22, [0, 0, 1.13], 'ivory', 20),
    cone('podTip', .24, .060, .15, [0, 0, 1.315], 'petrol', 20),
    cyl('podBand', .392, .040, [0, 0, 1.00], 'port_in', 20),
    bolts('rimBolt', 12, .770, [0, 0, 1.090], .018),
  ), motion: still([0, 0, 0])},
  /** Light runs round the rim while it loads. */
  bulbs: {
    mesh: () => around(8, (a, k) => solid('bulb' + k, `cyl(.036,.050,segs=8) | move(.690,0,.030) | rot(0,0,${a})`, k % 2 ? 'lamp_warm' : 'charge_flow')),
    motion: () => ({kind: 'spin', pivot: [0, 0, 1.07], rate: 1.1}),
  },
  lamp: lamp([1.24, -.70, DECK + .012], 'z', .055),
};
