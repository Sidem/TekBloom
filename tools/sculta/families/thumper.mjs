// Seismic Thumper Mk1-Mk3 (THUMPER, 2x2x2, every axis +-1): three ways to hit the ground. Mk1 a drop weight in a braced derrick with a
// paper recorder; Mk2 a hydraulic press between four columns, its cylinder and oil bottles on the bridge; Mk3 a stack of
// coils in four gusset frames that throw a floating bolt.
// factory/process/thumper.rs lifts the `hammer` by up to .48 (its origin is its foot, which rests on the anvil at z -.74),
// keeps the `lamp` in the machine's own place and widens the flat `ring` (radius 1, z 0) after a blow. The banded plinth
// up to z -.84 is the engine's.
import {box, cyl, pipe, solid, repeat, join} from '../components.mjs';
import {ends, corners, around, rake, rod, tube, plateY, cone, r4} from '../shapes.mjs';
import {bolts, motor} from '../plant.mjs';

export const block = 'THUMPER';
export const label = 'Seismic Thumper';
export const tiers = 3;
export const budgetClass = 'common';

/** The anvil every hammer lands on. */
const anvil = () => join(
  cyl('anvil', .52, .115, [0, 0, -.7975], 'graphite', 20),
  cyl('anvilRing', .60, .060, [0, 0, -.815], 'steel', 20),
);
/** An ear to the ground: a geophone on its spike, `z` its foot. */
const geophone = (n, x, y, z) => join(
  cyl(n + 'Case', .070, .16, [x, y, z + .08], 'ivory', 12),
  cyl(n + 'Band', .074, .030, [x, y, z + .10], 'poppy', 12),
  cyl(n + 'Top', .040, .040, [x, y, z + .18], 'graphite', 8),
);
/** Half the derrick's width at height `z`. */
const half = (z) => r4(.84 - (.50 * (z + .84)) / 1.86);

const bodies = [
  () => join(
    anvil(),
    // The derrick: four raked legs, two rounds of girts, cross braces, the crown block.
    corners((x, y, i) => rake('leg' + i, [x * half(-.84), y * half(-.84), -.84], [x * half(1.02), y * half(1.02), 1.02], .11, 'petrol', .090)),
    corners((x, y, i) => box('shoe' + i, [.24, .24, .060], [x * .840, y * .840, -.810], 'steel')),
    [-.30, .40].map((z, k) => ends((s, i) => join(
      box('girtX' + k + i, [r4(2 * half(z)), .050, .070], [0, s * half(z), z], 'steel'),
      box('girtY' + k + i, [.050, r4(2 * half(z)), .070], [s * half(z), 0, z], 'steel'),
    ))),
    ends((s, i) => ends((t, k) => join(
      rod('braceX' + i + k, [t * half(-.30), s * half(-.30), -.30], [-t * half(.40), s * half(.40), .40], .016, 'zinc', 5),
      rod('braceY' + i + k, [s * half(-.30), t * half(-.30), -.30], [s * half(.40), -t * half(.40), .40], .016, 'zinc', 5),
    ))),
    box('crown', [.96, .96, .12], [0, 0, 1.080], 'ivory', .03),
    box('crownLine', [.98, .98, .040], [0, 0, 1.060], 'tier', .035),
    pipe('guide', .200, .125, .14, [0, 0, 1.210], 'steel', 18),
    motor('winch', [0, .33, 1.24], .090, .34, 'x', 'petrol'),
    // The recorder on the right: a box with a drum of paper and its trace.
    box('desk', [.24, .62, .54], [.83, 0, -.570], 'ivory', .02),
    box('deskLid', [.27, .66, .030], [.83, 0, -.285], 'petrol', .02),
    cyl('chart', .090, .46, [.83, 0, -.180], 'glass_light', 16, 'y'),
    ends((s, i) => cyl('chartCap' + i, .105, .030, [.83, s * .245, -.180], 'steel', 16, 'y')),
    repeat(5, (k) => box('trace' + k, [.020, .022, .012 + (k % 3) * .014], [.914, -.16 + k * .08, -.180 + (k % 2 ? .02 : -.015)], 'poppy')),
    ends((s, i) => geophone('ear' + i, -.86, s * .30, -.84)),
  ),
  () => join(
    anvil(),
    // Four columns with their nuts carry the bridge.
    corners((x, y, i) => join(
      box('footing' + i, [.32, .32, .070], [x * .77, y * .77, -.805], 'graphite', .03),
      cyl('column' + i, .080, 1.26, [x * .77, y * .77, -.14], 'zinc', 12),
      cyl('sleeve' + i, .125, .34, [x * .77, y * .77, -.60], 'petrol', 12),
      cyl('nutLow' + i, .130, .060, [x * .77, y * .77, -.400], 'steel', 6),
      cyl('nutHigh' + i, .130, .070, [x * .77, y * .77, .405], 'steel', 6),
    )),
    box('bridge', [1.86, 1.86, .24], [0, 0, .570], 'ivory', .05),
    box('stripe', [1.885, 1.885, .050], [0, 0, .570], 'tier', .055),
    corners((x, y, i) => cyl('topNut' + i, .120, .070, [x * .77, y * .77, .725], 'steel', 6)),
    // The cylinder, its flange and head, and two bottles of oil.
    cyl('flange', .36, .070, [0, 0, .725], 'steel', 20),
    bolts('flangeBolt', 8, .310, [0, 0, .770], .030),
    cyl('cylinder', .235, .72, [0, 0, 1.10], 'petrol', 20),
    cyl('cylinderMark', .240, .060, [0, 0, 1.32], 'poppy', 20),
    cyl('cylinderHead', .260, .090, [0, 0, 1.500], 'steel', 20),
    ends((s, i) => join(
      cyl('bottle' + i, .125, .46, [s * .56, .42, .930], 'ivory', 12),
      cone('bottleTop' + i, .125, .050, .070, [s * .56, .42, 1.195], 'steel', 12),
      tube('hose' + i, [[s * .56, .42, 1.22], [s * .56, .42, 1.40], [s * .20, .15, 1.40]], .028, 'rubber', 6),
    )),
    motor('pump', [0, -.56, .81], .095, .34, 'x', 'petrol'),
    // The cabinet with its trace on a lit screen, on the right.
    box('cabinet', [.22, .74, .64], [.860, 0, -.520], 'ivory', .02),
    box('cabinetLid', [.25, .78, .030], [.860, 0, -.185], 'petrol', .02),
    box('screen', [.020, .44, .22], [.966, 0, -.37], 'charge'),
    repeat(6, (k) => box('trace' + k, [.018, .040, [.03, .09, .16, .11, .05, .03][k]], [.974, -.18 + k * .072, -.37], 'charge_flow')),
    ends((s, i) => geophone('ear' + i, -.88, s * .26, -.84)),
  ),
  () => join(
    anvil(),
    // Four gusset frames lean in over the anvil and carry the coils.
    around(4, (a, k) => join(
      plateY('gusset' + k, [[.70, -.832], [1.16, -.832], [1.16, -.45], [.62, .92], [.24, .92], [.24, .80], [.52, .66], [.80, -.35]], 0, .110, 'ivory', ` | rot(0,0,${a})`),
      plateY('flange' + k, [[1.140, -.80], [1.185, -.80], [1.185, -.44], [.645, .93], [.600, .93], [1.140, -.46]], 0, .200, 'petrol', ` | rot(0,0,${a})`),
      plateY('light' + k, [[1.180, -.70], [1.196, -.70], [1.196, -.438], [.80, .575], [.785, .565], [1.180, -.44]], 0, .050, 'tier_lamp', ` | rot(0,0,${a})`),
      solid('heel' + k, `box(.50,.26,.070) | move(.925,0,-.800) | rot(0,0,${a})`, 'graphite'),
      repeat(3, (n) => solid('hold' + k + n, `box(${[.36, .28, .20][n]},.070,.060) | move(${[.64, .60, .56][n]},0,${r4(-.16 + n * .26)}) | rot(0,0,${a})`, 'steel')),
    ), 45),
    repeat(3, (n) => join(
      pipe('coil' + n, .500, .410, .130, [0, 0, -.16 + n * .26], 'petrol', 20),
      pipe('glow' + n, .512, .402, .036, [0, 0, -.16 + n * .26], 'tier_lamp', 20),
    )),
    // The crown: the capacitor bank under a lid, and an aerial.
    box('crown', [.70, .70, .16], [0, 0, .990], 'petrol', .03),
    box('crownLid', [.74, .74, .036], [0, 0, 1.085], 'ivory', .03),
    corners((x, y, i) => cyl('cap' + i, .080, .16, [x * .22, y * .22, 1.180], 'zinc', 12)),
    corners((x, y, i) => cyl('capBand' + i, .083, .030, [x * .22, y * .22, 1.210], 'poppy', 12)),
    cyl('mast', .012, .52, [0, 0, 1.36], 'steel', 6),
    // A desk on a stalk at the right, its screen tilted up.
    box('stalk', [.070, .12, .44], [.86, 0, -.620], 'petrol'),
    solid('desk', 'box(.26,.54,.050) | rot(0,-24,0) | move(.85,0,-.375)', 'ivory'),
    solid('deskScreen', 'box(.19,.45,.050) | rot(0,-24,0) | move(.843,0,-.362)', 'charge'),
  ),
];
export const body = (t) => bodies[t]();

const hammers = [
  // A cast weight on a long toothed rod.
  () => join(
    cyl('shoe', .380, .110, [0, 0, .055], 'graphite', 20),
    cyl('weight', .355, .42, [0, 0, .320], 'steel', 20),
    repeat(2, (k) => cyl('hoop' + k, .368, .050, [0, 0, .200 + k * .24], 'graphite', 20)),
    cone('neck', .355, .120, .12, [0, 0, .590], 'steel', 20),
    cyl('ram', .085, 1.50, [0, 0, 1.350], 'zinc', 14),
    repeat(8, (k) => box('rack' + k, [.040, .190, .030], [0, 0, 1.44 + k * .075], 'graphite')),
    cyl('ramCap', .110, .070, [0, 0, 2.115], 'petrol', 14),
  ),
  // A dark platen with a lit ring on a bright rod.
  () => join(
    cyl('shoe', .420, .120, [0, 0, .060], 'graphite', 22),
    cyl('block', .390, .40, [0, 0, .320], 'petrol', 22),
    cyl('ring', .400, .060, [0, 0, .340], 'tier_lamp', 22),
    ends((s, i) => cyl('edge' + i, .400, .040, [0, 0, .340 + s * .150], 'steel', 22)),
    cyl('clamp', .190, .16, [0, 0, .600], 'steel', 16),
    cyl('rod', .100, 1.15, [0, 0, 1.260], 'zinc', 14),
  ),
  // A floating bolt: a steel slug with a lit belt.
  () => join(
    cone('nose', .180, .340, .140, [0, 0, .070], 'graphite', 18),
    cyl('belt', .350, .050, [0, 0, .165], 'steel', 18),
    cyl('shell', .325, .34, [0, 0, .355], 'zinc', 18),
    cyl('heart', .338, .070, [0, 0, .335], 'tier_lamp', 18),
    cone('shoulder', .325, .200, .110, [0, 0, .580], 'zinc', 18),
    cyl('crown', .150, .060, [0, 0, .660], 'graphite', 12),
  ),
];
/** Where each Mk wears its lamp. */
const LAMPS = [[0, -.40, 1.165], [.60, -.20, .715], [0, -.290, 1.128]];

export const attachments = {
  hammer: {budgetClass: 'common', mesh: (t) => hammers[t]()},
  lamp: {budgetClass: 'common', mesh: (t) => join(
    cyl('foot', .075, .050, LAMPS[t], 'steel', 12),
    cone('light', .060, .036, .080, [LAMPS[t][0], LAMPS[t][1], LAMPS[t][2] + .062], 'status_lamp', 12),
  )},
  ring: {budgetClass: 'common', tiers: 1, mesh: () => pipe('wave', 1, .945, .030, [0, 0, 0], 'charge_flow', 32)},
};
