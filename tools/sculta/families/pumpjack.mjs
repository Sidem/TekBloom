// Pumpjack (PUMPJACK, 2x3x3, x +-1, y +-1.5, z +-1.5; the well at the front): a walking-beam pump as it stands in every oil field. Mk1 has
// an open frame and a belt from a small motor; Mk2 a heavier beam, double weights, a caged frame and a drive cabinet.
// The engine solves the linkage (factory/process/pump/view.rs) and poses the attachments: the `beam` about the saddle
// bearing, the `crank` about its shaft (its pin towards the front), the `pitman` from the pin up to the beam's tail, the
// `carrier` with the polished rod, and the `bridle` (a block long, stretched). pump/tests.rs holds their measures together.
// The tier's banded slab lies under it up to z -1.38; the ports open in the two boxes below z -.86.
import {box, cyl, repeat, join, solid} from '../components.mjs';
import {ends, rake, rod, plateX, cone, r4} from '../shapes.mjs';
import {bolts, drum, motor} from '../plant.mjs';

export const block = 'PUMPJACK';
export const label = 'Pumpjack';
export const tiers = 2;
export const budgetClass = 'rare';

/** The linkage's points as (y, z) here: the bearing, the crank shaft, the well; and its lengths. */
const PIVOT = [-.20, .72], CRANK = [.55, -.62], WELL = -1.15;
const HEAD = .95, TAIL = .75, PIN = .26, PITMAN = Math.hypot(PIN, PIVOT[1] - CRANK[1]);
const KIT = [
  {frame: 'petrol', shell: 'ivory', beam: 'ivory', weight: 'petrol', arm: 'steel'},
  {frame: 'ivory', shell: 'petrol', beam: 'petrol', weight: 'ivory', arm: 'steel'},
];

export const body = (t) => {
  const k = KIT[t];
  return join(
    // The skid's beams, and the boxes the ports open in.
    ends((s, i) => box('skid' + i, [.14, 2.60, .090], [s * .46, 0, -1.335], 'steel')),
    repeat(3, (n) => box('sleeper' + n, [1.70, .12, .060], [0, -.80 + n * .80, -1.350], 'cement')),
    box('back', [1.84, .36, .46], [0, 1.29, -1.150], 'petrol'),
    box('backLip', [1.92, .42, .056], [0, 1.27, -.882], 'ivory', .03),
    box('front', [1.84, .24, .46], [0, -1.35, -1.150], 'petrol'),
    box('frontLip', [1.92, .30, .056], [0, -1.33, -.882], 'ivory', .03),
    // The samson post: four legs up to the bearing, with its girts and braces.
    ends((s, i) => join(
      rake('legF' + i, [s * .46, -.88, -1.29], [s * .22, -.25, .62], .11, k.frame, .090),
      rake('legB' + i, [s * .46, .06, -1.29], [s * .22, -.15, .62], .10, k.frame, .085),
      rod('girt' + i, [s * .375, -.645, -.60], [s * .375, -.015, -.60], .026, 'steel', 6),
      rod('girtHigh' + i, [s * .285, -.420, .10], [s * .285, -.093, .10], .024, 'steel', 6),
      t ? rod('brace' + i, [s * .375, -.015, -.60], [s * .285, -.420, .10], .020, 'steel', 6) : null,
      box('bearing' + i, [.11, .24, .15], [s * .235, PIVOT[0], PIVOT[1] - .035], 'steel'),
    )),
    rod('tieLow', [-.40, -.70, -.76], [.40, -.70, -.76], .024, 'steel', 6),
    rod('tieHigh', [-.27, -.40, .16], [.27, -.40, .16], .024, 'steel', 6),
    // The gearbox on its pedestal.
    box('pedestal', [.44, .64, .34], [0, CRANK[0], -1.12], k.frame),
    plateX('gear', [[.20, -.95], [.86, -.95], [.86, -.62], [.74, -.42], [.42, -.42], [.20, -.66]], 0, .38, k.shell),
    box('gearSeam', [.42, .72, .036], [0, .53, -.70], 'steel'),
    cyl('shaft', .050, .68, [0, ...CRANK], 'steel', 10, 'x'),
    ends((s, i) => cyl('shaftCover' + i, .105, .040, [s * .205, ...CRANK], 'steel', 12, 'x')),
    // The wellhead: casing flange, tubing head, stuffing box and the flow tee.
    cyl('casing', .15, .20, [0, WELL, -1.28], 'petrol', 14),
    cyl('casingFlange', .19, .040, [0, WELL, -1.17], 'steel', 14),
    bolts('casingBolt', 6, .160, [0, WELL, -1.145], .018),
    cyl('tubing', .085, .28, [0, WELL, -1.02], 'zinc', 12),
    cyl('gland', .070, .14, [0, WELL, -.80], 'poppy', 12),
    // The drive on the back box.
    motor('motor', [.18, 1.27, -.66], t ? .175 : .140, t ? .46 : .36, 'x', t ? 'ivory' : 'petrol', 14),
    box('motorBed', [.60, .30, .050], [.14, 1.27, -.830], 'graphite'),
    // The belt under its guard, from the motor to the gearbox.
    plateX('guard', [[.70, -.80], [1.30, -.79], [1.36, -.70], [1.34, -.58], [.76, -.52], [.66, -.62]], -.17, .075, t ? 'petrol' : 'ivory'),
    t ? join(
      box('cabinet', [.36, .30, .62], [-.62, 1.28, -.546], 'ivory', .02),
      box('cabinetTop', [.40, .34, .030], [-.62, 1.28, -.222], 'petrol', .02),
      box('screen', [.20, .030, .13], [-.62, 1.124, -.42], 'charge'),
      box('cabinetMark', [.366, .306, .040], [-.62, 1.28, -.72], 'poppy', .02),
      // The cage before the cranks.
      ends((s, i) => join(
        repeat(2, (n) => box('cagePost' + i + n, [.030, .030, .62], [s * .80, .02 + n * 1.04, -1.02], 'zinc')),
        repeat(3, (n) => cyl('cageRail' + i + n, .012, 1.06, [s * .80, .54, -1.10 + n * .19], 'zinc', 5, 'y')),
      )),
    ) : join(
      ends((s, i) => box('tankFoot' + i, [.050, .24, .10], [-.62 + s * .14, 1.28, -.805], 'graphite')),
      drum('fuel', [-.62, 1.28, -.62], .14, .40, 'ivory', {hoop: 'steel', seg: 14}),
      cyl('fuelMark', .145, .060, [-.62, 1.28, -.62], 'poppy', 14, 'x'),
      cyl('fuelCap', .030, .060, [-.62, 1.28, -.46], 'graphite', 8),
    ),
  );
};

/** A point on the beam's side view: `u` towards the well, `v` above its line. */
const at = (u, v) => [r4(-u), r4(v)];
const arc = (r, from, to, n) => Array.from({length: n + 1}, (_, i) => { const a = from + (to - from) * i / n; return at(r * Math.cos(a), r * Math.sin(a)); });

const beam = (t) => {
  const k = KIT[t], h = t ? .025 : 0;
  return join(
    // An I beam: web and two flanges, stiffened over the bearing.
    plateX('web', [at(-TAIL - .08, .060), at(.80, .060), at(.80, .235 + h), at(-TAIL - .08, .235 + h)], 0, .060, k.beam),
    plateX('low', [at(-TAIL - .10, .040), at(.80, .040), at(.80, .072), at(-TAIL - .10, .072)], 0, .19, k.beam),
    plateX('high', [at(-TAIL - .10, .225 + h), at(.80, .225 + h), at(.80, .257 + h), at(-TAIL - .10, .257 + h)], 0, .19, k.beam),
    repeat(4, (n) => box('rib' + n, [.170, .024, .16 + h], [0, [-.52, -.10, .10, .46][n], .150 + h / 2], 'steel')),
    // The horsehead: its face is an arc about the bearing, which the bridle leans on.
    plateX('head', [...arc(HEAD, -.52, .42, 10), at(.76, .44), at(.70, .27), at(.70, .02), at(.74, -.26), at(.78, -.44)], 0, .17, 'ivory'),
    plateX('groove', [...arc(HEAD + .006, -.50, .40, 8), ...arc(HEAD - .05, -.50, .40, 8).reverse()], 0, .11, 'steel'),
    ends((s, i) => plateX('cheek' + i, [...arc(HEAD - .03, -.44, .34, 6), ...arc(HEAD - .10, -.42, .32, 6).reverse()], s * .088, .012, 'poppy')),
    cyl('tail', .070, .24, [0, TAIL, .035], 'steel', 12, 'x'),
    ends((s, i) => cyl('cap' + i, .070, .036, [s * .176, 0, 0], 'zinc', 14, 'x')),
    cyl('axle', .050, .34, [0, 0, 0], 'steel', 10, 'x'),
    box('saddle', [.16, .24, .10], [0, 0, .005], 'steel'),
  );
};

const crank = (t) => {
  const k = KIT[t];
  // A weight: a wedge of cast iron bolted along the arm; the Mk2 carries a second plate on it.
  const weight = (x, i, s) => join(
    plateX('weight' + i, [[-.12, -.15], [-.30, -.30], [-.44, -.27], [-.50, -.12], [-.51, 0], [-.50, .12], [-.44, .27], [-.30, .30], [-.12, .15]], x, .10, k.weight),
    t ? plateX('plate' + i, [[-.22, -.16], [-.36, -.24], [-.46, -.12], [-.47, 0], [-.46, .12], [-.36, .24], [-.22, .16]], r4(x - s * .006), .128, 'petrol') : null,
    ends((n, q) => cyl('bolt' + i + q, .030, .136, [x, -.33, n * .11], 'zinc', 6, 'x')),
  );
  return ends((s, i) => join(
    cyl('hub' + i, .095, .090, [s * .285, 0, 0], 'steel', 14, 'x'),
    plateX('arm' + i, [[.080, -.075], [.080, .075], [-.10, .085], [-PIN - .06, .060], [-PIN - .08, 0], [-PIN - .06, -.060], [-.10, -.085]], s * .285, .116, k.arm),
    weight(s * .285, i, s),
    cyl('pin' + i, .045, .15, [s * .345, -PIN, 0], 'steel', 10, 'x'),
  ));
};

/** From the pin at 0 up to the equalizer bar at the beam's tail. */
const pitman = () => join(
  ends((s, i) => join(
    box('arm' + i, [.044, .070, r4(PITMAN - .06)], [s * .40, 0, r4(PITMAN / 2)], 'ivory'),
    cyl('eyeLow' + i, .068, .064, [s * .40, 0, 0], 'steel', 12, 'x'),
    cyl('eyeHigh' + i, .068, .064, [s * .40, 0, PITMAN], 'steel', 12, 'x'),
  )),
  cyl('equalizer', .048, .86, [0, 0, PITMAN], 'steel', 10, 'x'),
);

/** The carrier bar at 0, its clamp, and the polished rod down into the well. */
const carrier = () => join(
  box('bar', [.24, .080, .055], [0, 0, 0], 'steel'),
  cyl('grip', .044, .080, [0, 0, .065], 'petrol', 10),
  cyl('rod', .018, .78, [0, 0, -.39], 'zinc', 10),
);

export const attachments = {
  beam: {budgetClass: 'common', mesh: beam},
  crank: {budgetClass: 'common', mesh: crank},
  pitman: {budgetClass: 'common', mesh: pitman},
  carrier: {budgetClass: 'common', tiers: 1, mesh: carrier},
  /** Two cables a block long, from 0 down. */
  bridle: {budgetClass: 'common', tiers: 1, mesh: () => ends((s, i) => cyl('cable' + i, .013, 1, [s * .045, 0, -.5], 'steel', 6))},
  /** The status lamp, on the back box. */
  light: {budgetClass: 'common', tiers: 1, mesh: () => join(cyl('foot', .060, .030, [0, 0, .015], 'steel', 12), cone('glow', .048, .030, .065, [0, 0, .060], 'status_lamp', 12))},
};
