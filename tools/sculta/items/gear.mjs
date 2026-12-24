// Worn gear. The item is what lies on the ground and in the pack; the pieces without a seat, and some with one, are what the
// surveyor wears (`avatars/worn.rs`): authored in blocks round the bone point they hang from, their outer side to -y.
import {box, cyl, pipe, solid, repeat, join} from '../components.mjs';
import {ends, corners, around, ball, cone, moved, rod, shell, tube, along, r4} from '../shapes.mjs';

const worn = (mesh) => ({seats: [], mesh});
const at = (mesh, ...seats) => ({seats, mesh});
const gear = (mesh, pieces) => ({mesh, budgetClass: 'tool', pieces});
/** Two padded harness straps behind a pack. */
const straps = (z, h) => ends((s, i) => join(box('strap' + i, [.064, .034, h], [s * .13, .185, z], 'canvas'), box('buckle' + i, [.074, .044, .030], [s * .13, .186, z - h * .30], 'graphite')));

/** A ducted lift fan, its middle at the origin. */
const fan = () => join(pipe('duct', .200, .172, .090, [0, 0, 0], 'graphite', 20), pipe('lip', .206, .176, .018, [0, 0, .050], 'ivory', 20), pipe('glow', .190, .174, .010, [0, 0, -.050], 'charge', 20), cyl('hub', .046, .070, [0, 0, .006], 'steel', 12), cone('spinner', .046, .012, .030, [0, 0, .056], 'poppy', 12),
  around(7, (a, k) => solid('blade' + k, `box(.136,.044,.008) | rot(28,0,0) | move(.108,0,.020) | rot(0,0,${a})`, 'zinc')), around(3, (a, k) => solid('stay' + k, `box(.150,.012,.026) | move(.108,0,-.026) | rot(0,0,${a})`, 'graphite'), 20));
/** A jet: nozzle, combustion can, banded tank and its cap, its middle at the origin. */
const jet = () => join(cone('nozzle', .092, .058, .110, [0, 0, -.275], 'iron', 16), cyl('throat', .070, .030, [0, 0, -.212], 'steel', 14), cyl('can', .096, .38, [0, 0, -.010], 'zinc', 18), repeat(2, (k) => cyl('hoop' + k, .101, .018, [0, 0, -.140 + k * .240], 'graphite', 18)), cyl('mark', .0985, .034, [0, 0, .040], 'poppy', 18), cone('dome', .096, .046, .060, [0, 0, .210], 'zinc', 18), cyl('cap', .036, .032, [0, 0, .254], 'gold', 10), rod('pipe', [0, -.104, -.19], [0, -.104, .10], .012, 'copper', 6));

/** The chest part of the exo frame: spine rail, power core, yoke and shoulder plates. */
const exoChest = () => join(
  box('spine', [.054, .034, .36], [0, -.130, -.020], 'graphite'), repeat(4, (k) => box('link' + k, [.074, .040, .022], [0, -.131, -.165 + k * .050], 'steel')), box('core', [.145, .050, .19], [0, -.158, -.010], 'petrol', .015), box('coreLid', [.110, .012, .13], [0, -.186, -.010], 'graphite'), box('light', [.070, .010, .012], [0, -.190, .066], 'charge'),
  box('yoke', [.40, .042, .044], [0, -.116, .158], 'graphite'),
  ends((s, i) => join(rod('rail' + i, [s * .196, -.120, .160], [s * .196, .010, .172], .018, 'steel', 8), solid('plate' + i, `box(.104,.130,.026) | bevel(vertical,.028) | rot(0,${s * 12},0) | move(${s * .212},-.004,.186)`, 'petrol'), solid('mark' + i, `box(.030,.100,.008) | rot(0,${s * 12},0) | move(${s * .216},-.004,.2025)`, 'poppy'), rod('hook' + i, [s * .196, .004, .172], [s * .168, .094, .158], .014, 'steel', 8), box('clamp' + i, [.034, .030, .046], [s * .165, .100, .150], 'graphite'))),
);
const exoHips = () => join(box('plate', [.30, .026, .058], [0, -.128, .034], 'graphite'), ends((s, i) => join(cyl('servo' + i, .044, .046, [s * .184, -.008, .042], 'petrol', 14, 'x'), cyl('cap' + i, .026, .014, [s * .213, -.008, .042], 'poppy', 10, 'x'), rod('arm' + i, [s * .150, -.126, .036], [s * .178, -.030, .040], .014, 'steel', 6))));
/** One thigh's strut with the knee servo, on the right leg. */
const exoLeg = () => join(box('strut', [.022, .034, .30], [.096, 0, -.255], 'steel'), box('ram', [.018, .016, .18], [.112, 0, -.240], 'zinc'), cyl('knee', .036, .038, [.094, 0, -.415], 'petrol', 14, 'x'), cyl('kneeCap', .020, .012, [.117, 0, -.415], 'poppy', 10, 'x'), box('cuff', [.026, .100, .040], [.088, 0, -.170], 'graphite'));

/** One boot on x = 0, raised by `up`; `n` tells its parts from the other's. */
const boot = (n, up, cuff) => join(
  box('sole' + n, [.155, .40, .040], [0, -.030, .020 + up], 'rubber', .03), box('heel' + n, [.150, .110, .020], [0, .110, .048 + up], 'rubber'),
  along('foot' + n, [[.165, .120, .045 + up, .170 + up, .035], [.040, .145, .045 + up, .185 + up, .045], [-.110, .155, .045 + up, .140 + up, .040], [-.215, .110, .045 + up, .095 + up, .018]], 'graphite', 2),
  shell('shaft' + n, [[.130 + up, .130, .180, .040], [.260 + up, .140, .170, .040], [.390 + up, .160, .190, .045]], 'graphite', [0, .075, 0]), shell('cuff' + n, [[.372 + up, .172, .202, .048], [.425 + up, .176, .206, .048]], cuff, [0, .075, 0]), shell('inside' + n, [[.400 + up, .130, .160, .036], [.429 + up, .136, .166, .038]], 'coal', [0, .075, 0]),
  repeat(3, (k) => box('lace' + n + k, [.090, .012, .014], [0, -.016 + k * .0035, .215 + k * .050 + up], 'zinc')),
);
/** Both boots, each with `extra(side, i)` on it. */
const pair = (up, cuff, extra) => ends((s, i) => moved(`move(${s * .125},0,0)`, boot(i, up, cuff), extra(s, i)));
const cuff = (mat) => worn(() => join(shell('cuff', [[-.022, .148, .158, .044], [.022, .156, .166, .046]], mat), box('clip', [.030, .010, .026], [0, .084, 0], 'zinc')));

const glove = () => join(
  shell('cuff', [[0, .290, .160, .045], [.030, .300, .170, .048], [.170, .240, .130, .040]], 'leather'), shell('band', [[.060, .296, .168, .048], [.105, .278, .154, .046]], 'tier'),
  shell('palm', [[.160, .230, .120, .038], [.290, .290, .132, .045], [.450, .280, .120, .042]], 'graphite'),
  repeat(4, (k) => join(rod('finger' + k, [-.102 + k * .068, 0, .430], [-.112 + k * .075, -.012, [.640, .700, .690, .620][k]], .035, 'graphite', 8, .030), ball('tip' + k, .031, [-.112 + k * .075, -.012, [.642, .702, .692, .622][k]], 'leather', 8, 6), box('knuckle' + k, [.052, .030, .050], [-.105 + k * .070, -.056, .455], 'steel'))),
  rod('thumb', [.110, 0, .280], [.205, -.020, .430], .040, 'graphite', 8, .034), ball('thumbTip', .035, [.206, -.020, .432], 'leather', 8, 6), box('plate', [.170, .022, .130], [0, -.068, .350], 'steel', 0), box('node', [.084, .014, .060], [0, -.084, .350], 'tier'),
);

/** A frame pack: canvas bag on two rails, lid, pocket, side pouches, a bed roll; the band shows its tier. */
const hauler = () => join(
  ends((s, i) => rod('rail' + i, [s * .265, .100, 0], [s * .265, .100, .660], .020, 'alu', 8)), repeat(2, (k) => cyl('rung' + k, .016, .53, [0, .100, .070 + k * .52], 'alu', 8, 'x')), straps(.36, .50),
  shell('bag', [[.030, .400, .260, .060], [.080, .470, .310, .070], [.400, .480, .310, .070], [.500, .440, .280, .070]], 'canvas', [0, -.010, 0]), shell('lid', [[.480, .480, .320, .070], [.560, .490, .330, .075], [.605, .420, .270, .070]], 'petrol', [0, -.015, 0]),
  shell('band', [[.385, .490, .320, .072], [.440, .488, .320, .072]], 'tier', [0, -.010, 0]), box('pocket', [.300, .070, .200], [0, -.190, .200], 'canvas', .02), box('flap', [.310, .080, .050], [0, -.190, .305], 'petrol', .02), ends((s, i) => join(box('clip' + i, [.040, .022, .090], [s * .110, -.186, .460], 'leather'), box('snap' + i, [.050, .014, .030], [s * .110, -.200, .455], 'zinc'))),
  cyl('roll', .055, .42, [0, -.020, .650], 'wool', 12, 'x'), ends((s, i) => cyl('tie' + i, .058, .026, [s * .130, -.020, .650], 'leather', 12, 'x')),
);
/** A work belt from the front: buckle, two pouches with their tools, hammer and tape. */
const belt = () => join(
  box('belt', [.880, .050, .100], [0, .010, .480], 'leather'), box('band', [.600, .058, .046], [0, .006, .480], 'tier'), box('buckle', [.110, .024, .120], [0, -.030, .480], 'zinc'), box('gap', [.066, .028, .070], [0, -.031, .480], 'leather'),
  ends((s, i) => join(shell('pouch' + i, [[.100, .190, .080, .025], [.140, .220, .105, .030], [.420, .240, .110, .030]], 'leather', [s * .290, -.020, 0]), box('flap' + i, [.250, .120, .090], [s * .290, -.020, .400], 'canvas'), cyl('stud' + i, .016, .012, [s * .290, -.086, .380], 'zinc', 8, 'y'))),
  rod('chisel', [-.350, -.010, .440], [-.350, -.010, .585], .018, 'poppy', 8), rod('driver', [-.290, -.010, .440], [-.290, -.010, .600], .020, 'graphite', 8), rod('pliersA', [.250, -.010, .440], [.235, -.010, .590], .014, 'petrol', 6), rod('pliersB', [.285, -.010, .440], [.300, -.010, .590], .014, 'petrol', 6),
  cyl('hammer', .018, .36, [.090, -.045, .230], 'timber_light', 8), box('hammerHead', [.150, .046, .052], [.090, -.045, .400], 'steel'), box('tape', [.110, .060, .110], [-.090, -.040, .340], 'ivory', .02), box('tapeMark', [.060, .064, .030], [-.090, -.040, .340], 'poppy'),
);

export const items = {
  JETPACK: gear(() => join(straps(.33, .50), box('plate', [.42, .050, .52], [0, .135, .33], 'graphite', 0), ends((s, i) => box('clamp' + i, [.200, .080, .036], [s * .120, .080, .24], 'steel')), box('valve', [.080, .10, .13], [0, .060, .36], 'petrol', .01), tube('feed', [[-.115, 0, .60], [-.05, .02, .625], [.05, .02, .625], [.115, 0, .60]], .012, 'copper', 6),
    ends((s, i) => join(rod('arm' + i, [s * .20, .13, .15], [s * .245, -.02, .13], .014, 'steel', 6), cyl('stick' + i, .020, .090, [s * .245, -.030, .150], 'rubber', 8)))), {tank: at(jet, [-.120, 0, .330], [.120, 0, .330])}),
  HOVER_PACK: gear(() => join(straps(.27, .44), box('plate', [.24, .040, .40], [0, .150, .25], 'graphite', 0), cyl('spar', .022, .62, [0, .060, .24], 'steel', 8, 'x')), {
    core: at(() => join(box('shell', [.270, .185, .420], [0, 0, 0], 'ivory', .05), box('rib', [.130, .030, .360], [0, -.092, 0], 'petrol', .01), box('light', [.026, .012, .250], [0, -.111, .010], 'charge'), box('mark', [.080, .012, .022], [0, -.111, -.150], 'poppy'), box('foot', [.200, .150, .030], [0, 0, -.222], 'graphite')), [0, .030, .260]),
    fan: at(fan, [-.300, 0, .240], [.300, 0, .240]),
    spar: worn(() => cyl('spar', .015, .49, [0, 0, 0], 'steel', 8, 'x')),
  }),
  HAULER_PACK: gear(hauler, {mast: worn(() => join(rod('whip', [.010, 0, -.105], [-.010, 0, .100], .0065, 'graphite', 6), ball('tip', .013, [-.0105, 0, .104], 'poppy', 8, 6), cyl('foot', .014, .030, [.010, 0, -.095], 'zinc', 8)))}),
  SPRING_BOOTS: gear(() => pair(.100, 'petrol', (s, i) => join(repeat(3, (k) => pipe('coil' + i + k, .055, .040, .016, [0, .060, .036 + k * .028], 'steel', 10)), box('pad' + i, [.140, .330, .026], [0, -.020, .013], 'rubber', .03), box('mark' + i, [.158, .120, .018], [0, .040, .118], 'poppy'), repeat(2, (k) => pipe('toe' + i + k, .040, .028, .016, [0, -.130, .042 + k * .034], 'steel', 8)))), {
    cuff: cuff('petrol'),
    coil: worn(() => join(pipe('strap', .064, .056, .024, [0, 0, .018], 'poppy', 14), box('mount', [.056, .046, .026], [0, -.066, .004], 'graphite'), repeat(3, (k) => pipe('coil' + k, .036, .026, .010, [0, -.080, -.052 + k * .017], 'steel', 12)), cyl('pad', .038, .018, [0, -.080, -.070], 'rubber', 12))),
  }),
  SERVO_BOOTS: gear(() => pair(0, 'petrol', (s, i) => join(box('strut' + i, [.022, .036, .250], [s * .086, .075, .290], 'steel'), cyl('servo' + i, .048, .044, [s * .084, .070, .130], 'petrol', 14, 'x'), cyl('light' + i, .022, .010, [s * .110, .070, .130], 'charge', 10, 'x'))), {
    cuff: cuff('petrol'),
    strut: worn(() => join(box('strut', [.020, .028, .235], [.072, 0, 0], 'steel'), box('ram', [.012, .014, .13], [.087, 0, .030], 'zinc'))),
    ankle: worn(() => join(cyl('servo', .034, .030, [.066, 0, 0], 'petrol', 14, 'x'), cyl('light', .014, .008, [.084, 0, 0], 'charge', 10, 'x'))),
  }),
  EXO_FRAME: gear(() => join(box('spine', [.050, .030, .170], [0, -.128, .555], 'graphite'), ends((s, i) => join(box('shin' + i, [.022, .034, .080], [s * .110, 0, .075], 'steel'), box('foot' + i, [.100, .200, .026], [s * .110, -.020, .013], 'graphite', .02), rod('hip' + i, [s * .182, -.006, .530], [s * .108, 0, .400], .015, 'steel', 8)))), {
    chest: at(exoChest, [0, 0, .740]), hips: at(exoHips, [0, 0, .490]), leg: at(exoLeg, [.012, 0, .535]), other: at(() => moved('rot(0,0,180)', exoLeg()), [-.012, 0, .535]),
  }),
  /** A drill arm on a back unit. */
  MINING_RIG: gear(() => join(straps(.36, .46), box('unit', [.36, .16, .36], [-.060, .080, .390], 'petrol', .03), box('lid', [.38, .18, .040], [-.060, .080, .585], 'graphite', .03), cyl('core', .060, .016, [-.060, -.006, .390], 'charge', 14, 'y'), pipe('coreRim', .078, .060, .012, [0, 0, 0], 'steel', 14).replace(/ \| move\([^)]*\)/, ' | rot(90,0,0) | move(-.06,-.006,.390)'), box('mark', [.200, .012, .030], [-.060, -.005, .260], 'poppy'),
    rod('arm', [.100, .060, .460], [.250, -.050, .440], .032, 'steel', 8), ball('elbow', .050, [.250, -.050, .440], 'graphite', 10, 7), cyl('motor', .080, .170, [.250, -.050, .330], 'petrol', 16), cyl('ring', .086, .024, [.250, -.050, .300], 'poppy', 16), cone('gear', .055, .078, .050, [.250, -.050, .220], 'graphite', 14), cone('bit', .010, .046, .190, [.250, -.050, .100], 'steel', 10), repeat(3, (k) => cone('flute' + k, .030 + k * .010, .038 + k * .010, .014, [.250, -.050, .070 + k * .045], 'zinc', 10))), {}),
  TOOL_BELT: gear(belt, {wrap: worn(() => solid('wrap', 'pipe(.165,.152,.046,segs=22) | scale(1,.776,1)', 'leather'))}),
  WORK_GLOVES: gear(glove, {
    wrist: worn(() => join(shell('cuff', [[-.031, .076, .084, .022], [.031, .084, .092, .025]], 'leather'), shell('band', [[-.004, .083, .091, .024], [.020, .086, .094, .025]], 'tier'))),
    plate: worn(() => join(box('plate', [.010, .054, .050], [.0215, 0, 0], 'graphite'), box('node', [.010, .034, .030], [.0245, 0, 0], 'tier'))),
  }),
  XRAY_GOGGLES: gear(() => join(
    ends((s, i) => join(solid('cup' + i, `cyl(.140,.120,segs=18) | rot(90,0,0) | move(${s * .165},.010,.150)`, 'graphite'), solid('rim' + i, `pipe(.146,.112,.026,segs=18) | rot(90,0,0) | move(${s * .165},-.058,.150)`, 'steel'), solid('lens' + i, `cyl(.114,.012,segs=18) | rot(90,0,0) | move(${s * .165},-.054,.150)`, 'charge'), solid('iris' + i, `pipe(.066,.052,.008,segs=14) | rot(90,0,0) | move(${s * .165},-.0635,.150)`, 'petrol'), box('lug' + i, [.050, .070, .090], [s * .322, .030, .150], 'canvas'))),
    box('bridge', [.090, .070, .044], [0, -.010, .180], 'graphite'), box('emitter', [.060, .050, .040], [0, -.030, .225], 'poppy'), box('pad', [.460, .040, .200], [0, .072, .150], 'rubber'),
  ), {strap: worn(() => join(solid('strap', 'pipe(.114,.106,.024,segs=20) | scale(.94,1,1)', 'canvas'), box('clip', [.034, .010, .030], [0, -.114, 0], 'zinc')))}),
  HEADLAMP: gear(() => join(
    box('pad', [.340, .040, .220], [0, .060, .150], 'rubber', 0), box('case', [.290, .100, .200], [0, .005, .150], 'graphite', 0), solid('cup', 'cone(.108,.130,.060,segs=18) | rot(90,0,0) | move(0,-.068,.150)', 'zinc'), solid('lens', 'cyl(.114,.012,segs=18) | rot(90,0,0) | move(0,-.096,.150)', 'lamp_warm'), solid('bulb', 'cyl(.036,.012,segs=10) | rot(90,0,0) | move(0,-.102,.150)', 'milk'),
    box('switch', [.070, .050, .024], [0, 0, .262], 'poppy'), ends((s, i) => join(cyl('hinge' + i, .034, .030, [s * .158, 0, .150], 'steel', 10, 'x'), box('lug' + i, [.120, .030, .070], [s * .220, .062, .150], 'canvas'))),
  ), {strap: worn(() => join(solid('strap', 'pipe(.131,.122,.026,segs=20) | scale(.94,1,1)', 'canvas'), box('battery', [.070, .028, .044], [0, -.140, .002], 'graphite', 0), box('light', [.018, .006, .010], [0, -.156, .002], 'poppy')))}),
};
const tiers = (item, last) => Object.fromEntries([2, 3, 4, 5].map((k) => [k === 5 && last ? last : item + '_MK' + k, [item, k - 1]]));
export const aliases = {...tiers('HAULER_PACK'), ...tiers('TOOL_BELT'), ...tiers('WORK_GLOVES', 'CRAFT_GLOVES')};
