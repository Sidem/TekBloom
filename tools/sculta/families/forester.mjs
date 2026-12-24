// Forester Mk1-Mk3 (FORESTER, 1x1x1 at the edge of its patch, the patch towards +y): the carrier the crane stands on. Mk1 a
// log sled with a motor under a shingle roof, Mk2 a steel crawler with a glazed cab, Mk3 an ivory walker on four legs.
// The crane and its head are forester-components.mjs.
// Fixed by factory/process/forester/view.rs (game frame): the crane's pivot (`PIVOT`: the turret turns on the ring at
// (0, .2), its underside at z -.005), the log bunk (`BUNK`: logs lie on z -.13 over x -.42..-.06, y -.4..0) and the
// status lamp on its post at (.42, .3, -.14).
import {box, cyl, solid, repeat, join} from '../components.mjs';
import {strut} from '../quarry-components.mjs';
import {crane, plateX, plateZ, loft} from '../forester-components.mjs';

export const block = 'FORESTER';
export const label = 'Forester';
export const tiers = 3;
export const budgetClass = 'common';

const ends = (fn) => repeat(2, (i) => fn(i ? 1 : -1, i));
const corners = (fn) => repeat(4, (i) => fn(i % 2 ? 1 : -1, i > 1 ? 1 : -1, i));

const carriers = [
  () => join(
    // Two runners with turned-up noses under a plank deck.
    ends((s, i) => join(
      plateX('runner' + i, [[-.46, -.36], [-.48, -.27], [.48, -.27], [.46, -.36], [.36, -.487], [-.36, -.487]], s * .36, .15, 'timber_dark'),
      box('shoe' + i, [.165, .74, .02], [s * .36, 0, -.488], 'steel'),
      box('runnerStrap' + i, [.162, .05, .245], [s * .36, -.20, -.383], 'steel'),
    )),
    repeat(2, (k) => box('sill' + k, [.60, .10, .10], [0, k ? .30 : -.30, -.335], 'timber')),
    repeat(6, (k) => box('plank' + k, [.94, .150, .05], [0, -.39 + k * .156, -.245], k % 2 ? 'timber' : 'timber_light')),
    box('band', [.955, .03, .06], [0, -.472, -.245], 'tier'),
    box('bandB', [.955, .03, .06], [0, .472, -.245], 'tier'),
    cyl('bearing', .20, .20, [0, .2, -.12], 'timber_dark', 12),
    cyl('bearingBand', .212, .05, [0, .2, -.12], 'steel', 12),
    // The bunk: bolsters and four stakes held by chains.
    repeat(2, (k) => box('bolster' + k, [.42, .06, .06], [-.24, k ? -.07 : -.33, -.19], 'timber_dark')),
    repeat(4, (k) => box('stake' + k, [.04, .05, .33], [k % 2 ? -.045 : -.435, k > 1 ? -.07 : -.33, -.05], 'timber')),
    // The motor and its gear, open to the sides under a shingle roof.
    corners((x, y, i) => box('post' + i, [.04, .04, .46], [.27 + x * .16, -.20 + y * .19, .0], 'timber')),
    cyl('motor', .095, .22, [.25, -.20, -.12], 'petrol', 12, 'y'),
    repeat(3, (k) => cyl('rib' + k, .108, .022, [.25, -.27 + k * .07, -.12], 'steel', 12, 'y')),
    cyl('bell', .08, .05, [.25, -.335, -.12], 'copper', 12, 'y'),
    cyl('gear', .115, .03, [.25, -.055, -.12], 'copper', 12, 'y'),
    plateX('gable', [[-.40, .22], [0, .22], [-.20, .39]], .27, .34, 'timber_light'),
    ends((s, i) => join(
      strut('roof' + i, [.27, -.20 + s * .255, .185], [.27, -.20, .405], [.44, .03], 'timber_dark'),
      repeat(2, (k) => strut('course' + i + k, [.27, -.20 + s * (.25 - k * .11), .205 + k * .095], [.27, -.20 + s * (.17 - k * .11), .274 + k * .095], [.452, .035], 'firebrick')),
    )),
    box('ridge', [.46, .05, .035], [.27, -.20, .415], 'copper'),
    box('lampPost', [.05, .05, .08], [.42, .30, -.21], 'timber_dark'),
    // An axe left in a stump on the deck.
    cyl('stump', .055, .10, [-.40, .33, -.17], 'timber_dark', 8),
    strut('haft', [-.40, .33, -.11], [-.40, .44, .06], [.018, .024], 'timber_light'),
    box('axe', [.03, .10, .06], [-.40, .325, -.10], 'steel'),
  ),
  () => join(
    // Crawler tracks: a belt round two wheels, with cleats.
    ends((s, i) => join(
      plateX('track' + i, [[-.40, -.5], [.40, -.5], [.48, -.42], [.48, -.36], [.40, -.28], [-.40, -.28], [-.48, -.36], [-.48, -.42]], s * .385, .17, 'rubber'),
      repeat(7, (k) => box('cleat' + i + k, [.185, .045, .245], [s * .385, -.36 + k * .12, -.387], 'graphite')),
      repeat(3, (k) => cyl('wheel' + i + k, .072, .20, [s * .385, -.30 + k * .30, -.39], 'steel', 10, 'x')),
      repeat(3, (k) => cyl('hub' + i + k, .03, .215, [s * .385, -.30 + k * .30, -.39], 'copper', 8, 'x')),
    )),
    box('chassis', [.58, .86, .16], [0, 0, -.36], 'graphite'),
    box('hull', [.94, .90, .09], [0, 0, -.23], 'petrol', .05),
    box('stripe', [.955, .915, .026], [0, 0, -.23], 'tier', .05),
    cyl('ring', .22, .20, [0, .2, -.11], 'steel', 16),
    repeat(8, (k) => solid('bolt' + k, `cyl(.018,.03,segs=6) | move(.235,0,0) | rot(0,0,${k * 45 + 22}) | move(0,.2,-.171)`, 'copper')),
    // The bunk: steel cradles with raked stakes.
    repeat(2, (k) => join(
      box('cradle' + k, [.41, .05, .055], [-.24, k ? -.07 : -.33, -.165], 'steel'),
      strut('stakeA' + k, [-.425, k ? -.07 : -.33, -.17], [-.455, k ? -.07 : -.33, .17], [.035, .05], 'steel'),
      strut('stakeB' + k, [-.055, k ? -.07 : -.33, -.17], [-.025, k ? -.07 : -.33, .17], [.035, .05], 'steel'),
    )),
    // The cab: glass on three sides in a petrol frame, a grab rail and a work light.
    box('cabSill', [.36, .44, .10], [.27, -.20, -.14], 'petrol', .02),
    box('glass', [.31, .39, .26], [.27, -.20, .03], 'glass'),
    corners((x, y, i) => box('pillar' + i, [.035, .035, .28], [.27 + x * .15, -.20 + y * .19, .035], 'petrol')),
    box('pillarMid', [.325, .03, .255], [.27, -.13, .035], 'petrol'),
    loft('roof', [[0, .41, .49, .04], [.05, .37, .45, .06]], 'ivory').replace(' | mat', ' | move(.27,-.20,.165) | mat'),
    box('visor', [.35, .05, .03], [.27, .055, .16], 'petrol'),
    ends((s, i) => join(
      cyl('light' + i, .035, .05, [.27 + s * .12, .035, .245], 'graphite', 8, 'y'),
      cyl('lens' + i, .028, .062, [.27 + s * .12, .037, .245], 'copper', 8, 'y'),
    )),
    cyl('rail', .012, .34, [.462, -.20, -.02], 'steel', 6, 'y'),
    // Oil tank and filler beside the ring.
    cyl('tank', .075, .24, [-.33, .24, -.11], 'copper', 10, 'y'),
    repeat(2, (k) => cyl('hoop' + k, .083, .025, [-.33, .18 + k * .12, -.11], 'graphite', 10, 'y')),
    cyl('filler', .025, .06, [-.33, .24, -.02], 'steel', 8),
    box('lampPost', [.06, .07, .06], [.42, .30, -.185], 'graphite'),
  ),
  () => join(
    // Four jointed legs: thigh, knee, shin and a round pad.
    corners((x, y, i) => join(
      solid('thigh' + i, `loft([(0,[(-.05,-.045),(.05,-.045),(.05,.045),(-.05,.045)]),(.30,[(-.035,-.035),(.035,-.035),(.035,.035),(-.035,.035)])]) | rot(0,62,0) | rot(0,0,${Math.round(Math.atan2(y, x) * 180 / Math.PI)}) | move(${x * .17},${y * .17},-.30)`, 'ivory'),
      solid('knee' + i, `cyl(.055,.10,segs=10) | rot(90,0,0) | rot(0,0,${Math.round(Math.atan2(y, x) * 180 / Math.PI)}) | move(${x * .355},${y * .355},-.165)`, 'copper'),
      solid('shin' + i, `loft([(0,[(-.03,-.03),(.03,-.03),(.03,.03),(-.03,.03)]),(.28,[(-.045,-.04),(.045,-.04),(.045,.04),(-.045,.04)])]) | move(${x * .39},${y * .39},-.46)`, 'petrol'),
      cyl('pad' + i, .085, .04, [x * .395, y * .395, -.48], 'graphite', 10),
      cyl('padLight' + i, .062, .016, [x * .395, y * .395, -.456], 'tier_lamp', 10),
    )),
    // The hull: a low shell with a light line and a petrol belly.
    loft('belly', [[-.40, .44, .52, .12], [-.27, .74, .84, .16]], 'petrol'),
    loft('hull', [[-.275, .80, .90, .18], [-.20, .86, .94, .19], [-.13, .74, .84, .17]], 'ivory'),
    loft('line', [[-.212, .870, .950, .19], [-.188, .870, .950, .19]], 'tier_lamp'),
    cyl('ring', .235, .13, [0, .2, -.075], 'petrol', 18),
    cyl('ringTrim', .245, .025, [0, .2, -.085], 'copper', 18),
    // The bunk: two pairs of curved ribs like open petals.
    repeat(2, (k) => join(
      box('bolster' + k, [.38, .065, .03], [-.24, k ? -.07 : -.33, -.137], 'petrol'),
      plateY('ribA' + k, [[-.40, -.14], [-.44, -.02], [-.42, .16], [-.445, .16], [-.475, -.02], [-.44, -.14]], k ? -.07 : -.33, .05, 'ivory'),
      plateY('ribB' + k, [[-.08, -.14], [-.04, -.14], [-.005, -.02], [-.035, .16], [-.06, .16], [-.04, -.02]], k ? -.07 : -.33, .05, 'ivory'),
    )),
    // Its sensor head where a cab would be: a glass dome in an ivory collar, a pair of eyes and an aerial.
    loft('neck', [[0, .30, .36, .08], [.14, .26, .32, .08]], 'ivory').replace(' | mat', ' | move(.25,-.21,-.135) | mat'),
    cyl('collar', .145, .035, [.25, -.21, .02], 'copper', 14),
    solid('dome', 'cone(.13,.105,.09,segs=14) | move(.25,-.21,.08)', 'glass'),
    solid('domeTop', 'cone(.105,.05,.05,segs=14) | move(.25,-.21,.149)', 'glass'),
    cyl('crown', .052, .02, [.25, -.21, .183], 'ivory', 10),
    ends((s, i) => join(
      cyl('socket' + i, .042, .04, [.25 + s * .075, -.02, -.065], 'petrol', 12, 'y'),
      cyl('eye' + i, .028, .05, [.25 + s * .075, -.02, -.065], 'tier_lamp', 10, 'y'),
    )),
    cyl('aerial', .01, .24, [.385, -.36, -.01], 'steel', 6),
    cyl('aerialTip', .022, .03, [.385, -.36, .12], 'copper', 8),
    box('lampPost', [.07, .08, .04], [.42, .30, -.165], 'petrol'),
  ),
];
/** A plate `deep` along y at `y`, its outline in (x, z). */
function plateY(name, points, y, deep, mat) {
  return plateZ(name, points, 0, deep, mat).replace(' | move(0,0,0)', ` | rot(90,0,0) | move(0,${y},0)`);
}
export const body = (t) => carriers[t]();
export const attachments = crane;
