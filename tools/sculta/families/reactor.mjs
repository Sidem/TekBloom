// Nuclear Reactor (REACTOR, 3x3x3, every axis +-1.5): a containment building in little: a buttressed concrete drum under a steel
// dome, a round window on the glowing pool, the control drives working up and down on its crown, an airlock on the right
// and the coolant pump and tank in front. Ports open in the base below z -.86.
import {box, cyl, solid, repeat, join} from '../components.mjs';
import {ends, around, cone, tube, still} from '../shapes.mjs';
import {handwheel, lamp} from '../props.mjs';
import {bolts, gallery, motor, skid} from '../plant.mjs';

export const block = 'REACTOR';
export const label = 'Nuclear Reactor';
export const tiers = 1;
export const budgetClass = 'rare';

const DECK = -.77, Y = .14, R = 1.06;
/** The dome's outline, [z, r]. */
const DOME = [[.10, 1.05], [.36, .96], [.58, .78], [.74, .55], [.84, .38]];

export const body = () => join(
  skid(3, 3, -1.5, {deck: 'cement'}),
  cyl('plinth', R + .12, .10, [0, Y, DECK + .05], 'stone', 32),
  cyl('drum', R, .80, [0, Y, DECK + .45], 'cement', 32),
  // Buttresses, none where the window and the airlock are.
  around(8, (a, k) => k === 6 || k === 0 ? null : solid('rib' + k, `box(.10,.20,.84) | move(${R + .030},0,${DECK + .44}) | rot(0,0,${a}) | move(0,${Y},0)`, 'stone')),
  cyl('girder', R + .050, .13, [0, Y, .055], 'ivory', 32),
  cyl('girderMark', R + .058, .036, [0, Y, .055], 'poppy', 32),
  DOME.slice(1).map(([z, r], k) => cone('dome' + k, DOME[k][1], r, z - DOME[k][0], [0, Y, (z + DOME[k][0]) / 2], 'zinc', 32)),
  // The crown the control drives stand in.
  cyl('crown', .36, .22, [0, Y, .93], 'ivory', 20),
  cyl('crownPlate', .40, .040, [0, Y, 1.050], 'steel', 20),
  // The window on the pool.
  box('windowBox', [.84, .30, .84], [0, Y - 1.00, -.20 - .15], 'ivory', .04),
  solid('frame', `pipe(.34,.250,.12,segs=24) | rot(90,0,0) | move(0,${Y - 1.17},-.20)`, 'steel'),
  solid('well', `cyl(.255,.10,segs=24) | rot(90,0,0) | move(0,${Y - 1.13},-.20)`, 'graphite'),
  // The airlock.
  cyl('lock', .25, .38, [R + .10, Y, -.42], 'ivory', 18, 'x'),
  cyl('lockRing', .29, .050, [R + .27, Y, -.42], 'steel', 18, 'x'),
  cyl('lockDoor', .20, .040, [R + .31, Y, -.42], 'petrol', 16, 'x'),
  handwheel('lockWheel', [R + .36, Y, -.42], .10, 'poppy', 'x', 14),
  box('lockStep', [.36, .44, .060], [R + .20, Y, DECK + .03], 'steel'),
  // The coolant loop: pump on the left, tank on the right.
  cyl('volute', .20, .20, [-1.10, -1.06, DECK + .16], 'ivory', 18),
  cyl('voluteFoot', .16, .060, [-1.10, -1.06, DECK + .03], 'graphite', 16),
  motor('pump', [-1.10, -1.06, DECK + .47], .135, .42, 'z', 'petrol', 16),
  tube('hot', [[-1.10, -.88, DECK + .20], [-1.10, -.52, DECK + .20], [-.86, -.34, DECK + .20]], .070, 'poppy', 8),
  tube('cool', [[-.92, -1.06, DECK + .16], [-.62, -1.06, DECK + .16], [-.62, -.70, DECK + .16]], .070, 'zinc', 8),
  cyl('tankFoot', .22, .060, [1.10, -1.06, DECK + .03], 'graphite', 18),
  cyl('tank', .20, .66, [1.10, -1.06, DECK + .39], 'ivory', 18),
  cone('tankHead', .20, .09, .080, [1.10, -1.06, DECK + .76], 'ivory', 18),
  repeat(2, (k) => cyl('tankBand' + k, .207, .030, [1.10, -1.06, DECK + .24 + k * .32], 'steel', 18)),
  tube('fill', [[.92, -1.06, DECK + .16], [.62, -1.06, DECK + .16], [.62, -.70, DECK + .16]], .050, 'zinc', 8),
);

const stem = (i, x, y) => join(cyl('drive' + i, .050, .34, [x, y, -.02], 'zinc', 10), cyl('tip' + i, .066, .070, [x, y, .18], 'steel', 10));
export const parts = {
  /** The pool's light behind the window and round the crown's foot, on while it gives power. */
  pool: {
    mesh: () => join(
      cyl('eye', .245, .020, [0, -1.185, -.07], 'charge_flow', 20, 'y'),
      solid('halo', 'pipe(.430,.36,.030,segs=28) | move(0,0,.985)', 'charge_flow'),
    ),
    motion: still([0, Y, -.13], true),
  },
  /** The control drives work up and down in turn. */
  rods_a: {mesh: () => ends((s, i) => stem(i, s * .15, 0)), motion: () => ({kind: 'slide', pivot: [0, Y, 1.18], axis: [0, 0, 1], rate: 1.6, amp: .050})},
  rods_b: {mesh: () => ends((s, i) => stem(i, 0, s * .15)), motion: () => ({kind: 'slide', pivot: [0, Y, 1.18], axis: [0, 0, 1], rate: -1.3, amp: .050, rest: .05})},
  /** The dome's seams and the crown's bolts, a mesh of their own. */
  seams: {mesh: () => join(bolts('crownBolt', 10, .355, [0, Y, 1.080], .022), around(8, (a, k) => DOME.slice(1, 4).map(([z, r], n) => {
    const [z0, r0] = DOME[n], len = Math.hypot(z - z0, r0 - r), lean = (Math.atan2(r0 - r, z - z0) * 180) / Math.PI;
    return solid('seam' + k + n, `box(.022,.040,${(len + .010).toFixed(4)}) | rot(0,${(-lean).toFixed(2)},0) | move(${((r + r0) / 2).toFixed(4)},0,${((z + z0) / 2).toFixed(4)}) | rot(0,0,${a}) | move(0,${Y},0)`, 'steel');
  }), 22.5)), motion: still([0, 0, 0])},
  walk: {mesh: () => gallery('walk', [0, Y, .125], R + .01, R + .20, 'steel', 'zinc', 16, 32), motion: still([0, 0, 0])},
  lamp: lamp([0, -1.32, DECK + .012], 'z', .050),
};
