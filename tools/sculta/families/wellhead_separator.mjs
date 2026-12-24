// Wellhead Separator (WELLHEAD_SEPARATOR, 2x3x3, x +-1, y +-1.5, z +-1.5): a horizontal separator on its saddles, a line of sight
// glasses along each side through which the oil sloshes, the gas dome with its relief valve on top; the well's own valve
// and choke stand before it. Ports open in the base below z -.86.
import {box, cyl, solid, repeat, join} from '../components.mjs';
import {ends, cone, tube} from '../shapes.mjs';
import {handwheel, lamp} from '../props.mjs';
import {bolts, drum, ladder, skid} from '../plant.mjs';

export const block = 'WELLHEAD_SEPARATOR';
export const label = 'Wellhead Separator';
export const tiers = 1;
export const budgetClass = 'rare';

const DECK = -.77, Y = .42, Z = .00, R = .50;

export const body = () => join(
  skid(2, 3, -1.5),
  drum('vessel', [0, Y, Z], R, 1.46, 'ivory', {axis: 'y', hoop: 'steel', seg: 24}),
  cyl('mark', R + .008, .090, [0, Y - .62, Z], 'poppy', 24, 'y'),
  ends((s, i) => join(
    box('saddle' + i, [.86, .16, .44], [0, Y + s * .46, DECK + .22], 'petrol'),
    box('saddleFoot' + i, [.98, .24, .050], [0, Y + s * .46, DECK + .025], 'steel'),
  )),
  // The sight glasses at the liquid's line.
  ends((s, i) => repeat(3, (k) => join(
    solid('rim' + i + k, `pipe(.115,.082,.060,segs=12) | rot(0,90,0) | move(${s * .490},${Y - .30 + k * .30},${Z + .04})`, 'steel'),
    solid('pane' + i + k, `cyl(.088,.030,segs=12) | rot(0,90,0) | move(${s * .485},${Y - .30 + k * .30},${Z + .04})`, 'glass'),
  ))),
  // The gas dome with its bolted lid, and the line that leaves it.
  cyl('dome', .19, .22, [0, Y, .56], 'ivory', 18),
  cyl('domeLid', .235, .045, [0, Y, .675], 'steel', 18),
  bolts('domeBolt', 8, .200, [0, Y, .706], .020),
  tube('gas', [[0, Y + .17, .58], [0, 1.32, .58], [0, 1.32, DECK]], .048, 'zinc', 8),
  ladder('ladder', [-.58, Y + .56], DECK, .50, 'y', 'steel', .20),
  // The well's valve and choke in front.
  cyl('casing', .20, .12, [0, -.94, DECK + .06], 'petrol', 16),
  cyl('casingFlange', .26, .050, [0, -.94, DECK + .14], 'steel', 16),
  bolts('casingBolt', 8, .22, [0, -.94, DECK + .172], .020),
  cyl('stem', .095, .46, [0, -.94, -.40], 'zinc', 14),
  box('valve', [.25, .25, .27], [0, -.94, -.24], 'petrol', .05),
  ends((s, i) => cyl('valveFlange' + i, .165, .040, [0, -.94, -.24 + s * .155], 'steel', 16)),
  cyl('wheelStem', .026, .18, [0, -1.13, -.24], 'zinc', 8, 'y'),
  handwheel('wheel', [0, -1.21, -.24], .14, 'poppy', 'y', 18),
  tube('inlet', [[0, -.94, -.12], [0, -.94, .16], [0, -.40, .16]], .070, 'zinc', 10),
  cyl('inletFlange', .115, .040, [0, -.50, .16], 'steel', 14, 'y'),
  // The control panel.
  box('panelPost', [.060, .060, .34], [.62, -1.06, DECK + .17], 'steel'),
  solid('panelBox', 'box(.36,.24,.060) | rot(32,0,0) | move(.62,-1.07,-.40)', 'ivory'),
  solid('screen', 'box(.20,.12,.066) | rot(32,0,0) | move(.62,-1.07,-.40)', 'glass'),
);

export const parts = {
  /** The oil's level behind the windows, sloshing. */
  oil: {
    mesh: () => ends((s, i) => repeat(3, (k) => box('oil' + i + k, [.030, .115, .060], [s * .497, -.30 + k * .30, -.040 - .004 * k], 'grain'))),
    motion: () => ({kind: 'slide', pivot: [0, Y, Z + .04], axis: [0, 0, 1], rate: 2.2, amp: .018}),
  },
  /** The relief valve's cap lifts on its spring. */
  relief: {
    mesh: () => join(cyl('stem', .030, .16, [0, 0, 0], 'zinc', 8), cone('cap', .075, .040, .070, [0, 0, .10], 'poppy', 12)),
    motion: () => ({kind: 'slide', pivot: [0, Y, .745], axis: [0, 0, 1], rate: 11, amp: .020}),
  },
  lamp: lamp([.80, -1.32, DECK + .012], 'z', .045),
};
