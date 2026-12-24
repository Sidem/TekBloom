// The quarry's gantry and tools, per Mk: Mk1 a timber cable rig that drops a chisel, Mk2 a riveted steel gantry with an
// auger drill, Mk3 an ivory portal with a twin-wheel trench cutter. `factory/quarry/model.rs` stands them round the pit.
// Frames (Z up, the pit side is +y): `post` and `stem` are 1 long along z and `beam` and `wale` 1 long along x, all
// centred, and the engine stretches them to fill a run; `foot` stands on z = 0; `cap` is centred where the beams cross
// on a post, its braces towards +x and +y; `truck` and `trolley` ride along y;
// `guide` stands on the beam above the station; `tool` and `cutter` have the rock's face
// at z = 0. Keep the modules (post, beam, wale, stem) within the belt budget: a deep pit repeats them many times.
import {box, cyl, pipe, solid, repeat, join} from './components.mjs';

/** A bar from point `a` to `b` in the y-z plane (same x) or the x-z plane (same y), `w` along x and `d` along y. */
export function strut(name, a, b, [w, d], mat) {
  const [dx, dy, dz] = b.map((v, i) => v - a[i]);
  const deg = (r) => +(r * 180 / Math.PI).toFixed(3);
  const turn = Math.abs(dx) > 1e-9 ? `rot(0,${deg(Math.atan2(dx, dz))},0)` : `rot(${deg(Math.atan2(-dy, dz))},0,0)`;
  const mid = a.map((v, i) => +((v + b[i]) / 2).toFixed(5));
  return solid(name, `box(${w},${d},${Math.hypot(dx, dy, dz).toFixed(5)}) | ${turn} | move(${mid})`, mat);
}
/** A ring about the x axis. */
export const ringX = (name, r, inner, wide, [x, y, z], mat, seg = 16) =>
  solid(name, `pipe(${r},${inner},${wide},segs=${seg}) | rot(0,90,0) | move(${x},${y},${z})`, mat);
/** A box at radius `r` from the x axis through (y, z), turned `deg` about it: `size` is [along x, tangential, radial]. */
export const aboutX = (name, size, x, r, deg, mat) =>
  solid(name, `box(${size}) | move(0,0,${r}) | rot(${deg},0,0) | move(${x},0,0)`, mat);

const pick = (list) => (t) => list[t]();

const post = pick([
  () => join(
    box('log', [.25, .25, 1], [0, 0, 0], 'timber'),
    box('strap', [.275, .275, .06], [0, 0, .08], 'steel'),
    box('scarf', [.262, .262, .022], [0, 0, -.38], 'timber_dark'),
  ),
  () => join(
    box('web', [.05, .20, .99], [0, 0, 0], 'steel'),
    repeat(2, (i) => box('flange' + i, [.28, .05, 1], [0, i ? .115 : -.115, 0], 'petrol')),
    box('stiffener', [.25, .18, .045], [0, 0, 0], 'steel'),
    box('splice', [.20, .30, .13], [0, 0, -.32], 'graphite'),
  ),
  () => join(
    cyl('tube', .115, 1, [0, 0, 0], 'ivory', 8),
    cyl('ring', .128, .028, [0, 0, .12], 'tier_lamp', 8),
    box('collar', [.27, .27, .10], [0, 0, -.40], 'petrol'),
  ),
]);

const beam = pick([
  () => join(
    box('log', [1, .22, .22], [0, 0, 0], 'timber'),
    box('strap', [.06, .245, .245], [.18, 0, 0], 'steel'),
    box('rail', [1, .07, .05], [0, 0, .135], 'steel'),
  ),
  () => join(
    repeat(2, (i) => box('chord' + i, [1, .20, .045], [0, 0, i ? .105 : -.105], 'petrol')),
    strut('laceA', [-.45, 0, -.085], [-.01, 0, .085], [.05, .06], 'steel'),
    strut('laceB', [.45, 0, -.085], [.01, 0, .085], [.05, .06], 'steel'),
    box('rail', [1, .07, .05], [0, 0, .156], 'steel'),
  ),
  () => join(
    box('girder', [1, .18, .20], [0, 0, .01], 'ivory'),
    box('lip', [.99, .23, .045], [0, 0, -.108], 'petrol'),
    box('line', [.55, .19, .028], [0, 0, .035], 'tier_lamp'),
    box('rail', [1, .07, .05], [0, 0, .135], 'copper'),
  ),
]);

const wale = pick([
  () => join(
    box('plankA', [1, .15, .10], [0, 0, .054], 'timber'),
    box('plankB', [1, .17, .10], [0, 0, -.054], 'timber_dark'),
    box('cleat', [.05, .20, .23], [.12, 0, 0], 'steel'),
  ),
  () => join(
    box('channel', [.99, .10, .20], [0, 0, 0], 'petrol'),
    repeat(2, (i) => box('flange' + i, [1, .19, .035], [0, 0, i ? .10 : -.10], 'steel')),
  ),
  () => join(
    box('rail', [1, .15, .15], [0, 0, 0], 'ivory'),
    box('light', [.99, .165, .03], [0, 0, 0], 'tier_lamp'),
  ),
]);

const foot = pick([
  () => join(
    box('sill', [.62, .30, .13], [0, 0, .065], 'timber_dark'),
    box('cross', [.30, .62, .11], [0, 0, .055], 'timber_dark'),
    box('shoe', [.33, .33, .20], [0, 0, .16], 'steel', .03),
    repeat(2, (i) => cyl('peg' + i, .022, .36, [i ? .08 : -.08, 0, .19], 'copper', 6, 'y')),
  ),
  () => join(
    box('plate', [.60, .60, .05], [0, 0, .025], 'steel', .05),
    repeat(2, (i) => solid('gussetX' + i, `extrude2d([(.10,.05),(.27,.05),(.10,.34)],-.02,.02) | rot(90,0,0) | rot(0,0,${i * 180})`, 'petrol')),
    repeat(2, (i) => solid('gussetY' + i, `extrude2d([(.12,.05),(.27,.05),(.12,.34)],-.02,.02) | rot(90,0,0) | rot(0,0,${90 + i * 180})`, 'petrol')),
    repeat(4, (i) => cyl('bolt' + i, .035, .04, [i % 2 ? .21 : -.21, i > 1 ? .21 : -.21, .068], 'copper', 6)),
  ),
  () => join(
    cyl('pad', .29, .07, [0, 0, .035], 'petrol', 12),
    cyl('trim', .25, .035, [0, 0, .085], 'copper', 12),
    solid('bell', 'cone(.21,.13,.20,segs=12) | move(0,0,.20)', 'ivory'),
  ),
]);

const cap = pick([
  () => join(
    box('head', [.33, .33, .30], [0, 0, 0], 'timber_dark', .03),
    box('band', [.35, .35, .05], [0, 0, -.08], 'steel', .03),
    strut('braceX', [.06, 0, -.80], [.70, 0, -.12], [.11, .12], 'timber_light'),
    strut('braceY', [0, .06, -.80], [0, .70, -.12], [.12, .11], 'timber_light'),
    solid('peak', 'cone(.20,.03,.16,segs=4) | rot(0,0,45) | move(0,0,.23)', 'copper'),
    repeat(2, (i) => cyl('pin' + i, .03, .37, [0, 0, .02], 'copper', 6, i ? 'x' : 'y')),
  ),
  () => join(
    box('joint', [.36, .36, .36], [0, 0, 0], 'petrol', .04),
    box('band', [.38, .38, .05], [0, 0, .06], 'tier', .04),
    solid('kneeX', 'extrude2d([(.12,-.15),(.66,-.15),(.12,-.72)],-.025,.025) | rot(90,0,0)', 'steel'),
    solid('kneeY', 'extrude2d([(.13,-.15),(.66,-.15),(.13,-.72)],-.025,.025) | rot(90,0,0) | rot(0,0,90)', 'steel'),
    repeat(4, (i) => cyl('bolt' + i, .035, .03, [i % 2 ? .11 : -.11, i > 1 ? .11 : -.11, .192], 'copper', 6)),
    // A work light looks down into the pit.
    solid('hood', 'cone(.12,.06,.12,segs=8) | move(.27,.27,-.22)', 'graphite'),
    box('hoodArm', [.05, .26, .05], [.27, .17, -.14], 'graphite'),
  ),
  () => join(
    cyl('node', .23, .34, [0, 0, 0], 'ivory', 12),
    cyl('trim', .245, .045, [0, 0, -.10], 'copper', 12),
    cyl('lamp', .238, .03, [0, 0, .05], 'tier_lamp', 12),
    solid('dome', 'cone(.20,.07,.12,segs=12) | move(0,0,.23)', 'petrol'),
    strut('armX', [.05, 0, -.58], [.56, 0, -.12], [.09, .09], 'ivory'),
    strut('armY', [0, .05, -.58], [0, .56, -.12], [.09, .09], 'ivory'),
    cyl('sleeve', .15, .10, [0, 0, -.56], 'petrol', 12),
  ),
]);

const wheels = (mat, hub) => repeat(2, (i) => join(
  cyl('wheel' + i, .115, .10, [0, i ? .28 : -.28, -.01], mat, 12, 'x'),
  cyl('hub' + i, .045, .36, [0, i ? .28 : -.28, -.01], hub, 8, 'x'),
));
const truck = pick([
  () => join(
    repeat(2, (i) => box('cheek' + i, [.075, .92, .17], [i ? .115 : -.115, 0, .035], 'timber_light')),
    box('saddle', [.32, .30, .10], [0, 0, .15], 'timber_dark'),
    wheels('graphite', 'copper'),
  ),
  () => join(
    repeat(2, (i) => box('cheek' + i, [.06, .94, .20], [i ? .12 : -.12, 0, .04], 'petrol', .02)),
    box('saddle', [.34, .46, .08], [0, 0, .17], 'steel'),
    repeat(2, (i) => box('bumper' + i, [.31, .05, .12], [0, i ? .485 : -.485, .04], 'poppy')),
    wheels('graphite', 'steel'),
  ),
  () => join(
    solid('shell', 'loft([(-.03,[(-.17,-.50),(.17,-.50),(.17,.50),(-.17,.50)]),(.20,[(-.13,-.34),(.13,-.34),(.13,.34),(-.13,.34)])])', 'ivory'),
    box('skirt', [.345, .90, .035], [0, 0, -.035], 'petrol'),
    repeat(2, (i) => box('fold' + i, [.30, .05, .075], [0, i ? .49 : -.49, .015], 'poppy', .02)),
    wheels('graphite', 'copper'),
  ),
]);

const trolley = pick([
  // A plank deck with a sheave between two cheeks: the rope comes in from the frame and drops to the chisel.
  () => join(
    repeat(4, (i) => box('plank' + i, [.80, .17, .06], [0, -.285 + i * .19, .19], i % 2 ? 'timber' : 'timber_light')),
    repeat(2, (i) => box('sill' + i, [.09, .82, .07], [i ? .30 : -.30, 0, .13], 'timber_dark')),
    repeat(2, (i) => solid('cheek' + i, `extrude2d([(-.17,.20),(.17,.20),(.07,.62),(-.07,.62)],-.02,.02) | rot(90,0,0) | rot(0,0,90) | move(${i ? .10 : -.10},0,0)`, 'steel')),
    ringX('sheave', .17, .10, .05, [0, 0, .52], 'copper'),
    ringX('sheaveLip', .19, .15, .018, [.038, 0, .52], 'poppy'),
    ringX('sheaveLipB', .19, .15, .018, [-.038, 0, .52], 'poppy'),
    cyl('sheaveHub', .055, .06, [0, 0, .52], 'graphite', 8, 'x'),
    cyl('axle', .028, .30, [0, 0, .52], 'graphite', 8, 'x'),
    repeat(3, (i) => box('spoke' + i, [.03, .24, .03], [0, 0, .52], 'copper').replace(' | move', ` | rot(${i * 60},0,0) | move`)),
    pipe('fairlead', .10, .055, .16, [0, 0, .08], 'steel', 10),
    // A sack of ballast and a coil on the deck.
    box('ballast', [.20, .26, .16], [-.27, .12, .30], 'rope', .05),
    pipe('coil', .11, .05, .07, [.27, -.18, .255], 'rope', 10),
  ),
  // The rotary head: a ribbed hydraulic motor between two feed cylinders.
  () => join(
    box('deck', [.82, .82, .07], [0, 0, .19], 'steel', .06),
    box('deckBand', [.835, .835, .025], [0, 0, .19], 'tier', .06),
    cyl('motor', .20, .34, [0, 0, .395], 'petrol', 14),
    repeat(3, (i) => cyl('rib' + i, .222, .028, [0, 0, .31 + i * .085], 'graphite', 14)),
    cyl('cap', .15, .06, [0, 0, .595], 'copper', 14),
    cyl('swivel', .055, .10, [0, 0, .67], 'steel', 8),
    repeat(2, (i) => {
      const x = i ? .315 : -.315;
      return join(
        cyl('feed' + i, .062, .38, [x, 0, .39], 'ivory', 10),
        cyl('gland' + i, .076, .05, [x, 0, .60], 'copper', 10),
        cyl('rod' + i, .032, .22, [x, 0, .72], 'steel', 8),
        box('clevis' + i, [.10, .10, .05], [x, 0, .845], 'poppy', .02),
      );
    }),
    box('valves', [.24, .10, .14], [0, -.31, .29], 'copper'),
    repeat(3, (i) => box('spool' + i, [.04, .14, .05], [-.075 + i * .075, -.32, .31], 'graphite')),
    cyl('chuck', .17, .24, [0, 0, .04], 'graphite', 12),
    cyl('chuckRing', .185, .06, [0, 0, -.02], 'copper', 12),
  ),
  // A smooth servo carriage with two winches and a sensor dome.
  () => join(
    solid('shell', 'loft([(.15,[(-.42,-.36),(-.36,-.42),(.36,-.42),(.42,-.36),(.42,.36),(.36,.42),(-.36,.42),(-.42,.36)]),(.44,[(-.30,-.26),(-.26,-.30),(.26,-.30),(.30,-.26),(.30,.26),(.26,.30),(-.26,.30),(-.30,.26)])])', 'ivory'),
    box('skirt', [.86, .86, .05], [0, 0, .15], 'petrol', .08),
    box('line', [.875, .875, .022], [0, 0, .15], 'tier_lamp', .08),
    repeat(2, (i) => join(
      cyl('winch' + i, .10, .30, [0, i ? .23 : -.23, .49], 'graphite', 12, 'x'),
      repeat(2, (j) => cyl('cheek' + i + j, .13, .035, [j ? .16 : -.16, i ? .23 : -.23, .49], 'poppy', 12, 'x')),
    )),
    cyl('mastHead', .13, .22, [0, 0, .53], 'petrol', 12),
    solid('dome', 'cone(.10,.045,.09,segs=12) | move(0,0,.685)', 'glass'),
    repeat(2, (i) => box('vent' + i, [.02, .30, .10], [i ? .385 : -.385, 0, .27], 'petrol')),
    box('collar', [.30, .30, .18], [0, 0, .05], 'petrol', .04),
    box('collarTrim', [.315, .315, .035], [0, 0, 0], 'copper', .04),
  ),
]);

const stem = pick([
  () => join(cyl('rope', .030, 1, [0, 0, 0], 'rope', 6), cyl('whip', .038, .05, [0, 0, .2], 'timber_dark', 6)),
  // The kelly bar with its flights: it turns, so the flights read as a screw.
  () => join(
    box('kelly', [.11, .11, 1], [0, 0, 0], 'steel'),
    repeat(4, (i) => solid('flight' + i, `box(.21,.13,.022) | move(.115,0,0) | rot(22,0,0) | rot(0,0,${i * 90}) | move(0,0,${-.375 + i * .25})`, 'graphite')),
  ),
  () => join(
    box('mast', [.15, .15, 1], [0, 0, 0], 'ivory'),
    box('rack', [.05, .19, .99], [0, 0, 0], 'petrol'),
    cyl('hose', .025, .99, [.10, 0, 0], 'copper', 6),
  ),
]);

const tool = pick([
  // The drop weight: a stack of iron with a rope socket. `cutter` is its bit.
  () => join(
    cyl('weight', .155, .44, [0, 0, .58], 'steel', 8),
    repeat(2, (i) => cyl('hoop' + i, .172, .05, [0, 0, .45 + i * .26], i ? 'poppy' : 'copper', 8)),
    solid('shoulder', 'cone(.15,.06,.10,segs=8) | move(0,0,.85)', 'graphite'),
    cyl('socket', .055, .12, [0, 0, .94], 'copper', 8),
    repeat(2, (i) => box('ear' + i, [.03, .07, .12], [i ? .07 : -.07, 0, .95], 'graphite')),
  ),
  // Stabiliser: a collar held off the walls by three shoes; the auger turns inside it.
  () => join(
    pipe('collar', .20, .15, .16, [0, 0, .82], 'petrol', 12),
    pipe('ring', .215, .16, .04, [0, 0, .82], 'tier', 12),
    repeat(3, (i) => join(
      solid('arm' + i, `box(.12,.06,.05) | move(.25,0,.82) | rot(0,0,${i * 120})`, 'steel'),
      solid('shoe' + i, `box(.05,.13,.22) | move(.325,0,.82) | rot(0,0,${i * 120})`, 'poppy'),
    )),
  ),
  // The cutter frame: a gearbox with a fork plate between the two wheels.
  () => join(
    solid('frame', 'loft([(.44,[(-.19,-.36),(.19,-.36),(.19,.36),(-.19,.36)]),(.72,[(-.16,-.24),(.16,-.24),(.16,.24),(-.16,.24)])])', 'ivory'),
    box('frameTrim', [.395, .735, .04], [0, 0, .455], 'copper'),
    box('light', [.345, .52, .025], [0, 0, .67], 'tier_lamp'),
    cyl('neck', .12, .20, [0, 0, .81], 'petrol', 12),
    repeat(2, (i) => solid('plate' + i, `extrude2d([(-.09,.46),(.09,.46),(.055,.15),(-.055,.15)],-.02,.02) | rot(90,0,0) | rot(0,0,90) | move(0,${i ? .215 : -.215},0)`, 'petrol')),
    repeat(2, (i) => cyl('bearing' + i, .065, .075, [0, i ? .215 : -.215, .20], 'steel', 10, 'x')),
  ),
]);

const cutter = pick([
  // A cross-bladed chisel; it turns an eighth between blows, as a cable tool's bit does.
  () => join(
    cyl('shank', .085, .30, [0, 0, .29], 'graphite', 8),
    repeat(2, (i) => solid('blade' + i, `loft([(0,[(-.25,-.012),(.25,-.012),(.25,.012),(-.25,.012)]),(.13,[(-.23,-.055),(.23,-.055),(.23,.055),(-.23,.055)]),(.25,[(-.10,-.05),(.10,-.05),(.10,.05),(-.10,.05)])]) | rot(0,0,${i * 90}) | move(0,0,${i * .004})`, i ? 'graphite' : 'steel')),
    cyl('neck', .10, .04, [0, 0, .34], 'copper', 8),
  ),
  // The auger: two screw flights of plates round a core, with teeth on the lip and a pilot point.
  () => join(
    cyl('core', .075, .80, [0, 0, .52], 'steel', 8),
    solid('pilot', 'cone(.01,.085,.16,segs=8) | move(0,0,.08)', 'graphite'),
    repeat(20, (i) => solid('flight' + i, `box(.27,.14,.026) | move(.19,0,0) | rot(20,0,0) | rot(0,0,${(i % 10) * 36 + (i > 9 ? 198 : 18)}) | move(0,0,${(.22 + (i % 10) * .062).toFixed(3)})`, i > 9 ? 'graphite' : 'poppy')),
    // The cutting head: two wings with teeth under them.
    box('wings', [.62, .11, .05], [0, 0, .155], 'steel'),
    repeat(6, (i) => solid('tooth' + i, `box(.055,.07,.11) | rot(${i < 3 ? 14 : -14},0,0) | move(${(i < 3 ? 1 : -1) * (.13 + (i % 3) * .072)},0,.095)`, 'copper')),
  ),
  // One cutter wheel about the x axis: two discs of picks beside the fork plate, with a vaned hub.
  () => join(
    repeat(2, (i) => join(
      cyl('disc' + i, .155, .13, [i ? .11 : -.11, 0, 0], i ? 'graphite' : 'steel', 12, 'x'),
      cyl('hub' + i, .085, .03, [i ? .185 : -.185, 0, 0], 'poppy', 10, 'x'),
      repeat(10, (k) => aboutX('pick' + i + k, [.10, .045, .075], (i ? .11 : -.11) + (k % 2 ? .012 : -.012), .165, k * 36 + i * 18, k % 2 ? 'copper' : 'steel')),
    )),
  ),
]);

// The mast on the near beam that turns the line from the station over to the trolley: its sheave holds the corner the
// engine draws at y = -.20, z = 1.03 (`GUIDE` and `meet` there).
const guide = pick([
  () => join(
    box('mast', [.10, .09, .72], [0, 0, .46], 'timber'),
    strut('prop', [-.36, 0, .13], [-.03, 0, .56], [.07, .06], 'timber_light'),
    strut('propB', [.36, 0, .13], [.03, 0, .56], [.07, .06], 'timber_light'),
    repeat(2, (i) => strut('cheek' + i, [i ? .065 : -.065, .02, .66], [i ? .065 : -.065, -.14, 1.00], [.025, .09], 'steel')),
    ringX('sheave', .10, .05, .05, [0, -.105, .93], 'copper', 14),
    cyl('axle', .025, .18, [0, -.105, .93], 'graphite', 8, 'x'),
  ),
  () => join(
    box('mast', [.11, .08, .70], [0, 0, .45], 'petrol'),
    box('base', [.34, .22, .04], [0, 0, .135], 'steel'),
    repeat(2, (i) => strut('cheek' + i, [i ? .075 : -.075, .02, .62], [i ? .075 : -.075, -.14, 1.00], [.03, .10], 'steel')),
    ringX('sheave', .10, .05, .08, [0, -.105, .92], 'poppy', 14),
    cyl('axle', .028, .21, [0, -.105, .92], 'copper', 8, 'x'),
  ),
  () => join(
    cyl('mast', .05, .72, [0, 0, .46], 'ivory', 10),
    cyl('base', .10, .06, [0, 0, .16], 'petrol', 12),
    cyl('line', .056, .03, [0, 0, .52], 'tier_lamp', 10),
    repeat(2, (i) => strut('cheek' + i, [i ? .06 : -.06, .02, .70], [i ? .06 : -.06, -.14, 1.00], [.025, .10], 'petrol')),
    ringX('sheave', .10, .05, .055, [0, -.105, .93], 'copper', 14),
    cyl('axle', .025, .17, [0, -.105, .93], 'steel', 8, 'x'),
  ),
]);

const module = (mesh) => ({mesh, budgetClass: 'belt'});
const piece = (mesh) => ({mesh, budgetClass: 'common'});
export const rig = {
  post: module(post), beam: module(beam), wale: module(wale), stem: module(stem),
  foot: piece(foot), cap: piece(cap), truck: piece(truck), trolley: piece(trolley), tool: piece(tool), cutter: piece(cutter),
  guide: piece(guide),
};
