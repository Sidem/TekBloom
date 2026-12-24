// Elevator Anchor (ELEVATOR_ANCHOR, 5x5x2, x and y +-2.5, z +-1): the foundation of a tether that reaches the sky: a stepped concrete
// block with eight raking buttresses that hold a bolted steel socket. Ports open below z -.36.
// The tether starts at z 1. elevator/view.rs stacks the attachments on it: the `tether` and the `scaffold` a block high
// (stretched), the `collar` at each section's top and the `climber` car.
import {box, cyl, pipe, solid, repeat, join} from '../components.mjs';
import {ends, corners, around, ball, cone, plateY} from '../shapes.mjs';
import {skid, bolts} from '../plant.mjs';

export const block = 'ELEVATOR_ANCHOR';
export const label = 'Elevator Anchor';
export const tiers = 1;
export const budgetClass = 'rare';

const DECK = -.27;

export const body = () => join(
  skid(5, 5, -1, {deck: 'cement'}),
  cyl('step', 2.20, .16, [0, 0, DECK + .08], 'stone', 32),
  cyl('stepTop', 1.90, .14, [0, 0, DECK + .23], 'cement', 32),
  // The buttresses: concrete fins with a steel shoe and a tie rod each.
  around(8, (a, k) => join(
    plateY('fin' + k, [[.90, DECK + .28], [1.84, DECK + .28], [1.80, .16], [1.24, .84], [.90, .84]], 0, .20, 'cement', ` | rot(0,0,${a})`),
    solid('shoe' + k, `box(.16,.30,.12) | move(1.80,0,${DECK + .36}) | rot(0,0,${a})`, 'steel'),
    solid('tie' + k, `cyl(.040,1.02,segs=8) | rot(0,-39,0) | move(1.600,0,.500) | rot(0,0,${a})`, 'zinc'),
  ), 22.5),
  // The socket and its bolted collar, lit from within.
  cyl('socket', 1.02, .92, [0, 0, .44], 'petrol', 32),
  repeat(2, (k) => cyl('socketRing' + k, 1.05, .070, [0, 0, .28 + k * .28], 'steel', 32)),
  pipe('collar', 1.26, .90, .13, [0, 0, .90], 'steel', 32),
  bolts('bolt', 16, 1.17, [0, 0, .985], .036, 'zinc'),
  pipe('collarLight', 1.06, .98, .020, [0, 0, .972], 'charge', 32),
  // Service cabinets, bollards and marked kerbs beside each way in.
  corners((x, y, i) => join(
    box('cabinet' + i, [.42, .30, .52], [x * 2.02, y * 2.10, DECK + .26], 'ivory', .02),
    box('cabinetDoor' + i, [.32, .012, .40], [x * 2.02, y * 2.10 - .154, DECK + .27], 'zinc'),
    box('cabinetTop' + i, [.46, .34, .030], [x * 2.02, y * 2.10, DECK + .535], 'petrol', .02),
  )),
  ends((s, i) => ends((t, k) => join(
    cyl('bollard' + i + k, .060, .34, [t * .62, s * 2.24, DECK + .17], 'graphite', 10),
    cyl('bollardLight' + i + k, .064, .060, [t * .62, s * 2.24, DECK + .28], 'lamp_warm', 10),
  ))),
  ends((s, i) => box('kerb' + i, [1.10, .060, .020], [0, s * 2.30, DECK + .010], 'poppy')),
);

export const attachments = {
  tether: {budgetClass: 'common', mesh: () => join(
    solid('core', 'cyl(.52,1,segs=16) | move(0,0,.5)', 'graphite'),
    around(6, (a, k) => solid('strand' + k, `cyl(.13,1,segs=8) | move(.50,0,.5) | rot(0,0,${a})`, 'zinc')),
    around(6, (a, k) => solid('light' + k, `box(.040,.060,1) | move(.530,0,.5) | rot(0,0,${a})`, 'charge'), 30),
    around(4, (a, k) => join(solid('rail' + k, `cyl(.095,1,segs=8) | move(1.10,0,.5) | rot(0,0,${a})`, 'steel'), solid('web' + k, `box(.48,.050,1) | move(.82,0,.5) | rot(0,0,${a})`, 'petrol'))),
  )},
  collar: {budgetClass: 'common', mesh: () => join(
    cyl('plate', 1.60, .16, [0, 0, .010], 'ivory', 28),
    cyl('trim', 1.66, .060, [0, 0, .010], 'steel', 28),
    bolts('bolt', 12, 1.44, [0, 0, .100], .040, 'zinc'),
    around(8, (a, k) => solid('light' + k, `box(.050,.26,.080) | move(1.665,0,.010) | rot(0,0,${a})`, 'beacon')),
    around(4, (a, k) => plateY('knee' + k, [[.60, -.95], [.72, -.95], [1.50, -.10], [1.50, -.02], [.60, -.02]], 0, .080, 'petrol', ` | rot(0,0,${a})`), 45),
  )},
  scaffold: {budgetClass: 'common', mesh: () => join(
    corners((x, y, i) => solid('pole' + i, `cyl(.055,1,segs=8) | move(${x * 1.24},${y * 1.24},.5)`, 'zinc')),
    ends((s, i) => join(solid('netX' + i, `box(2.40,.024,1) | move(0,${s * 1.24},.5)`, 'glass_light'), solid('netY' + i, `box(.024,2.40,1) | move(${s * 1.24},0,.5)`, 'glass_light'))),
  )},
  /** The car, its floor at 0. */
  climber: {budgetClass: 'common', mesh: () => join(
    cyl('floor', 1.30, .24, [0, 0, .14], 'petrol', 28),
    cyl('floorLine', 1.34, .060, [0, 0, .20], 'poppy', 28),
    cyl('cabin', 1.20, .92, [0, 0, .70], 'glass', 28),
    cyl('glow', 1.21, .050, [0, 0, 1.10], 'lamp_warm', 28),
    cyl('sill', 1.26, .14, [0, 0, .33], 'ivory', 28),
    cyl('waist', 1.23, .040, [0, 0, .78], 'ivory', 28),
    around(8, (a, k) => solid('post' + k, `box(.080,.14,.90) | move(1.200,0,.74) | rot(0,0,${a})`, 'ivory')),
    cyl('eave', 1.32, .10, [0, 0, 1.22], 'ivory', 28),
    cone('roof', 1.24, .52, .34, [0, 0, 1.44], 'ivory', 28),
    cyl('drive', .54, .20, [0, 0, 1.70], 'petrol', 20),
    around(4, (a, k) => solid('wheel' + k, `cyl(.17,.14,segs=14) | rot(90,0,0) | move(1.34,0,.16) | rot(0,0,${a})`, 'graphite')),
    around(4, (a, k) => solid('truck' + k, `box(.30,.34,.22) | move(1.22,0,1.42) | rot(0,0,${a})`, 'steel')),
    ball('lampBall', .13, [0, 0, 1.86], 'beacon', 12, 8),
  )},
};
