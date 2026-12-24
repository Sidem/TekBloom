// Site Grader (SITE_GRADER, 3x3x2, x and y +-1.5, z +-1): a bucket-wheel excavator that levels the site towards +y. The body
// is its crawler: two cleated tracks, the deck, the paving intake on the left (-x) and the spoil chute at the front (-y).
// factory/process/grader/view.rs poses the rest. The `house` turns about (0, .02, -.04) with +y along the boom; the boom is
// `truss` bays (1.5 along +z, x across), then the `mast` and the `stick` stretched from z 0 to 1, a `yoke` whose origin is the
// wheel's hub, and the `wheel` about x (radius 1.16 to the rim; its buckets lead as +y turns up to +z). A `pylon`
// stands on each corner of the site.
import {box, cyl, pipe, solid, repeat, join} from '../components.mjs';
import {ringX} from '../quarry-components.mjs';
import {ends, corners, around, rake, rod, plateX, shell, cone} from '../shapes.mjs';

export const block = 'SITE_GRADER';
export const label = 'Site Grader';
export const tiers = 1;
export const budgetClass = 'common';

export const body = () => join(
  ends((s, i) => join(
    plateX('track' + i, [[-1.18, -1], [1.18, -1], [1.44, -.84], [1.44, -.72], [1.18, -.56], [-1.18, -.56], [-1.44, -.72], [-1.44, -.84]], s * 1.16, .50, 'rubber'),
    repeat(11, (k) => box('cleat' + i + k, [.53, .090, .475], [s * 1.16, -1.10 + k * .22, -.780], 'graphite')),
    repeat(4, (k) => cyl('wheel' + i + k, .150, .545, [s * 1.16, -.84 + k * .56, -.785], 'steel', 12, 'x')),
    repeat(4, (k) => cyl('hub' + i + k, .060, .570, [s * 1.16, -.84 + k * .56, -.785], 'ivory', 8, 'x')),
    box('guard' + i, [.56, 2.30, .050], [s * 1.16, 0, -.530], 'ivory', .05),
  )),
  box('frame', [1.80, 2.42, .30], [0, 0, -.740], 'graphite'),
  box('deck', [1.98, 2.10, .100], [0, 0, -.510], 'petrol', .16),
  box('deckLine', [2.000, 2.120, .028], [0, 0, -.510], 'steel', .165),
  cyl('pedestal', .74, .26, [0, .02, -.340], 'petrol', 24),
  pipe('gearRing', .78, .60, .075, [0, .02, -.170], 'steel', 24),
  around(12, (a, k) => solid('tooth' + k, `box(.060,.080,.074) | move(.795,0,-.1695) | rot(0,0,${a}) | move(0,.02,0)`, 'steel')),
  cyl('bearing', .64, .150, [0, .02, -.085], 'steel', 24),
  // The paving intake: a tray that slopes in, and the spoil chute's lip.
  box('intakeTray', [.40, .84, .070], [-1.27, 0, -.455], 'steel'),
  ends((s, i) => box('intakeSide' + i, [.42, .050, .170], [-1.27, s * .43, -.400], 'petrol')),
  box('chute', [.84, .16, .26], [0, -1.33, -.720], 'steel', .03),
  box('chuteMouth', [.66, .050, .150], [0, -1.405, -.740], 'graphite'),
  ends((s, i) => box('chuteCheek' + i, [.060, .20, .30], [s * .45, -1.33, -.715], 'ivory')),
);

const A = 3.60;
export const attachments = {
  house: {budgetClass: 'common', mesh: () => join(
    shell('deck', [[.02, 1.80, 2.20, .22], [.16, 1.98, 2.36, .26], [.40, 1.98, 2.36, .26], [.46, 1.90, 2.28, .24]], 'petrol', [0, -.15, 0]),
    shell('line', [[.255, 2.005, 2.385, .27], [.300, 2.005, 2.385, .27]], 'steel', [0, -.15, 0]),
    // The engine room on the left: ivory panels with louvres, two stacks.
    box('engine', [.88, 1.64, .58], [-.46, -.35, .745], 'ivory', .04),
    box('engineRoof', [.94, 1.70, .050], [-.46, -.35, 1.055], 'petrol', .05),
    repeat(5, (k) => box('louvre' + k, [.040, .13, .30], [-.890, -.81 + k * .23, .740], 'graphite')),
    ends((s, i) => join(
      cyl('stack' + i, .058, .40, [-.46 + s * .15, -.78, 1.27], 'zinc', 12),
      cyl('stackCap' + i, .078, .036, [-.46 + s * .15, -.78, 1.482], 'steel', 12),
    )),
    // The cab on the right, all glass towards the boom.
    box('cabSill', [.78, .96, .26], [.58, .36, .575], 'ivory', .03),
    shell('glass', [[.70, .74, .92, .04], [.92, .78, .98, .04], [1.20, .70, .86, .04]], 'glass', [.58, .36, 0]),
    corners((x, y, i) => rod('pillar' + i, [.58 + x * .372, .36 + y * .468, .92], [.58 + x * .334, .36 + y * .412, 1.20], .026, 'ivory', 6)),
    corners((x, y, i) => rod('pillarLow' + i, [.58 + x * .354, .36 + y * .440, .70], [.58 + x * .372, .36 + y * .468, .92], .026, 'ivory', 6)),
    box('roof', [.84, 1.04, .080], [.58, .38, 1.235], 'petrol', .05),
    ends((s, i) => join(cyl('spot' + i, .060, .080, [.58 + s * .22, .860, 1.235], 'petrol', 12, 'y'), cyl('spotLens' + i, .046, .090, [.58 + s * .22, .872, 1.235], 'lamp_warm', 10, 'y'))),
    cyl('beaconFoot', .080, .035, [.58, .10, 1.290], 'steel', 10),
    cone('beacon', .062, .040, .100, [.58, .10, 1.355], 'status_lamp', 10),
    // The hopper behind the cab, open on top (the engine fills it with earth).
    solid('hopper', 'box(.78,.86,.50) | cut(box(.68,.76,.50,at=(0,0,.06))) | move(.46,-.78,.680)', 'steel'),
    // The counterweight on two girders.
    ends((s, i) => join(
      box('girder' + i, [.16, 1.70, .18], [s * .56, -1.86, .480], 'petrol'),
      rake('gantryA' + i, [s * .78, .42, .44], [s * .40, -.35, A], .150, 'ivory', .110),
      rake('gantryB' + i, [s * .78, -1.14, .44], [s * .40, -.35, A], .130, 'ivory', .110),
      box('rung' + i, [.055, .82, .070], [s * .605, -.355, 1.92], 'petrol'),
      rod('stay' + i, [s * .40, -.38, A - .02], [s * .60, -2.46, 1.06], .020, 'graphite', 6),
    )),
    shell('ballast', [[.32, 1.60, .70, .05], [.46, 1.78, .84, .06], [1.02, 1.78, .84, .06]], 'graphite', [0, -2.44, 0]),
    box('ballastBand', [1.800, .860, .10], [0, -2.44, .90], 'poppy', .06),
    cyl('apex', .110, 1.06, [0, -.35, A], 'steel', 14, 'x'),
    ends((s, i) => ringX('sheave' + i, .20, .06, .070, [s * .30, -.35, A], 'steel', 14)),
    cyl('trunnion', .150, .92, [0, .68, .88], 'steel', 12, 'x'),
    ends((s, i) => plateX('cheek' + i, [[.30, .44], [.90, .44], [.82, .98], [.68, 1.06], [.54, .98]], s * .40, .090, 'petrol')),
  )},
  /** One bay of the boom, 1.5 along +z. */
  truss: {budgetClass: 'common', mesh: () => join(
    corners((x, y, i) => box('chord' + i, [.085, .085, 1.5], [x * .245, y * .200, .75], 'ivory')),
    ends((s, i) => join(
      rod('lace' + i, [s * .245, -.19, .04], [s * .245, .19, .75], .024, 'zinc', 6),
      rod('laceB' + i, [s * .245, .19, .75], [s * .245, -.19, 1.46], .024, 'zinc', 6),
      box('batten' + i, [.60, .050, .070], [0, s * .200, .75], 'petrol'),
    )),
  )},
  mast: {budgetClass: 'common', mesh: () => join(box('mast', [.36, .32, 1], [0, -.070, .5], 'petrol'), box('mastLine', [.375, .050, .99], [0, -.070, .5], 'steel'))},
  stick: {budgetClass: 'common', mesh: () => join(box('stick', [.23, .22, 1], [0, -.120, .5], 'steel'), box('stickLine', [.245, .045, .99], [0, -.120, .5], 'ivory'))},
  /** The fork round the wheel, +z running on along the boom to the hub. */
  yoke: {budgetClass: 'common', mesh: () => join(
    box('root', [.42, .32, .26], [0, -.070, -1.67], 'ivory', .04),
    ends((s, i) => join(
      rake('arm' + i, [s * .20, 0, -1.70], [s * .46, 0, -.10], .140, 'ivory', .120),
      cyl('boss' + i, .190, .120, [s * .46, 0, 0], 'petrol', 12, 'x'),
      cyl('nut' + i, .080, .150, [s * .47, 0, 0], 'zinc', 6, 'x'),
    )),
  )},
  wheel: {budgetClass: 'common', mesh: () => join(
    cyl('axle', .110, .92, [0, 0, 0], 'steel', 10, 'x'),
    cyl('hub', .270, .50, [0, 0, 0], 'petrol', 14, 'x'),
    cyl('hubFace', .170, .54, [0, 0, 0], 'poppy', 12, 'x'),
    ringX('rim', 1.16, .98, .24, [0, 0, 0], 'ivory', 24),
    repeat(8, (k) => solid('spoke' + k, `box(.120,.120,.84) | move(0,0,.62) | rot(${k * 45},0,0)`, k % 2 ? 'steel' : 'petrol')),
    // Each bucket: a scooped shell and a steel lip that leads.
    repeat(8, (k) => join(
      plateX('bucket' + k, [[-.20, 1.13], [.20, 1.13], [.22, 1.26], [.10, 1.40], [-.13, 1.47], [-.27, 1.44]], 0, .56, k % 2 ? 'zinc' : 'petrol', ` | rot(${k * 45 + 22.5},0,0)`),
      plateX('mouth' + k, [[-.222, 1.17], [-.19, 1.17], [-.235, 1.40], [-.272, 1.40]], 0, .48, 'graphite', ` | rot(${k * 45 + 22.5},0,0)`),
      repeat(3, (n) => solid('tooth' + k + n, `cone(.040,.012,.13,segs=4) | rot(96,0,0) | move(${(n - 1) * .20},-.315,1.455) | rot(${k * 45 + 22.5},0,0)`, 'steel')),
    )),
  )},
  /** A survey post on the ground at z 0. */
  pylon: {budgetClass: 'common', mesh: () => join(
    around(3, (a, k) => { const t = (a * Math.PI) / 180; return rod('leg' + k, [.24 * Math.cos(t), .24 * Math.sin(t), 0], [.030 * Math.cos(t), .030 * Math.sin(t), .50], .018, 'steel', 6); }, 90),
    cyl('pole', .026, .74, [0, 0, .78], 'ivory', 10),
    repeat(2, (k) => cyl('band' + k, .029, .11, [0, 0, .62 + k * .26], 'poppy', 10)),
    cyl('collar', .046, .040, [0, 0, .47], 'steel', 10),
    cyl('light', .052, .090, [0, 0, 1.190], 'lamp_warm', 10),
    cone('cap', .062, .020, .040, [0, 0, 1.255], 'petrol', 10),
  )},
};
