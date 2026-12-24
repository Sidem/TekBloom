// Quarry Mk1-Mk3 (QUARRY, 1x1x1 at the rim, the pit towards +y): the station that works the rig over the pit. Mk1 a
// winding engine under a timber headframe, Mk2 a hydraulic power pack with a hose reel, Mk3 an electric drive with a
// glass cab and a cable reel. The rig itself is quarry-components.mjs.
// Fixed by factory/quarry/model.rs (game frame): the drum's axle (`DRUM`), the live status lamp (`LAMP`), the point the
// rope, hose or cable leaves for the gantry (`LEAD`), and Mk studs on the plinth (|x|, |z| = .47, y -.42).
import {box, cyl, pipe, solid, repeat, join} from '../components.mjs';
import {rig, strut, ringX, aboutX} from '../quarry-components.mjs';

export const block = 'QUARRY';
export const label = 'Quarry';
export const tiers = 3;
export const budgetClass = 'common';

const stations = [
  () => join(
    box('skid', [.94, .94, .13], [0, 0, -.435], 'timber_dark'),
    box('skidBand', [.955, .955, .03], [0, 0, -.395], 'tier'),
    repeat(5, (i) => box('plank' + i, [.176, .92, .05], [-.376 + i * .188, 0, -.345], i % 2 ? 'timber' : 'timber_light')),
    // Headframe: uprights at the pit, back legs raking up from the operator's side, a sheave on the crosshead.
    repeat(2, (i) => {
      const x = i ? .335 : -.335;
      return join(
        box('upright' + i, [.075, .085, 1.14], [x, .40, .25], 'timber'),
        strut('rake' + i, [x, -.36, -.32], [x, .37, .76], [.07, .085], 'timber'),
        box('bearing' + i, [.09, .15, .12], [x, .12, -.02], 'graphite', .02),
        strut('prop' + i, [x, .12, -.32], [x, .12, -.06], [.06, .08], 'timber_dark'),
        box('strap' + i, [.09, .10, .05], [x, .40, .30], 'steel'),
      );
    }),
    box('crosshead', [.86, .11, .10], [0, .380, .86], 'timber_light'),
    repeat(2, (i) => box('cheek' + i, [.03, .09, .20], [i ? .06 : -.06, .385, .99], 'steel')),
    ringX('sheave', .125, .075, .05, [0, .385, 1.02], 'copper', 14),
    cyl('sheaveHub', .078, .03, [0, .385, 1.02], 'graphite', 10, 'x'),
    cyl('sheavePin', .025, .16, [0, .385, 1.02], 'graphite', 6, 'x'),
    strut('rope', [0, .275, .03], [0, .265, 1.00], [.03, .03], 'rope'),
    // The motor drives the drum's spur gear through a pinion.
    cyl('motor', .115, .36, [-.03, -.235, -.20], 'petrol', 12, 'x'),
    repeat(3, (i) => cyl('motorRib' + i, .13, .025, [-.12 + i * .09, -.235, -.20], 'steel', 12, 'x')),
    cyl('bell', .10, .05, [-.235, -.235, -.20], 'copper', 12, 'x'),
    cyl('shaft', .03, .12, [.20, -.235, -.20], 'steel', 8, 'x'),
    cyl('pinion', .115, .035, [.262, -.235, -.20], 'copper', 10, 'x'),
    // Lantern post, brake lever, a spare bit and a coil of rope.
    box('post', [.05, .05, .62], [.40, -.40, -.01], 'timber_dark'),
    box('lanternFloor', [.15, .15, .025], [.40, -.40, .305], 'graphite'),
    repeat(4, (i) => box('lanternBar' + i, [.014, .014, .16], [.40 + (i % 2 ? .06 : -.06), -.40 + (i > 1 ? .06 : -.06), .395], 'graphite')),
    solid('lanternRoof', 'cone(.115,.03,.07,segs=8) | move(.40,-.40,.505)', 'copper'),
    strut('lever', [-.40, -.26, -.32], [-.40, -.36, .12], [.025, .035], 'graphite'),
    cyl('knob', .035, .05, [-.40, -.362, .13], 'copper', 8),
    strut('spareBit', [-.41, .16, -.32], [-.41, .30, .30], [.05, .05], 'graphite'),
    pipe('coil', .115, .055, .06, [-.26, -.40, -.29], 'rope', 12),
    pipe('coilTop', .10, .06, .04, [-.25, -.39, -.242], 'rope', 12),
  ),
  () => join(
    box('plinth', [.94, .94, .15], [0, 0, -.425], 'petrol', .03),
    box('plinthBand', [.955, .955, .03], [0, 0, -.355], 'tier', .03),
    box('deck', [.90, .90, .03], [0, 0, -.330], 'steel', .03),
    // Oil tank along the pit side.
    cyl('tank', .15, .80, [0, .28, -.15], 'steel', 14, 'x'),
    repeat(3, (i) => cyl('hoop' + i, .163, .035, [-.27 + i * .27, .28, -.15], 'copper', 14, 'x')),
    cyl('tankEnds', .11, .86, [0, .28, -.15], 'graphite', 12, 'x'),
    // The motor: a ribbed block with its pump on the end.
    box('motor', [.42, .30, .32], [.02, -.10, -.155], 'petrol', .03),
    repeat(5, (i) => box('fin' + i, [.022, .33, .27], [-.13 + i * .075, -.10, -.145], 'graphite')),
    box('motorTop', [.36, .24, .04], [.02, -.10, .02], 'steel', .03),
    cyl('pump', .10, .13, [.29, -.10, -.17], 'copper', 10, 'x'),
    cyl('pumpNose', .055, .08, [.385, -.10, -.17], 'steel', 8, 'x'),
    // Pressure accumulators.
    repeat(2, (i) => join(
      cyl('bottle' + i, .078, .50, [-.35, -.03 - i * .19, -.065], 'ivory', 12),
      solid('shoulder' + i, `cone(.078,.035,.07,segs=12) | move(-.35,${-.03 - i * .19},.22)`, 'ivory'),
      cyl('valve' + i, .035, .06, [-.35, -.03 - i * .19, .28], 'copper', 8),
      cyl('bottleBand' + i, .087, .03, [-.35, -.03 - i * .19, .02], 'copper', 12),
    )),
    box('manifold', [.04, .19, .04], [-.35, -.125, .29], 'copper'),
    // The operator's stand: a tilted ivory board with three gauges, and two levers.
    box('stand', [.40, .06, .40], [.10, -.36, -.12], 'graphite'),
    solid('board', 'box(.46,.04,.26) | rot(-18,0,0) | move(.10,-.375,.14)', 'ivory'),
    repeat(3, (i) => join(
      solid('gauge' + i, `cyl(.058,.03,segs=12) | rot(90,0,0) | rot(-18,0,0) | move(${-.045 + i * .145},-.402,.165)`, 'copper'),
      solid('dial' + i, `cyl(.043,.044,segs=12) | rot(90,0,0) | rot(-18,0,0) | move(${-.045 + i * .145},-.402,.165)`, 'graphite'),
    )),
    repeat(2, (i) => join(
      strut('lever' + i, [-.02 + i * .10, -.41, -.02], [-.02 + i * .10, -.465, .06], [.02, .02], 'steel'),
      cyl('grip' + i, .022, .035, [-.02 + i * .10, -.468, .07], 'copper', 6),
    )),
    // Reel tower: two riveted plates, the hose reel turns between them.
    repeat(2, (i) => {
      const x = i ? .205 : -.205;
      return join(
        solid('plate' + i, `extrude2d([(.08,-.32),(.44,-.32),(.33,.70),(.19,.70)],-.0175,.0175) | rot(90,0,0) | rot(0,0,90) | move(${x},0,0)`, 'petrol'),
        solid('plateEdge' + i, `box(.055,.05,.96) | rot(6.15,0,0) | move(${x},.385,.18)`, 'steel'),
        cyl('hubCap' + i, .06, .05, [x * 1.10, .26, .54], 'copper', 10, 'x'),
        repeat(3, (k) => cyl('rivet' + i + k, .022, .046, [x, .26, .05 + k * .13], 'copper', 6, 'x')),
      );
    }),
    box('tie', [.44, .12, .05], [0, .26, .845], 'steel', .02),
    repeat(2, (i) => strut('horn' + i, [i ? .205 : -.205, .26, .69], [i ? .205 : -.205, .26, .84], [.035, .10], 'petrol')),
    pipe('fairlead', .075, .045, .09, [0, .37, .845], 'copper', 10),
    strut('hoseUp', [0, .435, .60], [0, .375, .92], [.05, .05], 'rubber'),
    // Beacon mast.
    box('mast', [.045, .045, .92], [.40, -.38, .13], 'graphite'),
    cyl('beaconFoot', .075, .03, [.40, -.38, .60], 'steel', 10),
    cyl('beaconCap', .075, .03, [.40, -.38, .765], 'copper', 10),
  ),
  () => join(
    box('plinth', [.94, .94, .15], [0, 0, -.425], 'petrol', .05),
    box('plinthLight', [.955, .955, .028], [0, 0, -.352], 'tier_lamp', .05),
    box('deck', [.92, .92, .035], [0, 0, -.325], 'ivory', .05),
    // The cab: glass between ivory pillars, a roof with an overhang, a seat and a control desk inside.
    box('sill', [.47, .60, .17], [-.205, -.04, -.225], 'ivory', .04),
    box('sillLine', [.48, .61, .03], [-.205, -.04, -.20], 'copper', .04),
    box('glass', [.40, .53, .40], [-.205, -.04, .06], 'glass'),
    repeat(4, (i) => box('pillar' + i, [.05, .05, .42], [-.205 + (i % 2 ? .20 : -.20), -.04 + (i > 1 ? .265 : -.265), .06], 'ivory')),
    box('mullion', [.41, .03, .39], [-.205, -.04, .06], 'ivory'),
    solid('roof', 'loft([(.27,[(-.47,-.36),(.06,-.36),(.06,.30),(-.47,.30)]),(.36,[(-.40,-.28),(-.01,-.28),(-.01,.22),(-.40,.22)])])', 'ivory'),
    box('visor', [.47, .05, .05], [-.205, .315, .255], 'petrol'),
    box('door', [.17, .02, .33], [-.205, -.312, .03], 'petrol'),
    box('handle', [.02, .04, .10], [-.155, -.325, .02], 'copper'),
    // The transformer: a finned cabinet with three bushings feeding a copper bar.
    box('cabinet', [.30, .52, .40], [.27, -.10, -.11], 'petrol', .03),
    repeat(5, (i) => box('fin' + i, [.34, .022, .30], [.28, -.27 + i * .085, -.12], 'steel')),
    box('cabinetTop', [.33, .55, .03], [.27, -.10, .10], 'ivory', .03),
    repeat(3, (i) => join(
      cyl('bushing' + i, .028, .20, [.33, -.27 + i * .16, .21], 'ivory', 8),
      repeat(2, (j) => cyl('shed' + i + j, .052, .022, [.33, -.27 + i * .16, .165 + j * .055], 'firebrick', 8)),
    )),
    box('busbar', [.035, .40, .025], [.33, -.11, .318], 'copper'),
    // Reel stand and the boom that hands the cable up to the portal.
    repeat(2, (i) => box('reelArm' + i, [.035, .10, .62], [i ? .345 : .125, .30, .00], 'ivory', .015)),
    box('reelFoot', [.34, .20, .05], [.235, .30, -.29], 'petrol', .03),
    solid('boom', 'box(.075,.085,.80) | move(.045,.40,.42)', 'ivory'),
    box('boomFoot', [.12, .13, .32], [.045, .385, -.15], 'petrol', .02),
    box('boomBand', [.09, .10, .03], [.045, .40, .55], 'tier_lamp'),
    box('head', [.17, .13, .15], [.02, .40, .87], 'petrol', .03),
    ringX('sheave', .105, .06, .05, [0, .40, .96], 'copper', 14),
    cyl('sheaveHub', .064, .03, [0, .40, .96], 'graphite', 10, 'x'),
    // Lamp housing on the cab's roof.
    cyl('lampFoot', .085, .03, [-.205, -.03, .372], 'petrol', 12),
    cyl('lampCap', .085, .03, [-.205, -.03, .535], 'petrol', 12),
  ),
];
export const body = (t) => stations[t]();

/** The drum on its axle (the x axis): it turns with the line it pays out. Poppy flanges, as it moves. */
const drums = [
  () => join(
    cyl('axle', .035, .66, [0, 0, 0], 'steel', 8, 'x'),
    cyl('core', .12, .44, [0, 0, 0], 'timber_dark', 12, 'x'),
    repeat(6, (i) => cyl('turn' + i, i % 2 ? .158 : .150, .062, [-.17 + i * .064, 0, 0], 'rope', 12, 'x')),
    repeat(2, (i) => cyl('flange' + i, .20, .025, [i ? .212 : -.212, 0, 0], 'poppy', 14, 'x')),
    repeat(4, (i) => aboutX('spoke' + i, [.012, .035, .15], -.227, .10, i * 90, 'timber')),
    cyl('gear', .225, .035, [.262, 0, 0], 'graphite', 16, 'x'),
    repeat(14, (k) => aboutX('tooth' + k, [.033, .036, .035], .262, .234, k * 360 / 14, 'graphite')),
    cyl('gearHub', .07, .05, [.262, 0, 0], 'copper', 10, 'x'),
  ),
  () => join(
    cyl('axle', .035, .37, [0, 0, 0], 'steel', 8, 'x'),
    cyl('core', .09, .24, [0, 0, 0], 'steel', 10, 'x'),
    repeat(4, (i) => cyl('turn' + i, i % 2 ? .178 : .170, .066, [-.0975 + i * .065, 0, 0], 'rubber', 14, 'x')),
    repeat(2, (i) => join(
      ringX('rim' + i, .235, .195, .025, [i ? .145 : -.145, 0, 0], 'poppy', 16),
      repeat(3, (k) => aboutX('spoke' + i + k, [.02, .04, .42], i ? .145 : -.145, 0, k * 60, 'poppy')),
      cyl('hub' + i, .06, .034, [i ? .147 : -.147, 0, 0], 'copper', 10, 'x'),
    )),
  ),
  () => join(
    cyl('axle', .03, .23, [0, 0, 0], 'steel', 8, 'x'),
    repeat(2, (i) => cyl('turn' + i, i ? .150 : .158, .05, [i ? .026 : -.026, 0, 0], 'graphite', 14, 'x')),
    repeat(2, (i) => join(
      cyl('flange' + i, .195, .022, [i ? .064 : -.064, 0, 0], 'poppy', 18, 'x'),
      repeat(5, (k) => aboutX('petal' + i + k, [.012, .07, .10], i ? .076 : -.076, .11, k * 72, 'ivory')),
      cyl('hub' + i, .042, .024, [i ? .078 : -.078, 0, 0], 'copper', 10, 'x'),
    )),
  ),
];
export const attachments = {...rig, drum: {mesh: (t) => drums[t](), budgetClass: 'common'}};
