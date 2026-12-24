// Tools held in a hand. The hand grips a tool at a point the engine names (`avatars/tool_hold.rs`), so a handle stands on the
// axis x = y = 0 and the working end is a piece of its own (`head`), pointing or cutting towards +x; a barrel points to +x too.
import {box, cyl, pipe, solid, repeat, join} from '../components.mjs';
import {ends, corners, around, ball, cone, moved, rod, plateX, plateY, plateZ, shell, tube, r4} from '../shapes.mjs';

const tool = (mesh, head) => ({mesh, budgetClass: 'tool', pieces: {head: {mesh: head, seats: [[0, 0, 0]]}}});
const device = (mesh) => ({mesh, budgetClass: 'tool'});
/** An oval handle through `[z, wide, deep]`. */
const haft = (name, levels, mat) => shell(name, levels.map(([z, w, d]) => [z, w, d, Math.min(w, d) * .3]), mat);
/** What a tool's handle is made of by tier: a stripped branch, turned hickory, a composite with a rubber grip. */
const HAFT = ['timber_dark', 'timber_light', 'graphite'];
const METAL = ['stone', 'iron', 'steel'];

/** A pickaxe's or an axe's handle, `top` high, swelling at the foot and in the eye. */
const swing = (t, top) => join(
  haft('haft', t ? [[0, .074, .058], [.018, .086, .066], [.075, .066, .052], [.16, .058, .044], [.42, .054, .042], [.66, .060, .046], [top, .066, .048]] : [[0, .058, .054], [.20, .064, .058], [.45, .054, .056], [.62, .062, .054], [top, .050, .046]], HAFT[t]),
  t === 2 && join(haft('grip', [[.030, .090, .070], [.10, .074, .060], [.30, .066, .052]], 'rubber'), cyl('band', .037, .022, [0, 0, .335], 'poppy', 10)),
  t === 1 && box('wedge', [.030, .014, .006], [0, 0, top + .001], 'steel'),
);
const LASH = (z) => repeat(3, (k) => solid('lash' + k, `pipe(.052,.036,.022,segs=8) | rot(${k % 2 ? 9 : -9},0,0) | move(0,0,${r4(z + k * .026)})`, 'rope'));
const pick = (t) => tool(() => swing(t, .885), () => join(
  plateY('arc', [[-.425, .625], [-.30, .725], [-.12, .782], [.12, .782], [.30, .725], [.425, .625], [.315, .795], [.13, .862], [-.13, .862], [-.315, .795]], 0, t ? .046 : .074, METAL[t]),
  plateY('eye', [[-.10, .752], [.10, .752], [.125, .800], [.09, .874], [-.09, .874], [-.125, .800]], 0, t ? .098 : .112, METAL[t]),
  // Ground tips: a point ahead, a chisel edge behind.
  t ? join(plateY('point', [[.362, .690], [.436, .610], [.402, .715]], 0, .030, 'zinc'), plateY('chisel', [[-.362, .690], [-.436, .610], [-.402, .715]], 0, .058, 'zinc')) : LASH(.690),
));
const axe = (t) => tool(() => swing(t, .868), () => join(
  plateY('blade', [[-.03, .655], [.10, .660], [.225, .570], [.262, .705], [.225, .850], [.10, .795], [-.03, .800]], 0, t ? .044 : .062, METAL[t]),
  plateY('eye', [[-.115, .665], [.045, .655], [.095, .690], [.095, .770], [.045, .805], [-.115, .795]], 0, t ? .092 : .110, METAL[t]),
  t ? plateY('edge', [[.212, .562], [.245, .535], [.288, .705], [.245, .875], [.212, .858], [.252, .705]], 0, .020, 'zinc') : LASH(.590),
));
const shovel = (t) => tool(() => join(
  haft('shaft', t ? [[.34, .046, .046], [.60, .048, .048], [.805, .050, .050]] : [[.34, .050, .048], [.55, .058, .054], [.805, .048, .050]], HAFT[t]),
  t ? join(ends((s, i) => rod('fork' + i, [0, 0, .785], [s * .078, 0, .872], .016, t === 1 ? 'timber_light' : 'graphite', 8)), cyl('handle', .023, .205, [0, 0, .876], t === 1 ? 'timber_light' : 'rubber', 10, 'x'), cyl('ferrule', .031, .040, [0, 0, .780], t === 1 ? 'iron' : 'poppy', 10))
    : join(cyl('handle', .025, .20, [0, 0, .845], HAFT[0], 8, 'x'), repeat(2, (k) => solid('lash' + k, `pipe(.040,.022,.020,segs=8) | rot(0,${k ? 30 : -30},0) | move(0,0,.815)`, 'rope'))),
), () => join(
  plateY('blade', t ? [[-.145, .300], [-.150, .130], [-.105, .045], [0, 0], [.105, .045], [.150, .130], [.145, .300], [.060, .325], [-.060, .325]] : [[-.115, .290], [-.130, .120], [-.080, .025], [.030, 0], [.115, .080], [.130, .240], [.060, .320], [-.060, .325]], 0, t ? .020 : .046, METAL[t]),
  t ? join(ends((s, i) => join(box('step' + i, [.092, .046, .014], [s * .100, .012, .307], METAL[t]), rod('rib' + i, [s * .062, -.012, .30], [s * .030, -.012, .085], .010, METAL[t], 6))),
    cone('socket', .021, .036, .24, [0, 0, .325], METAL[t], 10), plateY('edge', [[-.108, .052], [0, -.003], [.108, .052], [0, .018]], 0, .026, 'zinc'))
    : LASH(.325),
));
/** A handheld ground radar: a rubber grip under a screen with the last sweep on it. */
const scanner = (mk2) => device(() => join(
  haft('grip', [[0, .13, .115], [.05, .145, .13], [.16, .115, .100], [.36, .13, .105]], 'rubber'), box('trigger', [.046, .030, .070], [0, -.062, .29], 'poppy'),
  shell('case', [[.335, .34, .11, .05], [.40, .45, .15, .05], [.76, .45, .15, .05], [.80, .40, .11, .05]], 'ivory'), box('back', [.36, .040, .32], [0, .078, .58], 'graphite', .02),
  box('bezel', [.392, .020, .322], [0, -.076, .595], 'graphite'), box('screen', [.350, .012, .280], [0, -.084, .595], 'petrol'),
  // The echo: layers of ground, one of them ore.
  repeat(4, (k) => box('echo' + k, [[.30, .24, .27, .18][k], .006, .013], [[0, -.03, .015, .02][k], -.0905, .700 - k * .052], 'charge')), box('find', [.090, .007, .040], [.055, -.0912, .500], 'lamp_warm'),
  ends((s, i) => box('guard' + i, [.030, .17, .30], [s * .232, 0, .58], 'graphite')), repeat(3, (k) => cyl('key' + k, .017, .014, [-.10 + k * .10, -.081, .405], k === 1 ? 'poppy' : 'zinc', 8, 'y')),
  mk2 ? join(cyl('stem', .020, .050, [0, .02, .82], 'steel', 8), solid('dish', 'cone(.030,.145,.050,segs=16) | rot(62,0,0) | move(0,-.02,.845)', 'zinc'), box('mark', [.30, .160, .020], [0, 0, .372], 'tier'), box('pod', [.10, .080, .13], [.12, .11, .60], 'petrol', .01))
    : join(rod('whip', [.15, .02, .79], [.15, .02, .885], .010, 'steel', 6), ball('tip', .016, [.15, .02, .885], 'graphite', 8, 6)),
));

export const items = {
  STONE_PICKAXE: pick(0), IRON_PICKAXE: pick(1), STEEL_PICKAXE: pick(2),
  STONE_AXE: axe(0), IRON_AXE: axe(1), STEEL_AXE: axe(2),
  STONE_SHOVEL: shovel(0), IRON_SHOVEL: shovel(1), STEEL_SHOVEL: shovel(2),
  SCANNER: scanner(false),
  SCANNER_MK2: scanner(true),
  /** A two-handed core drill: motor head, side handles, a thin-walled bit with its cutting segments. */
  CORE_DRILL: device(() => join(
    pipe('bit', .085, .068, .36, [0, 0, .215], 'steel', 16), around(6, (a, k) => solid('tooth' + k, `box(.034,.026,.050) | move(.0765,0,.025) | rot(0,0,${a})`, 'zinc')), cyl('collar', .100, .050, [0, 0, .405], 'graphite', 16), cone('chuck', .082, .115, .070, [0, 0, .462], 'steel', 16),
    cyl('gear', .150, .085, [0, 0, .535], 'graphite', 16), cyl('motor', .138, .22, [0, 0, .685], 'petrol', 16), repeat(3, (k) => cyl('fin' + k, .146, .014, [0, 0, .625 + k * .055], 'graphite', 16)), cyl('cap', .120, .040, [0, 0, .815], 'graphite', 16), cyl('mark', .141, .022, [0, 0, .780], 'poppy', 16),
    ends((s, i) => join(rod('arm' + i, [s * .12, 0, .54], [s * .20, 0, .60], .020, 'steel', 8), cyl('grip' + i, .028, .16, [s * .27, 0, .60], 'rubber', 10, 'x'), cyl('end' + i, .034, .016, [s * .345, 0, .60], 'graphite', 10, 'x'))),
    rod('carryA', [-.09, 0, .82], [-.06, 0, .885], .014, 'steel', 6), rod('carryB', [.09, 0, .82], [.06, 0, .885], .014, 'steel', 6), cyl('carry', .017, .15, [0, 0, .885], 'rubber', 8, 'x'),
    tube('hose', [[-.10, .10, .45], [-.16, .16, .52], [-.13, .13, .68]], .014, 'solar', 6),
  )),
  /** A rugged tablet with a floor plan on its screen, a stylus clipped to its side. */
  PLANNER: device(() => join(
    box('case', [.54, .058, .68], [0, 0, .35], 'graphite', 0), corners((x, y, i) => box('corner' + i, [.090, .078, .090], [x * .245, 0, .35 + y * .315], 'rubber')),
    box('screen', [.470, .012, .55], [0, -.030, .375], 'petrol'), box('key', [.090, .012, .024], [0, -.031, .060], 'zinc'),
    // A small works, drawn to scale.
    repeat(4, (k) => box('gridX' + k, [.440, .004, .004], [0, -.0365, .19 + k * .125], 'solar')), repeat(3, (k) => box('gridY' + k, [.004, .004, .52], [-.12 + k * .12, -.0366, .375], 'solar')),
    box('hall', [.17, .006, .14], [-.09, -.0385, .46], 'charge'), box('shed', [.10, .006, .10], [.12, -.0385, .53], 'charge'), box('beltA', [.20, .006, .018], [.09, -.0385, .43], 'lamp_warm'), box('beltB', [.018, .006, .20], [.18, -.0385, .335], 'lamp_warm'), box('site', [.12, .006, .080], [-.10, -.0385, .27], 'poppy'),
    cyl('stylus', .013, .42, [.287, 0, .37], 'ivory', 8), cone('nib', .004, .013, .034, [.287, 0, .143], 'graphite', 8), box('loop', [.040, .034, .050], [.278, 0, .50], 'rubber'),
  )),
  /** A field telescope: eyepiece, focus collar, draw tube, objective in its dew shield. */
  TELESCOPE: device(() => join(
    cyl('eyecup', .062, .050, [-.415, 0, .15], 'rubber', 14, 'x'), cyl('eyepiece', .050, .080, [-.355, 0, .15], 'graphite', 14, 'x'), cyl('draw', .066, .22, [-.215, 0, .15], 'zinc', 16, 'x'),
    cyl('focus', .088, .060, [-.105, 0, .15], 'rubber', 16, 'x'), cyl('ring', .092, .014, [-.066, 0, .15], 'poppy', 16, 'x'), solid('taper', 'cone(.082,.118,.16,segs=18) | rot(0,90,0) | move(.020,0,.15)', 'petrol'),
    cyl('barrel', .118, .20, [.20, 0, .15], 'petrol', 18, 'x'), cyl('shield', .136, .14, [.355, 0, .15], 'graphite', 18, 'x'), cyl('rim', .142, .018, [.427, 0, .15], 'zinc', 18, 'x'), cyl('lens', .112, .008, [.4385, 0, .15], 'lens', 16, 'x'),
    box('shoe', [.12, .050, .034], [.16, 0, .024], 'graphite'), box('finder', [.13, .030, .030], [.02, 0, .262], 'graphite'),
  )),
  /** Two swept blades on a hub; a wrapped grip by the elbow, bright edges, coloured tips so it is found again. */
  BLADERANG: {budgetClass: 'tool', pieces: {head: {mesh: () => cyl('tip', .036, .034, [.249, -.217, .040], 'poppy', 12), seats: [[0, 0, 0]]}}, mesh: () => join(
    plateZ('armA', [[-.285, -.24], [-.275, .10], [-.240, .275], [-.185, .270], [-.165, .10], [-.150, -.17]], .040, .024, 'steel'), plateZ('armB', [[-.24, -.285], [.10, -.275], [.275, -.240], [.270, -.185], [.10, -.165], [-.17, -.150]], .040, .024, 'steel'),
    plateZ('edgeA', [[-.302, -.20], [-.292, .10], [-.258, .245], [-.240, .245], [-.268, .10], [-.278, -.20]], .040, .012, 'zinc'), plateZ('edgeB', [[-.20, -.302], [.10, -.292], [.245, -.258], [.245, -.240], [.10, -.268], [-.20, -.278]], .040, .012, 'zinc'),
    box('wrapA', [.168, .12, .040], [-.228, -.115, .040], 'rubber'), box('wrapB', [.12, .168, .040], [-.115, -.228, .040], 'rubber'), cyl('hub', .080, .050, [-.215, -.215, .040], 'graphite', 14), cyl('pin', .034, .058, [-.215, -.215, .040], 'gold', 10), cyl('tipA', .036, .034, [-.217, .249, .040], 'poppy', 12),
  )},
  /** Stock, receiver, two grips, the fuel bottle slung under it; the burner is the head. */
  FLAMETHROWER: tool(() => join(
    plateY('stock', [[-.485, .165], [-.440, .165], [-.330, .285], [-.330, .345], [-.485, .345]], 0, .050, 'graphite'), box('pad', [.022, .064, .19], [-.488, 0, .255], 'rubber'),
    solid('grip', 'box(.072,.056,.17) | rot(0,-14,0) | move(-.250,0,.205)', 'rubber'), tube('guard', [[-.205, 0, .27], [-.170, 0, .205], [-.115, 0, .205], [-.100, 0, .27]], .008, 'steel', 6), box('trigger', [.014, .016, .050], [-.165, 0, .245], 'zinc'),
    box('receiver', [.54, .080, .095], [-.075, 0, .315], 'graphite'), box('shroud', [.40, .070, .070], [.010, 0, .392], 'petrol'), repeat(5, (k) => box('vent' + k, [.040, .074, .020], [-.13 + k * .070, 0, .397], 'coal')), box('sight', [.080, .024, .024], [-.21, 0, .374], 'steel'),
    cyl('foregrip', .032, .13, [.135, 0, .205], 'rubber', 10), cyl('valve', .026, .060, [-.02, 0, .250], 'gold', 10), cone('shoulder', .074, .030, .050, [-.02, 0, .205], 'alu', 16), cyl('bottle', .074, .150, [-.02, 0, .106], 'alu', 16), cyl('hazard', .0765, .034, [-.02, 0, .130], 'poppy', 16), cyl('base', .066, .034, [-.02, 0, .017], 'graphite', 16),
    tube('hose', [[-.02, .030, .245], [.060, .062, .250], [.18, .055, .310]], .012, 'rubber', 6),
  ), () => join(
    cyl('feed', .018, .11, [.245, 0, .392], 'steel', 8, 'x'), cyl('jacket', .054, .17, [.375, 0, .392], 'zinc', 16, 'x'), cyl('flare', .062, .024, [.472, 0, .392], 'steel', 16, 'x'), cyl('mouth', .044, .006, [.486, 0, .392], 'coal', 14, 'x'), repeat(3, (k) => cyl('slot' + k, .0555, .010, [.325 + k * .042, 0, .392], 'graphite', 16, 'x')), cyl('pilot', .010, .12, [.40, 0, .328], 'gold', 6, 'x'),
  )),
  /** A gravity spray gun: cup below, air fitting under the grip, the air cap is the head. */
  PAINT_SPRAYER: tool(() => join(
    solid('grip', 'box(.090,.070,.25) | bevel(vertical,.02) | rot(0,-10,0) | move(-.240,0,.165)', 'rubber'), cyl('fitting', .024, .060, [-.215, 0, .030], 'gold', 10), solid('trigger', 'box(.022,.030,.14) | rot(0,16,0) | move(-.135,0,.215)', 'zinc'),
    box('body', [.42, .080, .100], [-.055, 0, .345], 'alu', 0), cyl('dial', .038, .040, [-.283, 0, .345], 'graphite', 12, 'x'), cyl('knob', .024, .036, [-.300, 0, .300], 'gold', 10, 'x'), rod('hook', [-.07, 0, .39], [-.03, 0, .432], .010, 'steel', 6),
    cyl('neck', .030, .060, [.080, 0, .280], 'steel', 10), cyl('lid', .108, .034, [.080, 0, .245], 'graphite', 18), cyl('cup', .100, .200, [.080, 0, .130], 'milk', 18), cyl('paint', .1025, .060, [.080, 0, .070], 'poppy', 18), cyl('foot', .092, .030, [.080, 0, .015], 'graphite', 18),
  ), () => join(cyl('barrel', .040, .070, [.185, 0, .345], 'alu', 14, 'x'), cyl('ring', .056, .036, [.225, 0, .345], 'graphite', 14, 'x'), cyl('cap', .046, .030, [.258, 0, .345], 'gold', 14, 'x'), ends((s, i) => box('horn' + i, [.034, .022, .030], [.282, s * .034, .345], 'gold')), cyl('nozzle', .014, .060, [.285, 0, .345], 'steel', 8, 'x'))),
  /** A line gun: pistol grip, spool, and the folded grapple in its muzzle. */
  LINE_HOOK: device(() => join(
    solid('grip', 'box(.090,.13,.24) | bevel(vertical,.02) | rot(-10,0,0) | move(0,.030,.12)', 'rubber'), box('trigger', [.024, .036, .070], [0, -.062, .20], 'poppy'), shell('body', [[.22, .13, .15, .03], [.27, .17, .18, .04], [.50, .17, .18, .04], [.55, .13, .13, .03]], 'petrol'),
    cyl('spool', .100, .060, [.110, 0, .37], 'graphite', 16, 'x'), cyl('line', .078, .062, [.112, 0, .37], 'rope', 16, 'x'), cyl('axle', .024, .080, [.115, 0, .37], 'zinc', 8, 'x'), box('plate', [.014, .11, .15], [-.090, 0, .38], 'ivory'),
    cyl('muzzle', .056, .070, [0, 0, .575], 'steel', 14), cyl('shaft', .020, .16, [0, 0, .67], 'zinc', 8), cone('hub', .026, .040, .040, [0, 0, .725], 'steel', 10),
    around(3, (a, k) => moved(`rot(0,0,${a})`, rod('claw' + k, [.012, 0, .635], [.100, 0, .735], .015, 'steel', 6), rod('barb' + k, [.096, 0, .738], [.136, 0, .660], .014, 'zinc', 6, .004)), 30), cone('tip', .030, .004, .055, [0, 0, .772], 'zinc', 10),
  )),
  /** A spinning rod as it lies and in its icon: bowed, its float and hook out. In the hand the engine bends it, `reel` turning. */
  FISHING_ROD: {budgetClass: 'tool', pieces: {
    reel: {seats: [], mesh: () => join(cyl('spool', .050, .050, [0, 0, 0], 'milk', 14, 'x'), ends((s, i) => cyl('rim' + i, .068, .010, [s * .030, 0, 0], 'graphite', 16, 'x')), cyl('hub', .024, .080, [0, 0, 0], 'zinc', 8, 'x'), box('crank', [.010, .016, .078], [-.044, 0, .026], 'zinc'), cyl('knob', .014, .040, [-.064, 0, .060], 'poppy', 8, 'x'))},
    grip: {seats: [], mesh: () => join(cyl('cork', .026, .19, [0, 0, -.395], 'timber_light', 10), cyl('butt', .029, .018, [0, 0, -.491], 'rubber', 10), cyl('seat', .021, .13, [0, 0, -.265], 'graphite', 8), box('foot', [.018, .040, .080], [0, .035, -.265], 'zinc'), cyl('fore', .023, .070, [0, 0, -.175], 'timber_light', 10))},
  }, mesh: () => {
    const at = [[.297, .012], [.262, .124], [.220, .245], [.150, .435], [.075, .600], [-.020, .755], [-.120, .865], [-.215, .935]].map(([y, z]) => [0, y, z]);
    return join(tube('blank', at.slice(2), .0125, 'graphite', 6), rod('grip', at[0], at[2], .029, 'timber_light', 10), rod('butt', [0, .300, .004], [0, .291, .032], .033, 'rubber', 10), rod('tip', at[6], [0, -.219, .938], .0145, 'poppy', 6),
      repeat(4, (k) => { const [, y, z] = at[k + 3]; return solid('guide' + k, `pipe(${[.026, .021, .017, .013][k]},${[.018, .014, .011, .008][k]},.008,segs=8) | rot(90,0,0) | move(0,${y - .014},${z - .024})`, 'zinc'); }),
      cyl('reel', .056, .050, [0, .172, .235], 'milk', 14, 'x'), ends((s, i) => cyl('rim' + i, .076, .012, [s * .031, .172, .235], 'graphite', 16, 'x')), box('crank', [.012, .080, .016], [.050, .145, .235], 'zinc'), cyl('knob', .015, .044, [.072, .112, .235], 'poppy', 8, 'x'),
      cyl('line', .004, .42, [0, -.218, .725], 'milk', 4), ball('floatTop', .036, [0, -.218, .500], 'poppy', 10, 7), cone('floatLow', .010, .032, .070, [0, -.218, .455], 'milk', 10), cyl('leader', .004, .16, [0, -.218, .345], 'milk', 4), tube('hook', [[0, -.218, .270], [0, -.218, .215], [0, -.200, .195], [0, -.178, .205], [0, -.174, .235]], .007, 'steel', 6));
  }},
  /** A reusable token: raised rim, three arrows chasing round. */
  COIN: () => join(cyl('disc', .272, .060, [0, 0, .038], 'gold', 28), pipe('rim', .290, .245, .076, [0, 0, .038], 'gold', 28), around(3, (a, k) => join(solid('arrow' + k, `box(.17,.044,.018) | move(0,.115,.074) | rot(0,0,${a})`, 'copper'), solid('head' + k, `extrude2d([(.072,.070),(.150,.115),(.072,.160)],.0655,.0845) | rot(0,0,${a})`, 'copper')))),
};
