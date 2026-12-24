// Storage Box Mk1-Mk5 (STORAGE, 1x1x1): five kinds of container, each plainly made to hold things. Mk1 a plank crate,
// Mk2 an iron-bound trunk, Mk3 a corrugated freight container, Mk4 a cabinet of drawers, Mk5 a vault.
// It has no facing, so front and back (+-Y) match, and so do the flanks (+-X): most details are one box running right
// through. The lid is flat at z = .50 for stacking and the live label plate (.70 square, box_label.rs); the base stays
// .90 wide at z = -.43, where the Mk studs stand (tier_mark.rs), under a collar in the tier's colour.
import {box, cyl, pipe, solid, repeat, join} from '../components.mjs';

export const block = 'STORAGE';
export const label = 'Storage Box';
export const tiers = 5;
export const budgetClass = 'common';

const SIDES = [-1, 1];
const CORNERS = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
const WOOD = ['timber', 'timber_light', 'timber', 'timber_dark', 'timber_light'];

const base = (skid, collar) => join(
  box('skid', [.90, .90, .115], [0, 0, -.4425], skid),
  box('collar', [.93, .93, .035], [0, 0, -.368], collar, .02),
);
const corners = (name, size, r, z, mat) => CORNERS.map(([x, y], i) => box(name + i, size, [x * r, y * r, z], mat));
/** A manifest card with two printed lines, on the front and back. */
const card = (x, z, y, w = .17, h = .12) => join(
  box('card', [w, y * 2, h], [x, 0, z], 'ivory'),
  repeat(2, (i) => box('print' + i, [w * (i ? .45 : .7), y * 2 + .007, .014], [x - (i ? w * .12 : 0), 0, z + .022 - i * .044], 'graphite')),
);

const kinds = [
  // Mk1: rough planks with gaps, a diagonal brace, copper corners and rope handles.
  () => join(
    base('timber_dark', 'copper'),
    box('core', [.82, .82, .76], [0, 0, .0], 'timber_dark'),
    repeat(4, (i) => {
      const z = -.268 + i * .158, h = .145, out = [.872, .886, .868, .88][i];
      return join(box('plankX' + i, [out, .76, h], [0, 0, z], WOOD[i]), box('plankY' + i, [.76, out + .004, h - .008], [0, 0, z], WOOD[i + 1]));
    }),
    corners('post', [.115, .115, .66], .405, -.02, 'timber'),
    SIDES.map((s, i) => join(
      solid('brace' + i, `box(.86,.03,.095) | rot(0,${s * 38},0) | move(0,${s * .455},-.03)`, 'timber_light'),
      // Rope handle: a knot at each end and a sagging loop.
      repeat(2, (j) => join(
        solid('knot' + i + j, `icosphere(.034,0) | move(${s * .458},${j ? .13 : -.13},.09)`, 'rope'),
        solid('rope' + i + j, `cyl(.017,.135,segs=6) | rot(${j ? -52 : 52},0,0) | move(${s * .472},${j ? .085 : -.085},.05)`, 'rope'),
      )),
      cyl('ropeLoop' + i, .017, .085, [s * .472, 0, .008], 'rope', 6, 'y'),
    )),
    corners('footIron', [.13, .13, .07], .408, -.31, 'copper'),
    corners('headIron', [.13, .13, .07], .408, .27, 'copper'),
    card(.21, .20, .452),
    box('lidFrame', [.924, .924, .085], [0, 0, .368], 'timber_dark'),
    repeat(5, (i) => box('lidPlank' + i, [.181, .945 - .012 * (i % 2), .10], [-.38 + i * .19, 0, .45 - .003 * (i % 2)], WOOD[(i + 1) % 5])),
  ),
  // Mk2: vertical boards in a riveted steel frame, two straps over the lid, a hasp with a padlock.
  () => join(
    base('graphite', 'tier'),
    box('core', [.83, .83, .80], [0, 0, .03], 'timber_dark'),
    repeat(5, (i) => {
      const at = -.30 + i * .15, z = -.09;
      return join(box('boardX' + i, [.872, .138, .50], [0, at, z], WOOD[i]), box('boardY' + i, [.138, .872, .492], [at, 0, z], WOOD[4 - i]));
    }),
    corners('edge', [.10, .10, .82], .41, .03, 'steel'),
    box('sill', [.90, .90, .06], [0, 0, -.32], 'steel'),
    box('rim', [.90, .90, .045], [0, 0, .175], 'steel'),
    // The lid: its own boards over a steel rim, a little proud of the box.
    box('lidRim', [.935, .935, .045], [0, 0, .232], 'steel', .02),
    box('lid', [.905, .905, .23], [0, 0, .368], 'timber', .05),
    repeat(4, (i) => box('lidGroove' + i, [.911, .012, .17], [0, -.27 + i * .18, .36], 'timber_dark')),
    SIDES.map((s, i) => join(
      box('strap' + i, [.075, .945, .80], [s * .235, 0, .10], 'steel'),
      repeat(4, (j) => cyl('rivet' + i + j, .017, .966, [s * .235, 0, [-.25, -.06, .10, .37][j]], 'copper', 6, 'y')),
      box('hasp' + i, [.13, .03, .17], [0, s * .465, .22], 'copper', .015),
      box('lock' + i, [.105, .035, .095], [0, s * .478, .115], 'graphite'),
      box('keyhole' + i, [.02, .03, .04], [0, s * .4845, .11], 'copper'),
      // Ring handles on the flanks.
      solid('ring' + i, `pipe(.085,.058,.024,segs=10) | rot(0,90,0) | move(${s * .468},0,-.06)`, 'steel'),
      box('ringPlate' + i, [.035, .11, .055], [s * .452, 0, .02], 'copper'),
    )),
    corners('cap', [.105, .105, .07], .420, .458, 'steel'),
  ),
  // Mk3: a freight container on a pallet: corrugated walls, corner castings, lock rods on the doors.
  () => join(
    repeat(3, (i) => box('bearer' + i, [.90, .20, .115], [0, -.35 + i * .35, -.4425], i === 1 ? 'timber' : 'timber_light')),
    box('bearerCore', [.86, .86, .10], [0, 0, -.44], 'timber_dark'),
    box('collar', [.93, .93, .035], [0, 0, -.368], 'tier', .02),
    box('core', [.83, .83, .80], [0, 0, .04], 'petrol'),
    repeat(6, (i) => box('ribX' + i, [.885, .062, .62], [0, -.30 + i * .12, .02], 'petrol')),
    // Doors on the front and back: two leaves with a seam, hinges and lock rods.
    SIDES.map((s, i) => join(
      box('leaf' + i, [.355, .875, .60], [s * .185, 0, .02], 'firebrick'),
      repeat(2, (j) => cyl('rod' + i + j, .015, .64, [(i ? .10 : -.10), (j ? .449 : -.449), .02], 'steel', 6)),
      box('rodGrip' + i, [.11, .935, .028], [s * .145, 0, -.05], 'graphite'),
      repeat(3, (j) => box('hinge' + i + j, [.06, .90, .035], [s * .345, 0, -.18 + j * .2], 'steel')),
    )),
    box('sill', [.91, .91, .06], [0, 0, -.32], 'steel'),
    box('header', [.91, .91, .06], [0, 0, .365], 'steel'),
    corners('post', [.075, .075, .66], .42, .02, 'steel'),
    corners('castLow', [.13, .13, .095], .405, -.295, 'graphite'),
    corners('castHigh', [.13, .13, .125], .405, .4375, 'graphite'),
    // A painted number band along the flanks and a card on one door.
    box('band', [.893, .30, .13], [0, 0, .20], 'ivory'),
    repeat(3, (i) => box('mark' + i, [.90, i === 2 ? .03 : .055, .066], [0, -.085 + i * .078, .20], 'petrol')),
    card(.20, .24, .447, .15, .10),
    box('roof', [.88, .88, .09], [0, 0, .435], 'petrol'),
    repeat(5, (i) => box('roofRib' + i, [.68, .075, .10], [0, -.28 + i * .14, .45], 'petrol')),
  ),
  // Mk4: a parts cabinet: twelve wooden drawers a side in a petrol carcass, each with a cup pull and a card.
  () => join(
    base('graphite', 'tier'),
    box('carcass', [.89, .87, .76], [0, 0, .03], 'petrol', .03),
    repeat(4, (r) => repeat(3, (c) => {
      const x = -.27 + c * .27, z = -.255 + r * .168, wood = WOOD[(r * 2 + c) % 3];
      return join(
        box('drawer' + r + c, [.248, (r + c) % 4 ? .915 : .94, .148], [x, 0, z], wood),
        box('pull' + r + c, [.085, .968, .024], [x, 0, z - .032], 'copper'),
        box('tag' + r + c, [.10, .949, .036], [x, 0, z + .032], 'ivory'),
      );
    })),
    // Flanks: a steel ladder rail, louvres and lit level strips.
    repeat(5, (i) => box('louvre' + i, [.915, .40, .028], [0, 0, -.216 + i * .062], 'steel')),
    repeat(2, (i) => box('rail' + i, [.93, .045, .67], [0, i ? .33 : -.33, .03], 'steel')),
    box('level', [.92, .34, .035], [0, 0, .20], 'tier_lamp'),
    box('grip', [.955, .20, .04], [0, 0, .30], 'copper'),
    box('worktop', [.945, .945, .05], [0, 0, .43], 'timber_dark', .03),
    box('top', [.90, .90, .06], [0, 0, .47], 'timber', .04),
    corners('cap', [.10, .10, .085], .432, .4535, 'steel'),
  ),
  // Mk5: a vault with a bolted round door front and back, and barred windows onto the stacked goods on the flanks.
  () => join(
    base('petrol', 'tier'),
    box('shell', [.90, .90, .72], [0, 0, .01], 'ivory', .09),
    corners('timberPost', [.10, .10, .70], .392, .01, 'petrol'),
    corners('postIron', [.125, .125, .05], .392, .20, 'steel'),
    corners('postIronLow', [.125, .125, .05], .392, -.20, 'steel'),
    SIDES.map((s, i) => join(
      solid('doorRing' + i, `pipe(.325,.27,.06,segs=20) | rot(90,0,0) | move(0,${s * .448},.0)`, 'steel'),
      cyl('door' + i, .275, .04, [0, s * .442, 0], 'zinc', 20, 'y'),
      // Eight bolts round it, the hinge on one side, the wheel that locks it.
      repeat(8, (k) => solid('bolt' + i + k, `cyl(.020,.05,segs=6) | rot(90,0,0) | move(.232,0,0) | rot(0,${k * 45 + 22.5},0) | move(0,${s * .449},0)`, 'graphite')),
      box('hinge' + i, [.050, .050, .22], [s * -.315, s * .452, 0], 'graphite'),
      cyl('lockGlow' + i, .150, .05, [0, s * .4475, 0], 'tier_lamp', 16, 'y'),
      cyl('lockFace' + i, .132, .05, [0, s * .4505, 0], 'petrol', 16, 'y'),
      solid('wheel' + i, `pipe(.110,.088,.016,segs=16) | rot(90,0,0) | move(0,${s * .487},0)`, 'poppy'),
      repeat(3, (k) => solid('wheelSpoke' + i + k, `box(.19,.012,.018) | rot(0,${k * 60},0) | move(0,${s * (.486 + k * .0005)},0)`, 'steel')),
      cyl('lockHub' + i, .034, .066, [0, s * .463, 0], 'steel', 12, 'y'),
      // Window: a dark recess, crates and ingots behind the bars.
      box('frame' + i, [.03, .54, .44], [s * .448, 0, .0], 'steel', .0),
      box('pane' + i, [.03, .47, .37], [s * .453, 0, .0], 'glass'),
      [['timber', -.13, -.10, .17, .16], ['timber_light', .09, -.115, .20, .13], ['timber', .13, .035, .16, .14], ['copper', -.10, .02, .19, .06], ['copper', -.10, .09, .13, .05]]
        .map(([m, y, z, w, h], k) => box('goods' + i + k, [.02, w, h], [s * .462, y, z], m)),
      repeat(2, (k) => box('bar' + i + k, [.024, .022, .40], [s * .474, k ? .08 : -.08, 0], 'steel')),
    )),
    box('lidRim', [.94, .94, .05], [0, 0, .385], 'steel', .07),
    box('lid', [.91, .91, .085], [0, 0, .4425], 'ivory', .09),
    box('lidInlay', [.92, .30, .03], [0, 0, .442], 'petrol'),
    box('lidInlayY', [.30, .92, .03], [0, 0, .442], 'petrol'),
    // Pressed ribs and a ring on the lid.
    pipe('lidRing', .40, .365, .02, [0, 0, .49], 'steel', 24),
    repeat(5, (k) => box('lidRib' + k, [.46 - Math.abs(k - 2) * .06, .030, .018], [0, -.20 + k * .10, .488], 'zinc')),
  ),
];

export const body = (t) => kinds[t]();
