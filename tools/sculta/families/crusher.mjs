// Crusher Mk1-Mk3 (CRUSHER, 1x1x1, every axis +-.5): a jaw crusher: a feed hopper over the jaws, the swing jaw that bites while it works, an
// eccentric shaft through the bearing housing with a flywheel at each end, belted to the motor at the front foot; the
// discharge chute shakes under the front. The product stands on the bearing housing.
import {box, cyl, pipe, solid, repeat, join} from '../components.mjs';
import {ends, r4} from '../shapes.mjs';

export const block = 'CRUSHER';
export const label = 'Crusher';
export const tiers = 3;
export const budgetClass = 'common';

/** The eccentric shaft: y, z. */
const SHAFT = [.155, .28];
const leanX = (name, size, deg, at, mat) => solid(name, `box(${size}) | rot(${deg},0,0) | move(${at})`, mat);
const leanY = (name, size, deg, at, mat) => solid(name, `box(${size}) | rot(0,${deg},0) | move(${at})`, mat);

export const body = (t) => join(
  // The frame on its plinth: side plates with ribs, a band in the Mk's colour.
  box('frame', [.56, .78, .58], [0, 0, -.05], 'petrol', .025),
  ends((s, i) => join(
    box('cheek' + i, [.05, .68, .50], [s * .285, .02, -.04], 'steel'),
    repeat(3, (k) => box('rib' + i + k, [.030, .040, .44], [s * .315, .28 - k * .22, -.06], 'petrol')),
    box('stripe' + i, [.46, .025, .055], [0, s * .39, .16], 'tier'),
  )),
  // The mouth and the fixed jaw.
  box('mouthFloor', [.42, .30, .02], [0, -.16, .245], 'graphite'),
  box('fixedJaw', [.36, .045, .17], [0, -.26, .33], 'zinc'),
  repeat(5, (k) => box('fixedTooth' + k, [.028, .018, .16], [-.14 + k * .07, -.232, .33], 'graphite')),
  // The hopper.
  leanX('hopFront', [.50, .04, .26], 21, [0, -.35, .36], 'ivory'),
  leanX('hopBack', [.50, .04, .26], -11, [0, .01, .36], 'ivory'),
  leanY('hopLeft', [.04, .36, .26], -13, [-.24, -.16, .36], 'ivory'),
  leanY('hopRight', [.04, .36, .26], 13, [.24, -.16, .36], 'ivory'),
  // The bearing housing.
  box('house', [.32, .26, .22], [0, .16, .28], 'petrol', .02),
  box('houseCap', [.34, .28, .036], [0, .16, .392], 'steel', .02),
  // The motor and the belt up to the right flywheel.
  cyl('motor', .095, .22, [.37, -.27, -.22], 'zinc', 12, 'y'),
  repeat(2, (k) => cyl('motorFin' + k, .104, .024, [.37, -.33 + k * .11, -.22], 'graphite', 12, 'y')),
  box('motorFoot', [.17, .20, .040], [.37, -.27, -.32], 'graphite'),
  leanX('belt', [.030, .050, .62], -41, [.455, -.06, .03], 'rubber'),
  box('outMouth', [.34, .025, .14], [0, -.395, -.15], 'graphite'),
  t >= 1 && join(
    ends((s, i) => box('collar' + i, [.05, .38, .036], [s * .275, -.16, .468], 'steel')),
    box('gusset', [.58, .06, .16], [0, .39, -.24], 'steel'),
  ),
  t >= 2 && join(
    ends((s, i) => join(cyl('coil' + i, .050, .20, [s * .10, .355, .33], 'graphite', 10), pipe('coilRing' + i, .058, .045, .035, [s * .10, .355, .36], 'charge', 10))),
    box('coilTop', [.31, .13, .030], [0, .355, .440], 'ivory'),
  ),
);

const wheel = (s, i) => join(
  solid('rim' + i, `pipe(.255,.200,.060,segs=20) | rot(0,90,0) | move(${s * .37},0,0)`, 'graphite'),
  cyl('hub' + i, .075, .080, [s * .37, 0, 0], 'steel', 12, 'x'),
  repeat(2, (k) => box('spoke' + i + k, [.034, k ? .046 : .42, k ? .42 : .046], [s * .37, 0, 0], 'steel')),
  // The weight on the rim shows it turn.
  box('weight' + i, [.066, .10, .050], [s * .37, 0, r4(.226)], 'poppy'),
);
export const parts = {
  /** Both flywheels on their shaft. */
  wheels: {
    mesh: () => join(ends(wheel), cyl('shaft', .036, .84, [0, 0, 0], 'zinc', 10, 'x')),
    motion: (t) => ({kind: 'turn', pivot: [0, ...SHAFT], axis: [1, 0, 0], rate: 6 + t * 1.5}),
  },
  /** The swing jaw hangs from its pin and bites once a turn. */
  jaw: {
    mesh: () => join(
      box('plate', [.34, .045, .20], [0, 0, -.10], 'zinc'),
      repeat(4, (k) => box('tooth' + k, [.028, .018, .18], [-.105 + k * .07, -.028, -.10], 'graphite')),
      cyl('pin', .026, .38, [0, .008, 0], 'steel', 8, 'x'),
    ),
    motion: (t) => ({kind: 'hinge', pivot: [0, -.050, .450], rate: 6 + t * 1.5, base: .14, amp: .12, rest: .02}),
  },
  /** The chute shakes the crushed ore out. */
  chute: {
    mesh: () => join(
      box('bed', [.32, .11, .045], [0, 0, 0], 'steel'),
      ends((s, i) => box('side' + i, [.032, .12, .075], [s * .15, 0, .025], 'zinc')),
      box('lip', [.28, .024, .03], [0, -.048, -.012], 'graphite'),
    ),
    motion: (t) => ({kind: 'slide', pivot: [0, -.43, -.26], axis: [0, 1, 0], amp: .022, rate: 16 + t * 5}),
  },
  lamp: {
    mesh: () => join(box('foot', [.11, .012, .090], [0, 0, 0], 'graphite'), box('light', [.080, .020, .056], [0, -.006, 0], 'status_lamp')),
    motion: () => ({kind: 'slide', pivot: [-.17, -.404, .02], rate: 0}),
  },
};
export const anchors = (t) => [{kind: 'display', at: [0, .20, t >= 2 ? .456 : .411], size: 1}];
