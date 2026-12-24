// Hoist Winch (WINCH, 1x1x1 beside the top of a shaft): a winding engine. A spoked drum between two ivory standards,
// driven by a motor through a bull gear, its rope up over a gallows sheave to a hook block, and a depth dial.
// factory/process/hoist.rs turns `drum` on its axle at (0, .02, -.02) and `needle` on the dial at (.27, -.462, .30) with
// the height of whoever rides the shaft, and hangs the status lamp at (-.27, -.40, .40).
import {box, cyl, pipe, solid, repeat, join} from '../components.mjs';
import {strut, ringX, aboutX} from '../quarry-components.mjs';
import {plateX} from '../forester-components.mjs';

export const block = 'WINCH';
export const label = 'Hoist Winch';
export const tiers = 1;
export const budgetClass = 'common';

const ends = (fn) => repeat(2, (i) => fn(i ? 1 : -1, i));
const DIAL = [.27, .30];

export const body = () => join(
  box('bed', [.96, .96, .13], [0, 0, -.435], 'petrol', .03),
  box('bedTrim', [.97, .97, .025], [0, 0, -.389], 'copper', .03),
  box('deck', [.90, .90, .03], [0, 0, -.358], 'steel', .02),
  // The standards the drum's axle runs in.
  ends((s, i) => join(
    plateX('standard' + i, [[-.30, -.36], [.34, -.36], [.12, .10], [-.08, .10]], s * .335, .07, 'ivory'),
    plateX('window' + i, [[-.13, -.29], [.17, -.29], [.06, -.12], [-.02, -.12]], s * .335, .078, 'petrol'),
    cyl('housing' + i, .085, .10, [s * .335, .02, -.02], 'graphite', 12, 'x'),
    cyl('cap' + i, .05, .125, [s * .335, .02, -.02], 'copper', 10, 'x'),
  )),
  // The motor behind, with the pinion that drives the bull gear.
  cyl('motor', .115, .38, [-.05, .365, -.20], 'petrol', 14, 'x'),
  repeat(4, (k) => cyl('rib' + k, .128, .022, [-.17 + k * .08, .365, -.20], 'steel', 14, 'x')),
  cyl('bell', .095, .06, [-.265, .365, -.20], 'copper', 12, 'x'),
  box('foot', [.30, .16, .06], [-.05, .365, -.325], 'graphite'),
  cyl('shaft', .028, .14, [.20, .365, -.20], 'steel', 8, 'x'),
  cyl('pinion', .062, .05, [.255, .352, -.17], 'copper', 10, 'x'),
  // The gallows on the standards: raked legs, a crosshead and its sheave; the rope comes over it to the hook.
  ends((s, i) => join(
    strut('leg' + i, [s * .335, .06, .05], [s * .335, -.20, .82], [.05, .065], 'petrol'),
    strut('stay' + i, [s * .345, -.42, -.34], [s * .345, -.27, .80], [.035, .045], 'steel'),
  )),
  box('crosshead', [.77, .16, .06], [0, -.23, .845], 'petrol', .02),
  ends((s, i) => box('cheek' + i, [.025, .10, .16], [s * .045, -.27, .76], 'steel')),
  ringX('sheave', .115, .07, .05, [0, -.30, .73], 'copper', 16),
  cyl('sheaveHub', .072, .03, [0, -.30, .73], 'graphite', 10, 'x'),
  cyl('sheavePin', .02, .15, [0, -.30, .73], 'steel', 6, 'x'),
  strut('ropeUp', [0, -.185, .06], [0, -.185, .74], [.026, .026], 'rope'),
  strut('ropeDown', [0, -.422, .74], [0, -.422, .12], [.026, .026], 'rope'),
  box('hookBlock', [.10, .08, .14], [0, -.422, .06], 'graphite', .02),
  box('hookBand', [.108, .088, .035], [0, -.422, .08], 'copper', .02),
  cyl('hookNeck', .018, .06, [0, -.422, -.035], 'steel', 6),
  plateX('hook', [[-.45, -.05], [-.40, -.05], [-.385, -.10], [-.42, -.135], [-.455, -.115], [-.475, -.125], [-.44, -.17], [-.385, -.165], [-.35, -.10], [-.375, -.04]], 0, .03, 'steel'),
  // The depth dial on its post.
  box('dialPost', [.05, .05, .56], [DIAL[0], -.40, -.07], 'petrol'),
  cyl('dialCase', .175, .07, [DIAL[0], -.40, DIAL[1]], 'copper', 20, 'y'),
  cyl('dialFace', .150, .070, [DIAL[0], -.406, DIAL[1]], 'ivory', 20, 'y'),
  repeat(9, (k) => solid('tick' + k, `box(${k % 4 ? .010 : .018},.072,${k % 4 ? .028 : .045}) | move(0,0,.122) | rot(0,${-135 + k * 33.75},0) | move(${DIAL[0]},-.411,${DIAL[1]})`, 'graphite')),
  // The brake: a hand lever beside the lamp's post.
  box('lampPost', [.045, .045, .68], [-.27, -.40, -.01], 'graphite'),
  cyl('lampFoot', .055, .02, [-.27, -.40, .335], 'copper', 10),
  strut('lever', [-.41, -.10, -.34], [-.41, -.34, .10], [.025, .035], 'graphite'),
  cyl('knob', .035, .05, [-.41, -.342, .115], 'copper', 8),
  box('leverBase', [.06, .16, .05], [-.41, -.10, -.325], 'steel'),
);

export const attachments = {
  /** The drum about the x axis: rope between spoked poppy flanges, the bull gear at +x. */
  drum: {budgetClass: 'common', mesh: () => join(
    cyl('axle', .035, .60, [0, 0, 0], 'steel', 8, 'x'),
    cyl('core', .15, .36, [0, 0, 0], 'timber_dark', 14, 'x'),
    repeat(6, (k) => cyl('turn' + k, k % 2 ? .192 : .184, .052, [-.135 + k * .054, 0, 0], 'rope', 14, 'x')),
    ends((s, i) => join(
      ringX('rim' + i, .255, .205, .032, [s * .185, 0, 0], 'poppy', 20),
      repeat(3, (k) => aboutX('spoke' + i + k, [.024, .045, .43], s * .186, 0, k * 60, 'poppy')),
      cyl('hub' + i, .07, .045, [s * .188, 0, 0], 'copper', 10, 'x'),
    )),
    ringX('gear', .262, .20, .036, [.245, 0, 0], 'graphite', 20),
    repeat(18, (k) => aboutX('tooth' + k, [.034, .036, .034], .245, .272, k * 20, 'graphite')),
    repeat(2, (k) => aboutX('web' + k, [.026, .05, .42], .245, 0, k * 90 + 30, 'graphite')),
  )},
  /** The dial's hand, pointing up from its pin, its face at -y. */
  needle: {budgetClass: 'item', mesh: () => join(
    solid('hand', 'extrude2d([(-.016,-.035),(.016,-.035),(.004,.105),(-.004,.105)],-.005,.005) | rot(90,0,0)', 'poppy'),
    cyl('pin', .022, .018, [0, 0, 0], 'graphite', 8, 'y'),
  )},
};
