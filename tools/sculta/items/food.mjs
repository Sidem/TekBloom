// Food and farm goods: crops, what the mill, the dairy, the abattoir and the fish house make of them, and meals.
import {box, cyl, pipe, solid, repeat, join} from '../components.mjs';
import {ends, corners, around, along, ball, cone, rod, plateX, plateY, plateZ, shell, moved, r4} from '../shapes.mjs';

/** An egg-shaped lump `[long, wide, high]` at `at`, turned about the upright axis. */
const blob = (n, [x, y, z], at, mat, turn = 0, segs = 8, rings = 5) => solid(n, `sphere(1,segs=${segs},rings=${rings}) | scale(${x},${y},${z}) | rot(0,0,${turn}) | move(${at.map(r4)})`, mat);
/** An open paper or cloth sack of `mat`, its rim rolled, filled with `fill`. */
const bag = (mat, fill, mark, w = .52, h = .52) => join(
  shell('sack', [[0, w * .86, w * .74, .10], [h * .16, w, w * .86, .13], [h * .70, w * .94, w * .80, .13], [h, w * .80, w * .68, .12]], mat),
  shell('rim', [[h - .035, w * .87, w * .75, .13], [h + .025, w * .86, w * .74, .13]], mat),
  shell('fill', [[h, w * .72, w * .60, .11], [h + .060, w * .52, w * .42, .10], [h + .095, w * .20, w * .16, .04]], fill),
  mark && box('mark', [w * .36, .020, h * .30], [0, -w * .425, h * .42], mark),
);
/** A glass bottle: body, shoulder, neck and cap over its contents. */
const bottle = (mat, cap, label, r = .17, h = .46) => join(
  cyl('body', r, h, [0, 0, h / 2], mat, 16), cone('shoulder', r, .055, .11, [0, 0, h + .055], mat, 16), cyl('neck', .055, .080, [0, 0, h + .145], mat, 12), cyl('cap', .066, .050, [0, 0, h + .195], cap, 12),
  cyl('label', r + .004, h * .42, [0, 0, h * .46], label, 16), cyl('foot', r + .006, .022, [0, 0, .011], 'glass_light', 16),
);
/** A white tray under a cut of meat. */
const tray = join(shell('tray', [[0, .62, .46, .06], [.050, .70, .54, .07]], 'plastic'), shell('pad', [[.050, .62, .46, .06], [.056, .62, .46, .06]], 'milk'));
const cut = (outline, z, high, mat, name) => plateZ(name, outline, z, high, mat);
const round = (levels) => levels.map(([y, wide, lo, hi, c]) => [y, wide, lo, hi, Math.min(c, wide * .4, (hi - lo) * .4)]);
const fish = (L, w, h, back, belly) => join(
  along('belly', round([[L * .40, w * .30, h * .36, h * .60, .01], [L * .18, w * .80, h * .10, h * .70, .05], [-L * .12, w, 0, h * .74, .06], [-L * .36, w * .66, h * .16, h * .70, .04], [-L * .48, w * .16, h * .38, h * .54, .01]]), belly, 3),
  along('back', round([[L * .41, w * .26, h * .46, h * .62, .01], [L * .18, w * .72, h * .44, h * .90, .05], [-L * .12, w * .90, h * .46, h, .06], [-L * .36, w * .60, h * .44, h * .82, .04], [-L * .47, w * .14, h * .46, h * .58, .01]]), back, 3),
  plateX('tail', [[L * .37, h * .48], [L * .52, h * 1.02], [L * .47, h * .50], [L * .52, 0]], 0, .022, back), plateX('dorsal', [[-L * .16, h * .90], [L * .02, h * 1.28], [L * .16, h * .86]], 0, .018, back),
  ends((s, i) => join(ball('eye' + i, h * .075, [s * w * .30, -L * .37, h * .60], 'coal', 6, 4), solid('fin' + i, `box(.012,${r4(L * .14)},${r4(h * .24)}) | rot(28,${s * 32},0) | move(${r4(s * w * .50)},${r4(-L * .12)},${r4(h * .34)})`, back))),
);
const lying = (mesh) => moved('rot(0,0,-90)', mesh);

export const items = {
  /** A tied sheaf: stalks spread above and below the band, heavy ears on top. */
  WHEAT: () => join(
    cone('stalks', .17, .070, .34, [0, 0, .17], 'straw', 12), cone('spread', .070, .15, .20, [0, 0, .44], 'straw', 12), cyl('band', .086, .050, [0, 0, .335], 'rope', 12),
    around(8, (a, k) => solid('ear' + k, `sphere(1,segs=5,rings=4) | scale(.034,.034,.105) | rot(0,24,0) | move(.150,0,.60) | rot(0,0,${a})`, 'grain'), 10),
    around(3, (a, k) => solid('mid' + k, `sphere(1,segs=5,rings=4) | scale(.034,.034,.110) | rot(0,10,0) | move(.060,0,.680) | rot(0,0,${a})`, 'grain')),
  ),
  SOYBEANS: () => join(
    cone('heap', .28, .14, .13, [0, 0, .065], 'bean', 12), cone('top', .14, .05, .060, [0, 0, .160], 'bean', 10),
    repeat(5, (k) => { const a = k * 2.399, r = .070 + k * .031; return ball('bean' + k, .034, [r * Math.cos(a), r * Math.sin(a), .225 - r * .62], 'bean', 6, 4); }),
    // Two open pods beside it.
    ends((s, i) => join(blob('pod' + i, [.16, .038, .032], [s * .20, -.20 + i * .05, .034], 'leaf', s * 24, 6, 4), repeat(2, (k) => ball('pea' + i + k, .026, [s * .20 + (k - .5) * .11, -.20 + i * .05 + s * (k - .5) * .045, .058], 'bean', 6, 4)))),
  ),
  POTATO: () => join(
    blob('a', [.19, .13, .12], [-.12, .08, .118], 'potato', 18), blob('b', [.17, .125, .115], [.15, .07, .113], 'potato', -32), blob('c', [.18, .12, .11], [.02, -.15, .108], 'potato', 8), blob('d', [.16, .12, .105], [.01, 0, .290], 'potato', 60),
    [[-.20, -.01, .16], [.18, -.03, .165], [.07, -.255, .13], [.04, -.09, .345]].map((at, k) => ball('eye' + k, .016, at, 'timber_dark', 4, 3)),
  ),
  STRAW: () => join(
    box('bale', [.80, .52, .46], [0, 0, .235], 'straw', .03), ends((s, i) => box('end' + i, [.020, .46, .40], [s * .402, 0, .235], 'grain')),
    ends((s, i) => join(box('twineTop' + i, [.022, .534, .012], [s * .20, 0, .467], 'timber'), ends((t, k) => box('twineSide' + i + k, [.022, .010, .46], [s * .20, t * .262, .238], 'timber')))),
    repeat(8, (k) => rod('stalk' + k, [-.34 + k * .09, -.262, .10 + (k * 37 % 5) * .06], [-.28 + k * .09 + (k % 2) * .05, -.285, .14 + (k * 23 % 6) * .05], .008, 'grain', 4)),
  ),
  FLOUR: () => bag('burlap', 'milk', 'ivory'),
  BRAN: () => join(shell('bowl', [[0, .34, .34, .10], [.10, .56, .56, .17], [.21, .64, .64, .19]], 'timber_light'), shell('bran', [[.205, .58, .58, .17], [.28, .40, .40, .12], [.335, .14, .14, .04]], 'crust'),
    repeat(8, (k) => { const a = k * 2.4, r = .06 + k * .023; return solid('flake' + k, `box(.050,.030,.010) | rot(${20 + k * 7},${k * 13},${k * 41}) | move(${r4(r * Math.cos(a))},${r4(r * Math.sin(a))},${r4(.342 - r * .42)})`, 'bean'); })),
  VEG_OIL: () => bottle('oil', 'leaf', 'ivory'),
  VEG_PROTEIN: () => join(tray, repeat(3, (j) => repeat(3, (i) => solid('chunk' + j + i, `box(.15,.11,.090) | bevel(vertical,.03) | rot(${(i * 7 + j * 5) % 9 - 4},0,${(i * 31 + j * 47) % 40 - 20}) | move(${-.19 + i * .19},${-.14 + j * .14},.105)`, (i + j) % 2 ? 'bean' : 'crust'))),
    ends((s, i) => solid('up' + i, `box(.15,.11,.090) | bevel(vertical,.03) | rot(6,0,${s * 25}) | move(${s * .11},0,.200)`, 'crust'))),
  /** A stainless churn with two handles. */
  MILK: () => join(
    cyl('body', .205, .40, [0, 0, .20], 'alu', 16), repeat(2, (k) => cyl('hoop' + k, .211, .026, [0, 0, .030 + k * .31], 'zinc', 16)), cone('shoulder', .205, .115, .12, [0, 0, .46], 'alu', 16), cyl('neck', .115, .090, [0, 0, .565], 'alu', 12),
    cyl('lid', .140, .034, [0, 0, .625], 'steel', 14), cyl('knob', .044, .050, [0, 0, .665], 'graphite', 8),
    ends((s, i) => join(rod('armA' + i, [s * .11, 0, .585], [s * .215, 0, .560], .014, 'steel', 6), rod('armB' + i, [s * .215, 0, .565], [s * .205, 0, .410], .014, 'steel', 6))),
  ),
  EGGS: () => join(box('tray', [.70, .50, .080], [0, 0, .040], 'ash', .04), repeat(2, (j) => repeat(3, (i) => join(
    solid('egg' + j + i, `sphere(1,segs=8,rings=5) | scale(.076,.076,.104) | move(${-.215 + i * .215},${-.115 + j * .23},.170)`, (i + j) % 3 ? 'fat' : 'potato')))), box('wall', [.66, .024, .046], [0, 0, .100], 'ash'), ends((s, i) => box('rib' + i, [.024, .46, .044], [s * .1075, 0, .100], 'ash'))),
  WOOL: () => join(blob('core', [.33, .25, .20], [0, 0, .24], 'wool', 0, 10, 6), around(7, (a, k) => solid('tuft' + k, `sphere(${.120 + (k % 3) * .012},segs=6,rings=4) | move(.235,0,${.13 + (k % 2) * .10}) | scale(1,.80,1) | rot(0,0,${a})`.replace(/ \| scale\(1,.80,1\)/, ''), 'wool')),
    ball('topA', .135, [-.12, .02, .38], 'wool', 7, 5), ball('topB', .130, [.11, -.03, .39], 'wool', 7, 5)),
  MANURE: () => join(cone('foot', .34, .24, .16, [0, 0, .080], 'dung', 11), cone('crown', .24, .07, .20, [0, 0, .260], 'dung', 10), repeat(4, (k) => { const a = k * 1.6; return blob('clod' + k, [.080, .066, .055], [.25 * Math.cos(a), .25 * Math.sin(a), .13 + (k % 2) * .05], 'dung', k * 40, 6, 5); }),
    repeat(8, (k) => { const a = k * .8 + .3, r = .13 + (k % 3) * .06; return solid('straw' + k, `box(.15,.014,.012) | rot(0,${-34 + k * 3},${k * 53}) | move(${r4(r * Math.cos(a))},${r4(r * Math.sin(a))},${r4(.385 - r * .95)})`, 'straw'); })),
  BONE_MEAL: () => bag('ivory', 'chalk', 'petrol'),
  /** A cheese wheel with a wedge cut out of it. */
  CHEESE: () => join(
    solid('wheel', 'cyl(.31,.22,segs=20) | move(0,0,.11) | cut(box(.40,.40,.60) | rot(0,0,45) | move(0,-.30,.10))', 'cheese'), cyl('rindTop', .29, .010, [0, .02, .222], 'butter', 16).replace(' | mat', ' | cut(box(.42,.42,.60) | rot(0,0,45) | move(0,-.30,.20)) | mat'),
    [[-.05, .035], [-.12, .13], [-.19, .06]].map(([x, z], k) => ball('holeL' + k, .024, [x, -.0172 + x + .0015, z + .03], 'grain', 6, 4)), [[.07, .12], [.14, .05], [.17, .15]].map(([x, z], k) => ball('holeR' + k, .024, [x, -.0172 - x + .0015, z], 'grain', 6, 4)),
  ),
  BUTTER: () => join(box('paper', [.68, .46, .012], [0, 0, .006], 'milk'), solid('fold', 'box(.68,.12,.010) | rot(28,0,0) | move(0,.26,.034)', 'milk'), box('block', [.54, .24, .22], [.02, 0, .122], 'butter', 0), box('slice', [.040, .24, .22], [-.31, -.01, .122], 'butter', 0),
    repeat(4, (k) => box('line' + k, [.008, .10, .006], [-.12 + k * .10, -.05, .233], 'cheese'))),
  WHEY: () => join(cone('pail', .17, .235, .42, [0, 0, .21], 'alu', 16), pipe('rim', .246, .222, .026, [0, 0, .425], 'steel', 16), cyl('whey', .226, .012, [0, 0, .418], 'butter', 16), cyl('hoop', .207, .020, [0, 0, .20], 'zinc', 16),
    ends((s, i) => join(box('ear' + i, [.030, .050, .060], [s * .245, 0, .430], 'steel'), rod('bailA' + i, [s * .245, 0, .45], [s * .15, 0, .610], .011, 'steel', 6))), cyl('grip', .020, .31, [0, 0, .612], 'timber', 8, 'x')),
  /** A rib steak: the red eye in its rim of fat, the bone along one side. */
  BEEF: () => join(tray, cut([[-.24, -.10], [-.10, -.19], [.14, -.17], [.25, -.04], [.22, .11], [.04, .17], [-.17, .14]], .100, .090, 'fat', 'rim'), cut([[-.20, -.08], [-.09, -.155], [.12, -.138], [.205, -.03], [.18, .085], [.03, .135], [-.14, .11]], .103, .096, 'meat', 'eye'),
    solid('vein', 'box(.20,.014,.010) | rot(0,0,24) | move(.02,.01,.151)', 'fat'), solid('veinB', 'box(.11,.012,.010) | rot(0,0,-38) | move(-.06,-.05,.151)', 'fat'), rod('bone', [-.27, .13, .115], [.17, .205, .115], .034, 'chalk', 8)),
  /** Two chops, the rib bones sticking out. */
  MUTTON: () => join(tray, ends((s, i) => join(blob('chop' + i, [.125, .105, .050], [s * .13, -.07, .110 + i * .012], 'fat'), blob('eye' + i, [.100, .080, .054], [s * .13, -.075, .113 + i * .012], 'cherry'), rod('bone' + i, [s * .13, 0, .110], [s * .10, .24, .150], .022, 'chalk', 7), ball('knuckle' + i, .032, [s * .10, .24, .150], 'chalk', 6, 4)))),
  PORK: () => join(tray, cut([[-.25, -.14], [.22, -.16], [.26, .10], [-.22, .15]], .080, .050, 'pork', 'low'), cut([[-.25, -.135], [.22, -.155], [.255, .095], [-.22, .145]], .116, .022, 'fat', 'mid'), cut([[-.245, -.13], [.215, -.15], [.25, .09], [-.215, .14]], .146, .038, 'pork', 'high'),
    cut([[-.236, -.126], [.206, -.145], [.208, -.123], [-.234, -.104]], .170, .014, 'crust', 'rind')),
  /** A plucked bird, breast up, legs tied. */
  CHICKEN: () => join(tray, blob('breast', [.215, .155, .135], [-.04, 0, .180], 'poultry', 0, 10, 6), ends((s, i) => join(blob('thigh' + i, [.115, .062, .070], [.10, s * .125, .140], 'poultry', s * -14, 7, 5), rod('drum' + i, [.17, s * .100, .150], [.29, s * .040, .185], .034, 'poultry', 7, .020), ball('foot' + i, .026, [.297, s * .038, .187], 'chalk', 6, 3), blob('wing' + i, [.090, .034, .046], [-.09, s * .155, .170], 'poultry', s * 18, 7, 4))), box('string', [.014, .130, .014], [.262, 0, .196], 'milk')),
  ANIMAL_FAT: () => join(shell('crock', [[0, .40, .36, .10], [.050, .50, .46, .13], [.24, .54, .50, .14]], 'tile'), shell('rim', [[.235, .57, .53, .15], [.270, .57, .53, .15]], 'ivory'), shell('fat', [[.265, .50, .46, .13], [.300, .42, .38, .12]], 'fat'), solid('curl', 'sphere(.090,segs=9,rings=6) | scale(1.2,.8,.7) | rot(0,0,30) | move(.03,0,.315)', 'milk')),
  WHITE_FISH: () => lying(fish(.84, .26, .30, 'potato', 'fish_belly')),
  OILY_FISH: () => lying(fish(.92, .17, .165, 'fish_back', 'fish_belly')),
  FISH_FILLET: () => join(tray, [[-.10, 0], [.10, 1]].map(([y, k]) => join(
    plateZ('fillet' + k, [[-.29, y - .02], [-.16, y - .085], [.12, y - .090], [.27, y - .045], [.27, y + .045], [.12, y + .080], [-.16, y + .070]], .085, .058, k ? 'pork' : 'fish_belly'),
    repeat(4, (j) => solid('flake' + k + j, `box(.008,.115,.006) | rot(0,0,${j % 2 ? 18 : -18}) | move(${-.13 + j * .095},${y},.1165)`, 'milk')))), solid('lemon', 'cyl(.060,.018,segs=12) | rot(12,0,0) | move(.24,-.01,.125)', 'cheese')),
  FISH_OIL: () => bottle('gold', 'petrol', 'fish_back', .155, .42),
  FISHMEAL: () => bag('fish_belly', 'potato', 'fish_back'),
  CHERRIES: () => join(ball('left', .125, [-.13, -.02, .122], 'cherry', 12, 8), ball('right', .120, [.13, .03, .117], 'cherry', 12, 8), rod('stemL', [-.12, -.01, .23], [.02, 0, .325], .010, 'leaf', 5), rod('stemR', [.12, .03, .22], [.02, 0, .325], .010, 'leaf', 5), plateZ('leaf', [[.01, 0], [.08, .055], [.19, .040], [.22, 0], [.17, -.045], [.07, -.045]], .322, .010, 'leaf')),
  /** A husked nut, its three eyes to the front. */
  COCONUT: () => join(ball('nut', .180, [0, .060, .178], 'coconut', 12, 8), repeat(3, (k) => ball('eye' + k, .020, [-.040 + k * .040, -.098 + (k % 2) * .004, .235 + (k % 2) * .036], 'coal', 5, 3)), repeat(3, (k) => cyl('fibre' + k, r4(.1826 * Math.cos((k - 1) * .75)), .008, [0, .060, r4(.178 + .180 * Math.sin((k - 1) * .75))], 'timber', 14))),
  /** A sealed steel tin with a clip lid: cutlery on top. */
  PACKED_MEAL: () => join(box('tin', [.62, .46, .17], [0, 0, .085], 'alu', .08), box('seal', [.630, .470, .020], [0, 0, .180], 'graphite', .08), box('lid', [.62, .46, .050], [0, 0, .215], 'ivory', .08), ends((s, i) => box('clip' + i, [.030, .13, .10], [s * .315, 0, .190], 'steel')),
    box('wrap', [.10, .472, .012], [-.16, 0, .236], 'poppy'), box('fork', [.030, .30, .010], [.08, 0, .245], 'zinc'), box('forkHead', [.060, .090, .010], [.08, .16, .2455], 'zinc'), box('spoon', [.030, .28, .010], [.18, -.02, .245], 'zinc'), blob('spoonHead', [.036, .055, .010], [.18, .15, .246], 'zinc', 0, 8, 4)),
  /** A deep plate: meat, potatoes, greens and carrots in sauce. */
  MIXED_MEAL: () => join(cone('dish', .19, .30, .10, [0, 0, .050], 'ivory', 16), cyl('rim', .315, .018, [0, 0, .101], 'petrol', 16), cyl('sauce', .262, .010, [0, 0, .108], 'crust', 14),
    blob('steak', [.13, .090, .050], [-.09, -.060, .125], 'dung', 20), [[.08, .09], [.16, .02]].map(([x, y], k) => ball('spud' + k, .056, [x, y, .135], 'butter', 7, 5)),
    [[.05, -.13], [.12, -.10]].map(([x, y], k) => solid('carrot' + k, `cyl(.036,.026,segs=8) | rot(${k * 16},${10 - k * 14},0) | move(${x},${y},${.124 + k * .008})`, 'carrot')), [[-.10, .11], [-.17, .05]].map(([x, y], k) => ball('green' + k, .058, [x, y, .135 + k * .006], 'leaf', 6, 4))),
};
