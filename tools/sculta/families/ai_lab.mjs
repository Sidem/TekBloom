// AI Lab (AI_LAB, 2x2x2, every axis +-1): a quantum computer out of its can: gold plates hung one under another on thin rods, coiled
// lines between them, in a white frame over the control racks; a ring of light runs up and down it while it thinks.
// Ports open in all four walls below z -.36.
import {box, cyl, solid, repeat, join} from '../components.mjs';
import {ends, corners, around, tube, r4} from '../shapes.mjs';
import {lamp} from '../props.mjs';
import {bolts, skid} from '../plant.mjs';

export const block = 'AI_LAB';
export const label = 'AI Lab';
export const tiers = 1;
export const budgetClass = 'rare';

const DECK = -.27, TOP = 1.06;
/** The plates from the top down: [z, radius]. */
const PLATES = [[.90, .40], [.66, .36], [.42, .32], [.20, .27], [.02, .22]];

export const body = () => join(
  skid(2, 2, -1, {deck: 'cement'}),
  // The frame and its head with the cooler on top.
  corners((x, y, i) => box('post' + i, [.075, .075, TOP - DECK], [x * .62, y * .62, r4((TOP + DECK) / 2)], 'ivory')),
  box('head', [1.40, 1.40, .11], [0, 0, TOP + .035], 'ivory', .05),
  box('headMark', [1.415, 1.415, .030], [0, 0, TOP + .030], 'poppy', .055),
  ends((s, i) => join(box('tieX' + i, [1.20, .040, .050], [0, s * .62, DECK + .10], 'steel'), box('tieY' + i, [.040, 1.20, .050], [s * .62, 0, DECK + .10], 'steel'))),
  cyl('cooler', .24, .20, [0, 0, TOP + .19], 'zinc', 20),
  cyl('coolerFlange', .30, .040, [0, 0, TOP + .11], 'steel', 20),
  bolts('coolerBolt', 8, .268, [0, 0, TOP + .140], .016),
  ends((s, i) => tube('line' + i, [[s * .14, 0, TOP + .28], [s * .14, 0, TOP + .38], [s * .52, 0, TOP + .38], [s * .52, 0, TOP + .08]], .026, 'zinc', 8)),
  // Racks of control electronics at the back corners, the desk in front.
  ends((s, i) => join(
    box('rack' + i, [.28, .30, .74], [s * .80, .78, DECK + .37], 'petrol'),
    repeat(5, (k) => box('unit' + i + k, [.24, .012, .090], [s * .80, .624, DECK + .13 + k * .125], k % 2 ? 'graphite' : 'zinc')),
    repeat(5, (k) => box('led' + i + k, [.060, .014, .016], [s * .80 + .06, .618, DECK + .13 + k * .125], 'charge')),
  )),
  box('desk', [.62, .24, .26], [0, -.80, DECK + .13], 'ivory', .02),
  solid('screen', `box(.46,.024,.20) | rot(-24,0,0) | move(0,-.79,${DECK + .36})`, 'graphite'),
  solid('screenLight', `box(.41,.026,.155) | rot(-24,0,0) | move(0,-.794,${DECK + .362})`, 'charge'),
);

export const parts = {
  /** The chandelier: plates, rods, coils and the chip at its foot. It hangs a hair off still. */
  mind: {
    mesh: () => join(
      PLATES.map(([z, r], k) => join(
        cyl('plate' + k, r, .030, [0, 0, z], 'gold', 24),
        cyl('plateEdge' + k, r + .006, .010, [0, 0, z], 'copper', 24),
      )),
      PLATES.slice(1).map(([z, r], k) => join(
        around(6, (a, n) => { const t = (a * Math.PI) / 180; return cyl('rod' + k + n, .011, r4(PLATES[k][0] - z), [r4((r - .035) * Math.cos(t)), r4((r - .035) * Math.sin(t)), r4((PLATES[k][0] + z) / 2)], 'gold', 6); }, k * 30),
        around(4, (a, n) => { const t = (a * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t), R = r - .12, d = PLATES[k][0] - z; return tube('coil' + k + n, [[R * c, R * s, z], [(R + .035) * c, (R + .035) * s, z + d * .35], [(R - .030) * c, (R - .030) * s, z + d * .65], [R * c, R * s, z + d]], .009, 'copper', 5); }, 15 + k * 45),
      )),
      cyl('can', .10, .16, [0, 0, -.070], 'copper', 16),
      cyl('canFoot', .112, .024, [0, 0, -.155], 'gold', 16),
    ),
    motion: () => ({kind: 'slide', pivot: [0, 0, .06], axis: [0, 0, 1], rate: 1.7, amp: .006}),
  },
  /** The ring of light that reads it. */
  halo: {
    mesh: () => join(solid('ring', 'pipe(.500,.470,.026,segs=28)', 'charge_flow'), ends((s, i) => box('shoe' + i, [.10, .050, .050], [s * .530, 0, 0], 'steel'))),
    motion: () => ({kind: 'slide', pivot: [0, 0, .50], axis: [0, 0, 1], rate: 1.1, amp: .40, live: true}),
  },
  lamp: lamp([.72, -.80, DECK + .012], 'z', .044),
};
