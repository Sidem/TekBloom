// Landing Pad (LANDING_PAD, 3x3x1, x and y +-1.5, z +-.5): a painted steel deck for falling pods over a low house: a target of rings and a
// cross, a slotted grate in the middle, lights at its edge and a ring of them that runs while it waits. Its ports open in
// all four walls (jambs to z .14, a lamp at .155), so the house keeps to +-1.45 there; the channel's colour shows on the
// front edge.
import {box, cyl, solid, repeat, join} from '../components.mjs';
import {ends, corners, around, cone} from '../shapes.mjs';
import {lamp} from '../props.mjs';

export const block = 'LANDING_PAD';
export const label = 'Landing Pad';
export const tiers = 1;
export const budgetClass = 'common';

export const body = () => join(
  box('foot', [2.92, 2.92, .10], [0, 0, -.45], 'graphite', .04),
  box('house', [2.84, 2.84, .56], [0, 0, -.13], 'petrol'),
  corners((x, y, i) => box('post' + i, [.13, .13, .56], [x * 1.385, y * 1.385, -.12], 'ivory', .02)),
  box('deckLine', [2.94, 2.94, .022], [0, 0, .168], 'steel', .05),
  box('deck', [2.97, 2.97, .046], [0, 0, .197], 'ivory', .06),
  // The target: a dark field, its rings and cross.
  cyl('field', 1.20, .020, [0, 0, .224], 'graphite', 36),
  solid('ringOut', 'pipe(1.20,1.12,.030,segs=36) | move(0,0,.224)', 'poppy'),
  solid('ringIn', 'pipe(.60,.54,.030,segs=28) | move(0,0,.224)', 'ivory'),
  around(4, (a, k) => solid('bar' + k, `box(.36,.070,.028) | move(.86,0,.224) | rot(0,0,${a})`, 'ivory')),
  // The grate that takes the blast.
  cyl('pit', .40, .024, [0, 0, .228], 'steel', 24),
  repeat(7, (k) => { const y = -.27 + k * .09; return box('slot' + k, [+(2 * Math.sqrt(.36 * .36 - y * y)).toFixed(3), .034, .012], [0, y, .238], 'graphite'); }),
  // Hinged clamps at the edge that take hold of a pod's feet.
  around(4, (a, k) => solid('clamp' + k, `box(.18,.14,.050) | move(.94,0,.250) | rot(0,0,${a})`, 'steel'), 45),
  corners((x, y, i) => (x > 0 && y < 0 ? null : join(
    cyl('lightFoot' + i, .070, .030, [x * 1.28, y * 1.28, .232], 'steel', 12),
    cone('light' + i, .050, .034, .070, [x * 1.28, y * 1.28, .280], 'lamp_warm', 12),
  ))),
  ends((s, i) => box('tie' + i, [.10, .040, .030], [s * 1.28, .36, .232], 'steel')),
  // Where the channel's colour sits.
  box('plate', [.64, .24, .040], [0, -1.33, .235], 'petrol'),
);

export const parts = {
  /** Lights that run round the target. */
  guide: {
    mesh: () => around(12, (a, n) => solid('light' + n, `box(.045,.11,.014) | move(${n % 3 ? .720 : 1.050},0,0) | rot(0,0,${a})`, n % 3 ? 'lamp_warm' : 'charge_flow')),
    motion: () => ({kind: 'spin', pivot: [0, 0, .246], rate: .9}),
  },
  lamp: lamp([1.28, -1.28, .222], 'z', .050),
};
