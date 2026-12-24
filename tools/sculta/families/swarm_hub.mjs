// Swarm Hub (SWARM_HUB, 2x2x2, every axis +-1): the tower a swarm lives in: a six-sided mast with two decks of docks for small drones, a
// hangar of four doors at its foot that open and close while it works, the antenna on top. Two flights circle it. It has
// no ports.
import {box, cyl, solid, repeat, join} from '../components.mjs';
import {ends, corners, around, cone, moved, still} from '../shapes.mjs';
import {lamp} from '../props.mjs';

export const block = 'SWARM_HUB';
export const label = 'Swarm Hub';
export const tiers = 1;
export const budgetClass = 'rare';

/** A drone flying towards +y (counter to the clock) at the origin. */
const flyer = (n, rotors = true) => join(
  box(n + 'Body', [.060, .120, .034], [0, 0, 0], 'petrol'),
  ends((s, i) => solid(n + 'Arm' + i, `box(.21,.018,.012) | rot(0,0,${s * 45}) | move(0,0,.012)`, 'graphite')),
  corners((x, y, i) => cyl(n + 'Rotor' + i, rotors ? .050 : .018, .006, [x * .074, y * .074, .026], rotors ? 'zinc' : 'steel', 8)),
  box(n + 'Light', [.034, .012, .014], [0, -.062, .004], 'charge_flow'),
);

export const body = () => join(
  box('foot', [1.92, 1.92, .10], [0, 0, -.95], 'graphite', .04),
  box('slab', [1.84, 1.84, .070], [0, 0, -.865], 'cement', .04),
  corners((x, y, i) => cyl('bolt' + i, .040, .034, [x * .80, y * .80, -.815], 'zinc', 6)),
  // The hangar: a square house, dark inside, with a lit sill.
  box('hangar', [.82, .82, .58], [0, 0, -.540], 'graphite'),
  corners((x, y, i) => box('hangarPost' + i, [.13, .13, .60], [x * .385, y * .385, -.530], 'ivory', .02)),
  box('hangarRoof', [1.00, 1.00, .070], [0, 0, -.195], 'ivory', .05),
  box('hangarMark', [1.012, 1.012, .024], [0, 0, -.195], 'poppy', .055),
  // The mast and its two decks.
  cyl('mast', .17, 1.02, [0, 0, .35], 'petrol', 6),
  repeat(2, (k) => { const z = .10 + k * .44, r = .50 - k * .09; return join(
    cyl('deck' + k, r, .036, [0, 0, z], 'steel', 24),
    cyl('deckEdge' + k, r + .010, .016, [0, 0, z], 'ivory', 24),
    around(6, (a, n) => solid('knee' + k + n, `box(${(r - .18).toFixed(3)},.030,.030) | rot(0,-20,0) | move(${((r + .17) / 2 - .02).toFixed(3)},0,${z - .065}) | rot(0,0,${a})`, 'steel'), 30),
    around(3, (a, n) => moved(`rot(0,0,90) | move(${(r - .13).toFixed(3)},0,${z + .040}) | rot(0,0,${a})`, flyer('parked' + k + n, false)), k * 60 + 15),
  ); }),
  // The head: a collar, the aerials and a red light.
  cyl('head', .21, .070, [0, 0, .880], 'ivory', 18),
  cone('dome', .17, .060, .080, [0, 0, .955], 'zinc', 18),
  cyl('aerial', .012, .34, [0, 0, 1.15], 'steel', 6),
  cyl('beacon', .030, .040, [0, 0, 1.335], 'beacon', 10),
  ends((s, i) => cyl('whip' + i, .008, .26, [s * .150, 0, 1.04], 'steel', 5)),
);

const fly = (mesh, z, rate) => ({mesh: () => mesh, motion: () => ({kind: 'spin', pivot: [0, 0, z], rate})});
const on = (n, r, deg, lift) => moved(`move(${r},0,${lift}) | rot(0,0,${deg})`, flyer(n));

export const parts = {
  /** The hangar's four doors, hinged at their feet. */
  doors: {
    mesh: () => join(box('leaf', [.60, .036, .46], [0, 0, .23], 'zinc'), repeat(3, (k) => box('rib' + k, [.61, .046, .030], [0, 0, .08 + k * .15], 'steel'))),
    motion: () => ({kind: 'hinge', pivot: [0, -.440, -.810], rate: .8, amp: .16, base: .20, rest: .02, copies: 4}),
  },
  bees_low: fly(ends((s, i) => on('a' + i, .80, i * 180 + 35, s * .05)), .34, 1.15),
  bees_high: fly(ends((s, i) => on('b' + i, .62, i * 180 + 100, s * .04)), .84, -1.6),
  /** Light in the mast's seams while it works. */
  glow: {mesh: () => around(6, (a, k) => solid('seam' + k, `box(.012,.034,.92) | move(.150,0,.35) | rot(0,0,${a})`, 'charge_flow'), 30), motion: still([0, 0, 0], true)},
  lamp: lamp([.52, -.76, -.818], 'z', .050),
};
