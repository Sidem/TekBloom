// Launch Site (LAUNCH_SITE, 7x7x6, x and y +-3.5, z +-3, its tower far above): an orbital launch pad for a fully reusable rocket: the round
// launch table on six legs over a steel deflector, a lattice tower with a pair of catch arms and the arm that fuels the
// ship, a tank farm and the control house. Ports open in the front and back walls below z -2.36.
// The `rocket` stands on the table at (0, 0, -2.0), its foot at 0: a booster with 33 engines and grid fins, on it a ship with
// four flaps and a black heat shield, 14.6 tall in all, which process/rocket.rs lifts and lights.
import {box, cyl, solid, repeat, join} from '../components.mjs';
import {ends, corners, around, cone, rake, rod, tube, still, r4} from '../shapes.mjs';
import {ladder, skid} from '../plant.mjs';
import {lamp} from '../props.mjs';

export const block = 'LAUNCH_SITE';
export const label = 'Launch Site';
export const tiers = 1;
export const budgetClass = 'rare';

const DECK = -2.27, X = -2.62, Y = .40, FLOORS = 7, STOREY = 2.0, W = .44, TOP = DECK + .30 + FLOORS * STOREY;

export const body = () => join(
  skid(7, 7, -3, {deck: 'cement'}),
  // The deflector plate and the launch table on its six legs.
  cyl('plate', 1.75, .030, [0, 0, DECK + .010], 'steel', 32),
  cyl('plateDark', 1.15, .036, [0, 0, DECK + .012], 'graphite', 28),
  solid('plateMark', `pipe(1.70,1.63,.040,segs=32) | move(0,0,${DECK + .010})`, 'poppy'),
  solid('table', 'pipe(1.02,.665,.17,segs=30) | move(0,0,-2.095)', 'petrol'),
  solid('tableLip', 'pipe(1.05,.650,.030,segs=30) | move(0,0,-2.015)', 'steel'),
  around(6, (a, k) => solid('leg' + k, `box(.17,.17,.16) | move(.86,0,${DECK + .08}) | rot(0,0,${a})`, 'ivory'), 30),
  around(6, (a, k) => solid('clamp' + k, `box(.16,.12,.11) | move(.74,0,-1.955) | rot(0,0,${a})`, 'zinc')),
  // The booster's fuel hood on the table, its lines across the pad.
  box('hood', [.30, .34, .34], [-.98, .26, -1.94], 'ivory', .03),
  ends((s, i) => tube('feedPad' + i, [[-1.06, .26 + s * .08, -2.06], [-1.70, .60 + s * .08, DECK + .06], [-1.70, 1.60 + s * .10, DECK + .06], [1.10, 1.94 + s * .10, DECK + .06]], .050, 'zinc', 8)),
  // The control house at the front right.
  box('house', [1.60, 1.16, .56], [2.36, -2.40, DECK + .28], 'ivory', .03),
  box('housePane', [1.62, 1.18, .18], [2.36, -2.40, DECK + .36], 'glass', .03),
  repeat(5, (k) => box('housePost' + k, [.060, 1.20, .20], [1.66 + k * .35, -2.40, DECK + .36], 'ivory')),
  box('houseRoof', [1.74, 1.30, .060], [2.36, -2.40, DECK + .59], 'petrol', .04),
  box('houseDoor', [.24, .020, .40], [2.02, -2.990, DECK + .20], 'zinc'),
  cyl('aerial', .018, .90, [2.86, -2.10, DECK + 1.05], 'steel', 6),
  solid('dish', `cone(.05,.20,.09,segs=14) | rot(52,0,0) | move(2.20,-2.40,${DECK + .80})`, 'zinc'),
  cyl('dishFoot', .030, .18, [2.20, -2.38, DECK + .70], 'steel', 8),
  // Two floodlight masts.
  [[2.95, .10], [-.60, -2.95]].map(([x, y], k) => join(
    cyl('flood' + k, .040, 2.60, [x, y, DECK + 1.30], 'steel', 8),
    box('floodBar' + k, [.50, .060, .060], [x, y, DECK + 2.60], 'steel'),
    ends((s, i) => box('floodLight' + k + i, [.18, .080, .13], [x + s * .15, y - .045, DECK + 2.61], 'lamp_warm')),
  )),
);

const RADIUS = .60, STAGE = 8.62, NOSE = 12.30;
/** The ship's nose above its barrel: [height, radius]. */
const OGIVE = [[NOSE, .600], [12.95, .572], [13.55, .475], [14.10, .305], [14.45, .135], [14.60, .025]];
/** Where the heat shield looks, in degrees: to the back right, away from the tower; the flaps stand at its two edges. */
const LEE = 215;
/** A stretch of the shield: a shell a little over the hull's radius, its lee half cut off. */
const shield = (n, z0, z1, r0, r1, grow = .008) => solid(n,
  `cone(${r4(r0 + grow)},${r4(r1 + grow)},${r4(z1 - z0)},segs=24) | cut(box(1.4,1.5,${r4(z1 - z0 + .1)}) | move(.70,0,0)) | rot(0,0,${LEE}) | move(0,0,${r4((z0 + z1) / 2)})`, 'graphite');
const flap = (n, points, a, mat, thick) => solid(n, `extrude2d([${points.map((p) => `(${p})`).join(',')}],${-thick / 2},${thick / 2}) | rot(90,0,0) | rot(0,0,${a})`, mat);

export const attachments = {
  rocket: {budgetClass: 'rare', mesh: () => join(
    // The booster's engines: three in the middle, ten, and twenty round the rim.
    [[3, .085, 0], [10, .270, 0], [20, .490, 9]].map(([n, R, from], ring) => around(n, (a, k) => { const t = (a * Math.PI) / 180; return cone('bell' + ring + '_' + k, .058, .028, .24, [R * Math.cos(t), R * Math.sin(t), .14], 'steel', 6); }, from)),
    cyl('aft', .575, .20, [0, 0, .32], 'graphite', 24),
    cyl('booster', RADIUS, 7.92, [0, 0, 4.34], 'zinc', 28),
    // Its chines, the welds, a painted band, the ring the ship's engines vent through.
    around(4, (a, k) => solid('chine' + k, `box(.075,.16,2.90) | move(.625,0,1.90) | rot(0,0,${a})`, 'steel'), 45),
    repeat(3, (k) => cyl('weld' + k, RADIUS + .004, .028, [0, 0, 1.90 + k * 2.10], 'steel', 28)),
    cyl('mark', RADIUS + .006, .11, [0, 0, 8.06], 'poppy', 28),
    cyl('vent', .555, .34, [0, 0, 8.46], 'graphite', 24),
    around(10, (a, k) => solid('strut' + k, `box(.040,.070,.33) | move(.570,0,8.46) | rot(0,0,${a})`, 'zinc')),
    // Four grid fins: a frame with a lattice in it.
    around(4, (a, k) => join(
      solid('fin' + k, `box(.42,.050,.40) | move(.83,0,7.70) | rot(0,0,${a})`, 'graphite'),
      repeat(3, (n) => solid('finV' + k + n, `box(.022,.066,.42) | move(${r4(.725 + n * .105)},0,7.70) | rot(0,0,${a})`, 'steel')),
      repeat(3, (n) => solid('finH' + k + n, `box(.42,.066,.022) | move(.83,0,${r4(7.60 + n * .100)}) | rot(0,0,${a})`, 'steel')),
    ), 30),
    // The ship: a steel barrel and nose, its windward half in black tiles.
    cyl('ship', RADIUS, NOSE - STAGE, [0, 0, (NOSE + STAGE) / 2], 'zinc', 28),
    cyl('shipWeld', RADIUS + .004, .028, [0, 0, 10.90], 'steel', 28),
    OGIVE.slice(1).map(([z, r], k) => cone('nose' + k, OGIVE[k][1], r, z - OGIVE[k][0], [0, 0, (z + OGIVE[k][0]) / 2], 'zinc', 24)),
    shield('tiles', STAGE + .02, NOSE, RADIUS, RADIUS),
    OGIVE.slice(1, 5).map(([z, r], k) => shield('tilesNose' + k, OGIVE[k][0], z, OGIVE[k][1], r)),
    // Flaps: two broad ones aft, two small ones by the nose, black to windward.
    ends((s, i) => join(
      flap('aftFlap' + i, [[.57, 8.72], [1.06, 8.82], [1.06, 9.62], [.84, 10.30], [.57, 10.55]], LEE + s * 90, 'graphite', .085),
      flap('foreFlap' + i, [[.55, 12.36], [.90, 12.46], [.90, 12.84], [.66, 13.42], [.44, 13.55]], LEE + s * 90, 'graphite', .070),
    )),
    // The payload door in the lee side.
    solid('door', `box(.030,.46,.62) | move(.590,0,11.55) | rot(0,0,${LEE})`, 'steel'),
  )},
};

const LAMPS = [0, 1, 2, 3];
export const parts = {
  /** The tank farm, a mesh of its own. */
  fuel: {mesh: () => join(
    [[2.62, 2.62, .46, 1.90], [2.62, 1.52, .46, 1.90], [1.52, 2.62, .46, 1.90]].map(([x, y, r, h], k) => join(
      cyl('tankFoot' + k, r + .05, .10, [x, y, DECK + .05], 'graphite', 22),
      cyl('tank' + k, r, h, [x, y, DECK + h / 2 + .08], 'ivory', 22),
      cone('tankHead' + k, r, r * .45, .20, [x, y, DECK + h + .18], 'ivory', 22),
      cyl('tankCap' + k, .080, .14, [x, y, DECK + h + .33], 'steel', 10),
      cyl('tankMark' + k, r + .007, .11, [x, y, DECK + h - .24], k ? 'steel' : 'poppy', 22),
      ladder('tankLadder' + k, [x, y - r - .035], DECK, DECK + h + .10, 'x', 'steel', .24),
    )),
    tube('header', [[2.62, 2.06, DECK + .30], [2.06, 2.06, DECK + .30], [1.30, 1.94, DECK + .06]], .070, 'zinc', 8),
    box('pump', [.34, .30, .28], [2.06, 2.06, DECK + .24], 'petrol', .02),
  ), motion: still([0, 0, 0])},
  /** The tower: four columns, a frame at each floor, cross braces in every face. */
  tower: {mesh: () => join(
    corners((x, y, i) => box('column' + i, [.13, .13, r4(TOP - DECK)], [X + x * W, Y + y * W, r4((TOP + DECK) / 2)], 'steel')),
    repeat(FLOORS + 1, (k) => { const z = r4(DECK + .30 + k * STOREY); return join(
      ends((s, i) => box('girtX' + k + i, [2 * W, .080, .10], [X, Y + s * W, z], 'steel')),
      ends((s, i) => box('girtY' + k + i, [.080, 2 * W, .10], [X + s * W, Y, z], 'steel')),
      k ? box('floor' + k, [2 * W - .1, 2 * W - .1, .030], [X, Y, z], 'graphite') : null,
    ); }),
    repeat(FLOORS, (k) => { const a = DECK + .34 + k * STOREY, b = a + STOREY - .08; return ends((s, i) => join(
      rod('braceX' + k + i, [X - W, Y + s * W, k % 2 ? a : b], [X + W, Y + s * W, k % 2 ? b : a], .030, 'zinc', 5),
      rod('braceY' + k + i, [X + s * W, Y - W, k % 2 ? b : a], [X + s * W, Y + W, k % 2 ? a : b], .030, 'zinc', 5),
    )); }),
    // The head: a machine room, its pulleys, the lightning rod.
    box('head', [1.14, 1.14, .46], [X, Y, TOP + .28], 'ivory', .04),
    box('headMark', [1.155, 1.155, .090], [X, Y, TOP + .40], 'poppy', .045),
    box('headRoof', [1.24, 1.24, .060], [X, Y, TOP + .54], 'petrol', .04),
    cyl('rodMast', .030, 1.30, [X, Y, TOP + 1.20], 'steel', 8),
    LAMPS.map((k) => cyl('warn' + k, .055, .090, [X + (k % 2 ? .5 : -.5), Y + (k > 1 ? .5 : -.5), TOP + .61], 'beacon', 8)),
    // The arm that fuels the ship.
    box('fuelArm', [1.36, .24, .26], [X + 1.12, Y - .26, DECK + 9.32], 'ivory'),
    box('fuelRoot', [.20, .70, .60], [X + .52, Y - .10, DECK + 9.32], 'petrol'),
    rod('fuelStay', [X + .50, Y - .10, DECK + 10.30], [X + 1.60, Y - .26, DECK + 9.45], .030, 'steel', 6),
    ends((s, i) => tube('fuelHose' + i, [[X + .50, Y - .26 + s * .07, DECK + 8.80], [X + 1.10, Y - .26 + s * .07, DECK + 8.98], [X + 1.92, Y - .30 + s * .07, DECK + 9.24]], .034, 'rubber', 6)),
  ), motion: still([0, 0, 0])},
  /** The catch arms on their carriage, a mesh of their own: they hold the booster under its grid fins. */
  arms: {mesh: () => join(
    ends((s, i) => box('carriageX' + i, [1.10, .10, .90], [X, Y + s * .56, DECK + 7.50], 'petrol')),
    box('carriage', [.12, 1.22, .90], [X + .56, Y, DECK + 7.50], 'petrol'),
    ends((s, i) => { const y0 = Y + s * .42, y1 = s * .76, z = DECK + 7.50; return join(
      cyl('hinge' + i, .11, .84, [X + .70, y0, z], 'steel', 12),
      // Each arm: two chords, posts and diagonals between them.
      repeat(2, (k) => rake('reach' + i + k, [X + .70, y0, z - .30 + k * .60], [X + 1.50, y1, z - .299 + k * .60], .12, 'steel')),
      repeat(2, (k) => box('chord' + i + k, [2.30, .12, .12], [X + 2.60, y1, r4(z - .30 + k * .60)], 'steel')),
      repeat(6, (k) => box('post' + i + k, [.070, .080, .56], [r4(X + 1.50 + k * .44), y1, z], 'steel')),
      repeat(5, (k) => rod('web' + i + k, [r4(X + 1.50 + k * .44), y1, z + (k % 2 ? .28 : -.28)], [r4(X + 1.94 + k * .44), y1, z + (k % 2 ? -.28 : .28)], .026, 'zinc', 5)),
      box('rail' + i, [1.90, .060, .060], [X + 2.62, r4(y1 - s * .075), z + .39], 'zinc'),
      box('tip' + i, [.10, .130, .73], [X + 3.79, y1, z], 'poppy'),
    ); }),
  ), motion: still([0, 0, 0])},
  /** The lift rides up the tower's front. */
  lift: {
    mesh: () => join(box('car', [.44, .30, .56], [0, 0, 0], 'ivory'), box('carPane', [.36, .31, .26], [0, 0, .08], 'lamp_warm'), box('carRoof', [.48, .34, .040], [0, 0, .30], 'petrol')),
    motion: () => ({kind: 'slide', pivot: [X, Y - W - .24, DECK + 7.2], axis: [0, 0, 1], rate: .30, amp: 6.2, rest: -6.2}),
  },
  lamp: lamp([3.10, -3.20, DECK + .012], 'z', .10),
};
