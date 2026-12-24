// Power Breaker (POWER_BREAKER, 1x1x1, game x/y/z in +-.5): a drawbridge disconnector. Two arms on porcelain posts meet
// over the cabinet while it conducts and stand up apart when it cuts, so the gap shows from every side.
// factory/pole_breaker.rs turns `arm` about its axle at (+-.34, 0, .19), tips `lens` with the switch's colour, hangs the wires
// from the terminal studs at (+-.44, 0, .28) and paints the grid's band round the cabinet at z -.355 (.80 x .72).
import {box, cyl, solid, repeat, join} from '../components.mjs';

export const block = 'POWER_BREAKER';
export const label = 'Power Breaker';
export const tiers = 1;
export const budgetClass = 'common';

const ends = (fn) => repeat(2, (i) => fn(i ? 1 : -1, i));
const bolt = [[.05, .20], [-.10, -.03], [-.015, -.03], [-.05, -.20], [.10, .05], [.015, .05]];

export const body = () => join(
  box('plinth', [.86, .78, .09], [0, 0, -.455], 'graphite', .04),
  box('cabinet', [.76, .68, .32], [0, 0, -.25], 'ivory', .04),
  box('lid', [.82, .74, .045], [0, 0, -.085], 'petrol', .05),
  box('deck', [.70, .62, .02], [0, 0, -.058], 'steel', .04),
  // A door front and back with a bolt, hinges and louvres.
  ends((s, i) => join(
    box('door' + i, [.56, .04, .19], [0, s * .335, -.215], 'petrol', .01),
    solid('flash' + i, `extrude2d([${bolt.map(([x, y]) => `(${+(x * .42).toFixed(4)},${+(y * .42).toFixed(4)})`)}],-.012,.012) | rot(90,0,0) | move(0,-.360,-.215) | rot(0,0,${i * 180})`, 'copper'),
    ends((t, k) => box('louvre' + i + k, [.10, .03, .018], [t * .19, s * .350, -.175], 'steel')),
    ends((t, k) => box('louvreLow' + i + k, [.10, .03, .018], [t * .19, s * .350, -.250], 'steel')),
    // Cooling fins on the ends.
    repeat(4, (k) => box('fin' + i + k, [.035, .05, .17], [s * .385, -.21 + k * .14, -.215], 'graphite')),
  )),
  // The posts: ribbed porcelain, a copper head with two cheeks for the arm's axle, and the wire's stud outside.
  ends((s, i) => join(
    cyl('core' + i, .055, .20, [s * .34, 0, .04], 'glass', 8),
    repeat(3, (k) => cyl('shed' + i + k, .105 - k * .010, .030, [s * .34, 0, -.020 + k * .055], 'ivory', 12)),
    box('head' + i, [.21, .15, .04], [s * .375, 0, .135], 'copper', .015),
    ends((t, k) => box('cheek' + i + k, [.075, .022, .11], [s * .34, t * .062, .205], 'copper')),
    cyl('axle' + i, .020, .17, [s * .34, 0, .19], 'graphite', 8, 'y'),
    cyl('stud' + i, .026, .13, [s * .44, 0, .215], 'steel', 8),
    cyl('nut' + i, .040, .025, [s * .44, 0, .245], 'copper', 6),
  )),
);

export const attachments = {
  /** One arm from its axle at the origin along +x to where the two meet, its counterweight behind. */
  arm: {budgetClass: 'common', mesh: () => join(
    box('beam', [.25, .070, .060], [.115, 0, 0], 'poppy'),
    ends((t, k) => box('blade' + k, [.340, .014, .036], [.170, t * .040, .016], 'copper')),
    box('contact', [.05, .10, .085], [.311, 0, .005], 'copper'),
    cyl('boss', .050, .100, [0, 0, 0], 'poppy', 10, 'y'),
    // An arcing horn over the contact.
    box('horn', [.022, .022, .08], [.300, 0, .075], 'steel'),
  )},
  /** The lights: a dome under the bridge and a lens on each door. */
  lens: {budgetClass: 'common', mesh: () => join(
    solid('dome', 'cone(.085,.045,.07,segs=10) | move(0,0,-.013)', 'status_lamp'),
    ends((s, i) => cyl('eye' + i, .034, .05, [.225, s * .340, -.212], 'status_lamp', 8, 'y')),
    ends((s, i) => cyl('eyeB' + i, .034, .05, [-.225, s * .340, -.212], 'status_lamp', 8, 'y')),
  )},
};
