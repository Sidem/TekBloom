// The forester's crane and harvester head, per Mk: Mk1 a trussed timber derrick worked by ropes with a frame saw, Mk2 a
// riveted steel knuckle boom on rams with a chain saw, Mk3 a smooth ivory arm with a disc saw.
// `factory/process/forester/crane.rs` poses them; the lengths and pins here match its `RIGS`.
// Frames (Z up). Members run along +z from their origin with +y on the crane's upper, outer side: `boom` from the
// pivot to the knuckle, `stick` from its tail, `inner` and `outer` (its telescoping stages) from their hidden end,
// `barrel` and `rod` from their own pin towards each other, `rotator` from the wrist to the head. `turret` stands on the
// pivot and `saddle` on the knuckle (the stick slides through it), both with -y out over the patch.
// `head` has the gripped trunk's axis at its origin, z along it, its body at +y; `claw` is the right-hand pair about its
// hinge, closed; `saw` starts at its pivot along +x and cuts with its +y edge.
import {box, cyl, solid, repeat, join} from './components.mjs';
import {strut, ringX} from './quarry-components.mjs';

/** The boom's length, the stick's with its tail, and a telescoping stage's, by Mk (`crane.rs` reads the same rows). */
export const BOOM = [4.025, 5.237, 6.475];
const STICK = [3.78, 4.91, 6.07];
const STAGE = [2.80, 3.70, 4.60];

const pick = (list) => (t) => list[t]();
/** A plate `wide` along x at `x`, its outline in (y, z). */
export const plateX = (name, points, x, wide, mat) =>
  solid(name, `extrude2d([${points.map((p) => `(${p})`)}],${-wide / 2},${wide / 2}) | rot(90,0,0) | rot(0,0,90) | move(${x},0,0)`, mat);
/** A plate `high` along z at `z`, its outline in (x, y). */
export const plateZ = (name, points, z, high, mat) =>
  solid(name, `extrude2d([${points.map((p) => `(${p})`)}],${-high / 2},${high / 2}) | move(0,0,${z})`, mat);
const ends = (fn) => repeat(2, (i) => fn(i ? 1 : -1, i));
/** An octagon `w` by `d`, its corners cut by `c`, for `loft` sections. */
const oct = (w, d, c) => {
  const [x, y] = [w / 2, d / 2];
  return `[${[[-x + c, -y], [x - c, -y], [x, -y + c], [x, y - c], [x - c, y], [-x + c, y], [-x, y - c], [-x, -y + c]]
    .map((p) => `(${p.map((v) => +v.toFixed(4))})`)}]`;
};
export const loft = (name, sections, mat) => solid(name, `loft([${sections.map(([z, w, d, c]) => `(${z},${oct(w, d, c)})`)}])`, mat);

const turret = pick([
  // A bull wheel with an A-frame mast; the hoist rope runs over the sheave in its head to the boom's end.
  () => join(
    cyl('wheel', .225, .05, [0, 0, -.14], 'timber_dark', 16),
    cyl('tyre', .235, .022, [0, 0, -.14], 'steel', 16),
    ends((s, i) => join(
      strut('leg' + i, [s * .15, -.10, -.12], [s * .15, .10, .95], [.055, .07], 'timber'),
      strut('back' + i, [s * .15, .185, -.12], [s * .15, .13, .90], [.045, .055], 'timber_light'),
      box('bearing' + i, [.05, .13, .12], [s * .105, 0, -.02], 'graphite'),
    )),
    box('tieLow', [.36, .05, .06], [0, .155, .30], 'timber_dark'),
    cyl('headPin', .025, .40, [0, .115, .95], 'steel', 8, 'x'),
    ringX('sheave', .085, .03, .05, [0, .115, .95], 'poppy', 12),
    cyl('drum', .065, .24, [0, .13, -.02], 'rope', 10, 'x'),
    ends((s, i) => cyl('flange' + i, .09, .018, [s * .115, .13, -.02], 'poppy', 12, 'x')),
  ),
  () => join(
    cyl('ring', .235, .05, [0, 0, -.14], 'steel', 16),
    cyl('stripe', .225, .03, [0, 0, -.10], 'tier', 16),
    ends((s, i) => join(
      plateX('cheek' + i, [[-.20, -.09], [.16, -.09], [.12, .13], [-.03, .16], [-.12, .06]], s * .135, .045, 'petrol'),
      cyl('boss' + i, .065, .03, [s * .17, 0, 0], 'copper', 10, 'x'),
    )),
    cyl('pin', .035, .39, [0, 0, 0], 'steel', 8, 'x'),
    cyl('ramPin', .03, .34, [0, -.12, -.05], 'steel', 8, 'x'),
    box('motor', [.16, .12, .18], [0, .16, -.02], 'graphite', .02),
  ),
  () => join(
    solid('base', 'cone(.24,.17,.10,segs=16) | move(0,0,-.11)', 'ivory'),
    cyl('line', .235, .02, [0, 0, -.155], 'tier_lamp', 16),
    ends((s, i) => join(
      cyl('hub' + i, .12, .07, [s * .15, 0, 0], 'ivory', 14, 'x'),
      cyl('cap' + i, .075, .03, [s * .19, 0, 0], 'copper', 12, 'x'),
    )),
    cyl('joint', .10, .28, [0, 0, 0], 'petrol', 14, 'x'),
    cyl('ramPin', .025, .20, [0, -.12, -.05], 'steel', 8, 'x'),
  ),
]);

const boom = pick([
  // Two poles with rungs between them, trussed by an iron rod over a king post; the stick swings between the poles.
  () => {
    const L = BOOM[0], mid = L * .46;
    return join(
      ends((s, i) => join(
        box('pole' + i, [.06, .13, L + .16], [s * .115, 0, L / 2], 'timber'),
        repeat(4, (k) => box('strap' + i + k, [.075, .148, .05], [s * .115, 0, .35 + k * 1.1], 'steel')),
        strut('rodA' + i, [s * .115, .06, .30], [s * .115, .34, mid], [.022, .022], 'steel'),
        strut('rodB' + i, [s * .115, .34, mid], [s * .115, .06, L - .25], [.022, .022], 'steel'),
        box('king' + i, [.05, .30, .06], [s * .115, .20, mid], 'timber_dark'),
      )),
      box('foot', [.20, .15, .12], [0, 0, .02], 'steel'),
      box('kingTie', [.24, .05, .05], [0, .335, mid], 'timber_dark'),
      repeat(5, (k) => box('rung' + k, [.19, .06, .06], [0, 0, .50 + k * .56], 'timber_light')),
      cyl('eye', .03, .32, [0, .09, L * .93], 'steel', 8, 'x'),
      cyl('tip', .035, .34, [0, 0, L], 'copper', 8, 'x'),
    );
  },
  // A riveted box, deep over the lift ram, ending in a fork that carries the stick.
  () => {
    const L = BOOM[1];
    return join(
      plateX('web', [[-.07, -.08], [.07, -.08], [.19, L * .28], [.12, L - .42], [-.09, L - .42], [-.13, L * .28]], 0, .15, 'petrol'),
      strut('flangeA', [0, .080, 0], [0, .200, L * .28], [.19, .025], 'steel'),
      strut('flangeB', [0, .200, L * .28], [0, .130, L - .44], [.19, .025], 'steel'),
      strut('flangeC', [0, -.135, L * .28], [0, -.097, L - .45], [.19, .025], 'steel'),
      repeat(5, (k) => box('rib' + k, [.17, .20, .035], [0, .02, L * .28 + .35 + k * .60], 'steel')),
      box('stripe', [.176, .13, .16], [0, .03, L * .60], 'tier'),
      ends((s, i) => join(
        plateX('fork' + i, [[-.10, L - .62], [.12, L - .62], [.09, L + .10], [-.09, L + .10]], s * .115, .045, 'petrol'),
        cyl('boss' + i, .075, .03, [s * .15, 0, L], 'copper', 10, 'x'),
        box('lug' + i, [.03, .13, .16], [s * .055, -.15, L * .25], 'steel'),
      )),
      cyl('eye', .05, .19, [0, 0, 0], 'steel', 10, 'x'),
      cyl('hose', .022, L * .55, [.055, .197, L * .57], 'rubber', 6),
      box('mount', [.12, .09, .20], [0, .16, L - 1.4], 'steel'),
    );
  },
  () => {
    const L = BOOM[2];
    return join(
      loft('shell', [[.05, .16, .18, .04], [L * .25, .20, .32, .07], [L * .70, .17, .22, .05], [L - .45, .15, .18, .04]], 'ivory'),
      ends((s, i) => join(
        strut('light' + i, [s * .097, .02, L * .28], [s * .084, .02, L * .68], [.012, .035], 'tier_lamp'),
        plateX('fork' + i, [[-.08, L - .65], [.08, L - .65], [.10, L], [.05, L + .09], [-.05, L + .09], [-.10, L]], s * .112, .05, 'ivory'),
        cyl('boss' + i, .075, .03, [s * .15, 0, L], 'copper', 12, 'x'),
      )),
      repeat(3, (k) => loft('collar' + k, [[1.35 + k * 1.75, .215, [.335, .30, .25][k], .06], [1.44 + k * 1.75, .215, [.335, .30, .25][k], .06]], 'petrol')),
      cyl('eye', .09, .20, [0, 0, 0], 'petrol', 12, 'x'),
      box('mount', [.10, .10, .16], [0, .13, L - 1.4], 'petrol'),
      box('lug', [.08, .12, .16], [0, -.17, L * .25], 'petrol'),
    );
  },
]);

// The lever's pin, which the second ram or rope pulls, is at (y .20, z -.40).
const saddle = pick([
  () => join(
    ends((s, i) => join(
      plateX('cheek' + i, [[-.13, -.18], [.10, -.20], [.10, .20], [-.13, .18]], s * .078, .022, 'steel'),
      plateX('lever' + i, [[.02, -.05], [.09, .02], [.23, -.38], [.17, -.43]], s * .066, .022, 'steel'),
    )),
    cyl('shaft', .035, .30, [0, -.12, 0], 'graphite', 8, 'x'),
    cyl('pinion', .10, .05, [.165, -.12, 0], 'poppy', 10, 'x'),
    box('plate', [.188, .03, .30], [0, .105, 0], 'timber_dark'),
    cyl('pin', .022, .19, [0, .20, -.40], 'copper', 8, 'x'),
  ),
  () => join(
    box('collar', [.178, .235, .36], [0, 0, 0], 'steel', .02),
    box('band', [.190, .247, .05], [0, 0, .12], 'copper', .02),
    ends((s, i) => plateX('lever' + i, [[.02, -.10], [.13, .10], [.24, -.38], [.17, -.45]], s * .06, .03, 'poppy')),
    cyl('pin', .03, .17, [0, .20, -.40], 'steel', 8, 'x'),
  ),
  () => join(
    loft('collar', [[-.22, .17, .20, .05], [0, .174, .26, .06], [.22, .17, .20, .05]], 'petrol'),
    loft('band', [[-.03, .184, .275, .06], [.03, .184, .275, .06]], 'tier_lamp'),
    plateX('lever', [[.04, -.10], [.12, .06], [.24, -.38], [.17, -.45]], 0, .07, 'poppy'),
    cyl('pin', .028, .13, [0, .20, -.40], 'copper', 10, 'x'),
  ),
]);

const stick = pick([
  () => join(
    box('pole', [.12, .15, STICK[0]], [0, 0, STICK[0] / 2], 'timber'),
    box('rack', [.05, .03, STICK[0] - .3], [0, -.085, STICK[0] / 2], 'graphite'),
    repeat(6, (k) => box('strap' + k, [.135, .165, .045], [0, 0, .15 + k * .69], 'steel')),
    box('tail', [.15, .18, .10], [0, 0, .02], 'timber_dark'),
  ),
  () => join(
    box('box', [.14, .17, STICK[1]], [0, 0, STICK[1] / 2], 'petrol'),
    box('rail', [.09, .19, STICK[1] - .1], [0, 0, STICK[1] / 2], 'steel'),
    box('tail', [.16, .20, .07], [0, 0, .01], 'graphite'),
    box('mouth', [.165, .20, .14], [0, 0, STICK[1] - .06], 'copper'),
    cyl('hose', .02, STICK[1] * .8, [.04, .11, STICK[1] * .5], 'rubber', 6),
  ),
  () => join(
    cyl('tube', .083, STICK[2], [0, 0, STICK[2] / 2], 'ivory', 12),
    cyl('tail', .088, .10, [0, 0, .03], 'petrol', 12),
    repeat(3, (k) => cyl('ring' + k, .0865, .035, [0, 0, 1.2 + k * 1.5], 'tier_lamp', 12)),
    cyl('mouth', .098, .16, [0, 0, STICK[2] - .06], 'petrol', 12),
  ),
]);

const stage = (i) => pick([
  () => join(
    box('pole', i ? [.07, .09, STAGE[0]] : [.09, .115, STAGE[0]], [0, 0, STAGE[0] / 2], i ? 'steel' : 'timber_light'),
    box('mouth', i ? [.10, .12, .07] : [.125, .15, .09], [0, 0, STAGE[0] - .03], i ? 'copper' : 'steel'),
  ),
  () => join(
    box('tube', i ? [.075, .09, STAGE[1]] : [.105, .13, STAGE[1]], [0, 0, STAGE[1] / 2], i ? 'ivory' : 'steel'),
    box('mouth', i ? [.10, .12, .08] : [.14, .165, .11], [0, 0, STAGE[1] - .03], i ? 'steel' : 'copper'),
  ),
  () => join(
    cyl('tube', i ? .043 : .062, STAGE[2], [0, 0, STAGE[2] / 2], i ? 'copper' : 'steel', 10),
    cyl('mouth', i ? .06 : .078, .10, [0, 0, STAGE[2] - .04], i ? 'petrol' : 'ivory', 10),
  ),
]);

// Mk1's rope tackles: a block at each end of the run, their hooks on the pins (the engine draws the ropes between).
const block = () => join(
  strut('hook', [0, 0, -.02], [0, 0, .10], [.03, .03], 'steel'),
  ends((s, i) => box('cheek' + i, [.02, .11, .18], [s * .045, 0, .16], 'timber_dark')),
  cyl('sheave', .065, .05, [0, 0, .17], 'poppy', 10, 'x'),
  cyl('axle', .02, .13, [0, 0, .17], 'copper', 6, 'x'),
);
const barrel = pick([
  block,
  () => join(
    cyl('eye', .055, .09, [0, 0, 0], 'steel', 8, 'x'),
    cyl('tube', .058, .92, [0, 0, .50], 'ivory', 10),
    cyl('gland', .068, .07, [0, 0, .975], 'copper', 10),
  ),
  () => join(
    cyl('eye', .05, .09, [0, 0, 0], 'copper', 8, 'x'),
    cyl('tube', .045, .92, [0, 0, .50], 'petrol', 10),
    cyl('line', .049, .03, [0, 0, .80], 'tier_lamp', 10),
  ),
]);
const rod = pick([
  block,
  () => join(cyl('eye', .05, .085, [0, 0, 0], 'steel', 8, 'x'), cyl('rod', .032, 1.0, [0, 0, .50], 'steel', 8)),
  () => join(cyl('eye', .045, .085, [0, 0, 0], 'copper', 8, 'x'), cyl('rod', .025, 1.0, [0, 0, .50], 'copper', 8)),
]);

const rotator = pick([
  () => join(
    box('yoke', [.17, .13, .09], [0, 0, .02], 'steel'),
    cyl('swivel', .06, .12, [0, 0, .10], 'copper', 8),
    strut('shank', [0, 0, .14], [0, 0, .46], [.05, .05], 'graphite'),
    ringX('ring', .075, .04, .035, [0, 0, .50], 'steel', 10),
  ),
  () => join(
    box('yoke', [.15, .16, .12], [0, 0, 0], 'petrol', .03),
    cyl('motor', .10, .15, [0, 0, .13], 'graphite', 12),
    cyl('band', .107, .04, [0, 0, .13], 'copper', 12),
    ends((s, i) => box('link' + i, [.03, .08, .36], [s * .06, 0, .36], 'poppy')),
    cyl('pin', .03, .17, [0, 0, .52], 'steel', 8, 'x'),
  ),
  () => join(
    solid('cap', 'cone(.06,.095,.12,segs=12)', 'ivory'),
    cyl('line', .10, .025, [0, 0, .075], 'tier_lamp', 12),
    cyl('joint', .09, .12, [0, 0, .14], 'petrol', 12),
    cyl('neck', .045, .34, [0, 0, .36], 'copper', 10),
  ),
]);

// Every head keeps its rollers at (+-.47, .32), its claws' hinges at (+-.34, .50) and its saw's pivot at (.40, .42, -.50).
const head = pick([
  () => join(
    box('block', [.60, .32, .62], [0, .68, .02], 'timber'),
    repeat(2, (k) => box('band' + k, [.62, .34, .06], [0, .68, k ? .24 : -.16], 'steel')),
    box('cap', [.34, .24, .08], [0, .70, .37], 'timber_dark'),
    ringX('eye', .075, .035, .05, [0, .70, .45], 'steel', 10),
    ends((s, i) => join(
      box('arm' + i, [.16, .07, .50], [s * .37, .47, 0], 'steel'),
      cyl('roller' + i, .10, .40, [s * .47, .32, 0], 'graphite', 8),
      repeat(3, (k) => cyl('spike' + i + k, .122, .04, [s * .47, .32, -.14 + k * .14], 'copper', 8)),
      cyl('hinge' + i, .035, .68, [s * .34, .50, 0], 'copper', 8),
    )),
    box('sawPost', [.10, .12, .16], [.40, .45, -.42], 'timber_dark'),
    cyl('sawPin', .035, .15, [.40, .42, -.49], 'steel', 8),
  ),
  () => join(
    box('body', [.60, .32, .70], [0, .69, .02], 'poppy', .05),
    box('back', [.40, .09, .46], [0, .875, .02], 'graphite', .02),
    repeat(3, (k) => box('fin' + k, [.36, .03, .035], [0, .93, -.12 + k * .13], 'steel')),
    box('stripe', [.61, .33, .06], [0, .69, -.24], 'tier', .05),
    box('valves', [.30, .22, .12], [0, .70, .42], 'graphite'),
    ends((s, i) => join(
      box('arm' + i, [.18, .09, .16], [s * .37, .44, .0], 'petrol'),
      cyl('roller' + i, .105, .44, [s * .47, .32, 0], 'rubber', 10),
      repeat(5, (k) => solid('bar' + i + k, `box(.03,.235,.42) | rot(0,0,${k * 36}) | move(${s * .47},.32,0)`, 'steel')),
      cyl('hinge' + i, .04, .70, [s * .34, .50, 0], 'steel', 8),
    )),
    box('sawBox', [.50, .32, .15], [0, .54, -.46], 'petrol', .03),
    cyl('sawHub', .07, .09, [.40, .42, -.50], 'copper', 10),
  ),
  () => join(
    loft('shell', [[-.38, .50, .26, .08], [-.10, .62, .36, .11], [.26, .56, .32, .10], [.42, .30, .20, .06]], 'ivory').replace(' | mat', ' | move(0,.69,0) | mat'),
    loft('line', [[.05, .625, .365, .11], [.085, .622, .362, .11]], 'tier_lamp').replace(' | mat', ' | move(0,.69,0) | mat'),
    cyl('neck', .075, .10, [0, .70, .46], 'copper', 12),
    cyl('eyeRim', .085, .05, [0, .51, .06], 'petrol', 14, 'y'),
    cyl('eye', .06, .07, [0, .51, .06], 'glass', 12, 'y'),
    ends((s, i) => join(
      box('arm' + i, [.17, .07, .12], [s * .37, .45, 0], 'petrol', .02),
      cyl('roller' + i, .11, .40, [s * .47, .32, 0], 'graphite', 12),
      cyl('rollerA' + i, .12, .05, [s * .47, .32, .17], 'copper', 12),
      cyl('rollerB' + i, .12, .05, [s * .47, .32, -.17], 'copper', 12),
      cyl('hinge' + i, .035, .66, [s * .34, .50, 0], 'steel', 8),
    )),
    box('sawArm', [.16, .22, .10], [.33, .52, -.41], 'petrol', .03),
    cyl('sawHub', .075, .10, [.40, .42, -.47], 'copper', 12),
  ),
]);

const claws = (fn) => join(repeat(2, (k) => fn(k ? .285 : -.285, k)));
const claw = pick([
  () => join(
    claws((z, k) => join(
      plateZ('hook' + k, [[-.04, .03], [.07, .04], [.26, -.22], [.27, -.56], [.10, -.86], [-.20, -.97], [.02, -.80], [.17, -.53], [.16, -.25]], z, .045, 'poppy'),
      box('strap' + k, [.05, .10, .06], [.215, -.40, z], 'steel'),
    )),
    cyl('tie', .022, .56, [.215, -.40, 0], 'steel', 6),
  ),
  () => join(
    claws((z, k) => join(
      plateZ('hook' + k, [[-.05, .05], [.09, .05], [.29, -.20], [.31, -.55], [.13, -.88], [-.19, -1.0], [-.01, -.82], [.18, -.53], [.17, -.25]], z, .06, 'poppy'),
      box('wear' + k, [.03, .30, .075], [.297, -.38, z], 'steel'),
    )),
    box('tie', [.05, .12, .56], [.22, -.30, 0], 'graphite'),
  ),
  () => join(
    // Petals: broad at the hinge, folding round the trunk to a point.
    claws((z, k) => join(
      plateZ('petal' + k, [[-.06, .05], [.06, .06], [.24, -.14], [.31, -.42], [.24, -.72], [.03, -.94], [-.21, -1.0], [-.02, -.82], [.13, -.62], [.17, -.40], [.10, -.18]], z, .05, 'poppy'),
      plateZ('edge' + k, [[.10, -.02], [.255, -.16], [.325, -.42], [.27, -.66], [.28, -.42], [.22, -.18]], z, .066, 'copper'),
    )),
    cyl('tie', .03, .55, [.21, -.30, 0], 'petrol', 8),
  ),
]);

const saw = pick([
  // A frame saw: it strokes along itself as it goes through the cut.
  () => join(
    box('blade', [1.02, .07, .010], [.52, .09, 0], 'steel'),
    repeat(12, (k) => solid('tooth' + k, `box(.05,.05,.018) | rot(0,0,45) | move(${(.09 + k * .078).toFixed(3)},.125,0)`, 'copper')),
    ends((s, i) => box('arm' + i, [.05, .34, .05], [i ? 1.04 : .0, -.04, 0], 'timber')),
    box('stretcher', [1.02, .045, .045], [.52, -.10, 0], 'timber_light'),
    cyl('cord', .016, 1.02, [.52, -.19, 0], 'rope', 6, 'x'),
  ),
  () => join(
    plateZ('bar', [[-.02, -.055], [.94, -.05], [1.03, 0], [.94, .05], [-.02, .055]], 0, .022, 'steel'),
    repeat(2, (k) => box('chain' + k, [.92, .022, .036], [.48, k ? .058 : -.058, 0], 'graphite')),
    repeat(9, (k) => box('tooth' + k, [.04, .03, .044], [.07 + k * .10, .075, 0], 'copper')),
    cyl('drive', .085, .05, [0, 0, 0], 'poppy', 10),
  ),
  () => join(
    box('arm', [.56, .10, .05], [.27, 0, .045], 'petrol', .02),
    cyl('disc', .32, .016, [.58, 0, 0], 'steel', 24),
    repeat(16, (k) => solid('tooth' + k, `box(.07,.045,.024) | move(.32,0,0) | rot(0,0,${k * 22.5}) | move(.58,0,0)`, 'copper')),
    cyl('hub', .085, .08, [.58, 0, .02], 'poppy', 14),
    cyl('ring', .20, .026, [.58, 0, 0], 'tier_lamp', 20),
  ),
]);

const piece = (mesh) => ({mesh, budgetClass: 'common'});
export const crane = {
  turret: piece(turret), boom: piece(boom), saddle: piece(saddle), stick: piece(stick), inner: piece(stage(0)), outer: piece(stage(1)),
  barrel: piece(barrel), rod: piece(rod), rotator: piece(rotator), head: piece(head), claw: piece(claw), saw: piece(saw),
};
