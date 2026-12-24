// Logic Bench (LOGIC_BENCH, 5x1x1, game x in +-2.5, y and z in +-.5): an electrician's workbench. Plank top on drawer
// pedestals, a patch panel along the back with meters, valves and plugged cables, coils and jars on the shelf below, and
// a pinned program drum behind the middle post that turns as a run goes.
// The front is -y. factory/process/bench/view.rs draws on it: the posts' letter plates (.40 x .36, z .08 to .28, at x -2..2),
// a `lamp` on each post's cap, the `drum` about x at (0, .30, .165), and sixteen lights in the channel along the front
// (y -.36, z -.11). Signal wires hang from the posts at z .34.
import {box, cyl, solid, repeat, join} from '../components.mjs';
import {strut} from '../quarry-components.mjs';

export const block = 'LOGIC_BENCH';
export const label = 'Logic Bench';
export const tiers = 1;
export const budgetClass = 'common';

const ends = (fn) => repeat(2, (i) => fn(i ? 1 : -1, i));
const bolt = '[(.05,.20),(-.10,-.03),(-.015,-.03),(-.05,-.20),(.10,.05),(.015,.05)]';
/** A patch cable hanging from socket `a` to socket `b` ([x, z] on the panel), as three straight pieces. */
const cable = (name, a, b, mat) => {
  const low = Math.min(a[1], b[1]) - .055, y = .352;
  const p = [a, [a[0] + (b[0] - a[0]) * .28, low], [a[0] + (b[0] - a[0]) * .72, low], b];
  return repeat(3, (k) => strut(name + k, [p[k][0], y, p[k][1]], [p[k + 1][0], y, p[k + 1][1]], [.018, .018], mat));
};

export const body = () => join(
  // The top: four planks in a steel rim, with the inputs' and the outputs' runs inlaid in front of the posts.
  repeat(4, (k) => box('plank' + k, [4.86, .200, .075], [0, -.306 + k * .204, -.0075], k % 2 ? 'timber' : 'timber_light')),
  ends((s, i) => box('rim' + i, [.045, .86, .10], [s * 2.4525, 0, -.012], 'steel')),
  box('inlayIn', [2.62, .035, .016], [-1, -.27, .0305], 'copper'),
  box('inlayOut', [1.62, .035, .016], [1.5, -.27, .0305], 'poppy'),
  // The apron, and the channel the lights run in.
  box('apron', [4.70, .69, .10], [0, 0, -.095], 'petrol'),
  box('channelLow', [4.60, .05, .018], [0, -.360, -.148], 'copper'),
  // Pedestals: drawers at the ends, a door with a bolt in the middle.
  ends((s, i) => join(
    box('pedestal' + i, [.56, .66, .355], [s * 2.10, 0, -.3225], 'petrol', .02),
    repeat(2, (k) => box('drawer' + i + k, [.48, .03, .125], [s * 2.10, -.328, -.245 - k * .145], 'ivory')),
    repeat(2, (k) => box('pull' + i + k, [.16, .03, .024], [s * 2.10, -.352, -.232 - k * .145], 'copper')),
  )),
  box('cupboard', [.60, .62, .355], [0, 0, -.3225], 'petrol', .02),
  box('door', [.48, .03, .27], [0, -.308, -.318], 'ivory', .01),
  solid('flash', `extrude2d(${bolt},-.012,.012) | scale(.52) | rot(90,0,0) | move(0,-.326,-.318)`, 'copper'),
  box('shelf', [4.10, .56, .03], [0, .02, -.435], 'steel'),
  cyl('footRail', .022, 4.10, [0, -.30, -.40], 'copper', 8, 'x'),
  // On the shelf: two reels of wire, battery jars, a toolbox.
  repeat(2, (k) => join(
    ends((s, i) => cyl('flange' + k + i, .105, .02, [-1.45 + k * .34 + s * .075, .02, -.312], 'timber', 8, 'x')),
    cyl('reel' + k, .085, .13, [-1.45 + k * .34, .02, -.312], k ? 'poppy' : 'copper', 8, 'x'),
  )),
  repeat(3, (k) => join(
    box('jar' + k, [.13, .13, .15], [.62 + k * .17, .05, -.342], 'glass'),
    box('jarLid' + k, [.152, .152, .02], [.62 + k * .17, .05, -.258], 'graphite'),
    cyl('pole' + k, .018, .03, [.62 + k * .17, .05, -.236], 'copper', 6),
  )),
  box('toolbox', [.34, .20, .13], [1.45, 0, -.352], 'poppy', .02),
  box('toolLid', [.35, .21, .025], [1.45, 0, -.279], 'steel', .02),
  box('toolGrip', [.18, .025, .03], [1.45, 0, -.254], 'graphite'),
  // The patch panel: a petrol frame with an ivory face either side of the drum's bay.
  box('frame', [4.80, .05, .33], [0, .425, .19], 'petrol'),
  box('frameTop', [4.84, .075, .025], [0, .420, .3665], 'copper'),
  ends((s, i) => join(
    box('panel' + i, [1.70, .026, .25], [s * 1.45, .395, .19], 'ivory'),
    // A meter with its hand, and a row of sockets.
    cyl('meter' + i, .085, .025, [s * 2.10, .377, .20], 'petrol', 12, 'y'),
    cyl('meterFace' + i, .068, .034, [s * 2.10, .3775, .20], 'ivory', 12, 'y'),
    solid('meterHand' + i, `box(.010,.042,.060) | move(0,0,.022) | rot(0,${s * 32},0) | move(${s * 2.10},.377,.19)`, 'poppy'),
    repeat(5, (k) => cyl('socket' + i + k, .024, .03, [s * (.76 + k * .245), .378, .25 - (k % 2) * .10], 'copper', 6, 'y')),
  )),
  cable('patchA', [-.76, .25], [-1.25, .25], 'poppy'),
  cable('patchB', [-1.005, .15], [-1.74, .25], 'graphite'),
  cable('patchC', [1.005, .15], [1.495, .15], 'solar'),
  cable('patchD', [.76, .25], [1.74, .25], 'poppy'),
  // Three glowing valves between A and B.
  repeat(3, (k) => join(
    cyl('valveBase' + k, .042, .04, [-1.62 + k * .12, .27, .045], 'graphite', 8),
    cyl('valve' + k, .032, .10, [-1.62 + k * .12, .27, .115], 'lamp_warm', 8),
    solid('valveTip' + k, `cone(.032,.010,.03,segs=8) | move(${-1.62 + k * .12},.27,.180)`, 'steel'),
  )),
  // The drum's bearings.
  ends((s, i) => join(
    box('bearing' + i, [.045, .10, .19], [s * .475, .30, .125], 'steel'),
    cyl('bush' + i, .045, .06, [s * .475, .30, .165], 'copper', 8, 'x'),
  )),
  // A work lamp between X and Y.
  cyl('lampFoot', .085, .03, [1.5, .24, .043], 'graphite', 12),
  strut('lampPost', [1.5, .24, .05], [1.5, .30, .56], [.026, .026], 'copper'),
  strut('lampArm', [1.5, .30, .56], [1.5, -.02, .68], [.024, .024], 'copper'),
  solid('shade', 'cone(.135,.045,.10,segs=12) | rot(-14,0,0) | move(1.5,-.05,.645)', 'petrol'),
  solid('bulb', 'cyl(.095,.02,segs=10) | rot(-14,0,0) | move(1.5,-.062,.592)', 'lamp_warm'),
  // The posts' feet and caps; the letter plates stand between them.
  repeat(5, (k) => join(
    box('postFoot' + k, [.46, .42, .055], [k - 2, 0, .0565], 'petrol', .03),
    box('postCap' + k, [.45, .41, .03], [k - 2, 0, .294], k < 3 ? 'copper' : 'ivory'),
    repeat(4, (n) => box('postEdge' + k + n, [.03, .03, .21], [k - 2 + (n % 2 ? .20 : -.20), n > 1 ? .18 : -.18, .18], 'steel')),
  )),
);

export const attachments = {
  /** A post's lamp, its foot at the origin. */
  lamp: {budgetClass: 'common', mesh: () => join(
    cyl('glass', .10, .035, [0, 0, .0165], 'status_lamp', 12),
    solid('dome', 'cone(.10,.045,.04,segs=12) | move(0,0,.054)', 'status_lamp'),
  )},
  /** The program drum about its axis x, pinned like a music box. */
  drum: {budgetClass: 'common', mesh: () => join(
    cyl('barrel', .076, .85, [0, 0, 0], 'copper', 16, 'x'),
    ends((s, i) => cyl('end' + i, .092, .03, [s * .415, 0, 0], 'petrol', 16, 'x')),
    repeat(26, (k) => solid('pin' + k, `box(.022,.022,.036) | move(0,0,.080) | rot(${(k * 137.5) % 360},0,0) | move(${(-.35 + ((k * 7) % 13) * .0583).toFixed(4)},0,0)`, 'ivory')),
  )},
};
