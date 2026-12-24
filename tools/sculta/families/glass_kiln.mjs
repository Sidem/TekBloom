// Glass Kiln (GLASS_KILN, 1x1x1, game x, y and z in +-.5): a glassblower's beehive. Courses of brick bound by iron hoops,
// a glowing arch, a crooked chimney, and a blowpipe on a copper fork with the gather in the heat before the arch.
// The front is -y. factory/process/kiln/view.rs poses the attachments: the `glow` in the arch and the `lamp` in the
// machine's own place, the `pipe` from the gather at (0, -.435, -.12) up to the right over the fork, turning about itself,
// and the `gather` on its end, which grows with the batch.
import {box, cyl, pipe, solid, repeat, join} from '../components.mjs';

export const block = 'GLASS_KILN';
export const label = 'Glass Kiln';
export const tiers = 1;
export const budgetClass = 'common';

const round = (v) => +v.toFixed(4);
/** The beehive stands a little back, so the gather fits before the arch. */
const BACK = .07;
/** Radius of each course of bricks, from the hearth up. */
const COURSES = [.400, .405, .395, .365, .315];
const FOOT = -.36, HIGH = .110, BRICKS = 14;
/** The arch: half its width, and the height its round part springs from. */
const HALF = .125, SPRING = -.14;
const arch = (w, z0) => `[(${-w},${z0}),(${w},${z0}),${repeat(9, (k) => `(${round(Math.cos((k * Math.PI) / 8) * w)},${round(SPRING + Math.sin((k * Math.PI) / 8) * w)})`)}]`;
/** An arch from depth `y0` (front) to `y1`. */
const archway = (name, w, z0, y0, y1, mat) => solid(name, `extrude2d(${arch(w, z0)},${-y1},${-y0}) | rot(90,0,0)`, mat);

/** Course `n` of radius `r`: every other one laid half a brick on, open where the arch is. */
const course = (r, n) => repeat(BRICKS, (k) => {
  const a = ((k + (n % 2) / 2) / BRICKS) * 360, across = Math.sin((a * Math.PI) / 180) * r;
  if (n < 4 && Math.cos((a * Math.PI) / 180) > 0 && Math.abs(across) < .20) return '';
  const wide = round(((2 * Math.PI * r) / BRICKS) * .90), dark = (k * 5 + n * 3) % 7 < 2;
  return solid(`brick${n}_${k}`, `box(${wide},.06,${round(HIGH - (dark ? .020 : .012))}) | move(0,${round(-r + .03)},0) | rot(0,0,${round(a)}) | move(0,${BACK},${round(FOOT + HIGH * (n + .5))})`, dark ? 'brick_dark' : 'firebrick');
});

export const body = () => join(
  // An iron hearth on feet.
  box('hearth', [.92, .92, .09], [0, 0, -.425], 'petrol', .05),
  box('hearthTop', [.96, .96, .025], [0, 0, -.3725], 'steel', .06),
  repeat(4, (k) => box('foot' + k, [.16, .16, .045], [k % 2 ? .37 : -.37, k > 1 ? .37 : -.37, -.4775], 'graphite')),
  box('ashDoor', [.26, .02, .055], [0, -.463, -.430], 'copper'),
  // The beehive: a mortar core, bricks laid in courses, two hoops, a cap of tiles.
  repeat(5, (n) => cyl('core' + n, round(COURSES[n] - .016), HIGH, [0, BACK, FOOT + HIGH * (n + .5)], 'mortar', 14)),
  COURSES.map(course),
  pipe('hoopLow', .422, .380, .028, [0, BACK, FOOT + HIGH * 1], 'graphite', 14),
  pipe('hoopHigh', .413, .350, .028, [0, BACK, FOOT + HIGH * 3], 'graphite', 14),
  solid('cap', `cone(.325,.245,.045,segs=14) | move(0,${BACK},.2125)`, 'brick_dark'),
  cyl('capPlate', .235, .02, [0, BACK, .243], 'steel', 14),
  // The arch: jambs and seven stones round a dark throat.
  archway('throat', HALF + .02, FOOT + .005, -.348, -.20, 'graphite'),
  repeat(2, (i) => box('jamb' + i, [.065, .16, .22], [(i ? 1 : -1) * (HALF + .0325), -.295, -.25], 'mortar')),
  repeat(7, (k) => solid('stone' + k, `box(${k === 3 ? '.078,.172,.076' : '.072,.16,.068'}) | move(0,0,${HALF + .032}) | rot(0,${round(-77 + k * 25.67)},0) | move(0,-.295,${SPRING})`, k === 3 ? 'copper' : 'mortar')),
  box('sill', [.40, .10, .03], [0, -.385, -.350], 'steel'),
  // The chimney, a little crooked, under a copper cowl.
  solid('chimney', 'cyl(.085,.40,segs=10) | rot(-4,-5,0) | move(-.215,.275,.235)', 'firebrick'),
  solid('chimneyBand', 'cyl(.098,.035,segs=10) | rot(-4,-5,0) | move(-.226,.284,.355)', 'graphite'),
  solid('cowl', 'cone(.115,.080,.045,segs=10) | rot(-4,-5,0) | move(-.233,.289,.443)', 'copper'),
  // The fork the pipe rests on.
  cyl('forkFoot', .035, .02, [.40, -.43, -.352], 'copper', 8),
  cyl('forkPost', .013, .39, [.40, -.43, -.155], 'copper', 6),
  repeat(2, (i) => solid('forkTine' + i, `box(.016,.016,.075) | rot(${i ? 35 : -35},0,0) | move(.40,${i ? -.452 : -.408},.060)`, 'copper')),
  // Rods of coloured glass in a pot, and a pail of charcoal.
  cyl('pot', .060, .13, [.405, .405, -.295], 'copper', 10),
  repeat(5, (k) => solid('rod' + k, `cyl(.012,.34,segs=6) | rot(${[-7, 6, 2, -5, 8][k]},${[6, 7, -8, -7, -1][k]},0) | move(${round(.405 + [.018, .022, -.022, -.018, 0][k])},${round(.405 + [.018, -.018, -.010, .022, 0][k])},-.135)`, ['poppy', 'solar', 'charge', 'lamp_warm', 'ivory'][k])),
  solid('pail', 'cone(.050,.068,.10,segs=10) | move(-.400,-.400,-.310)', 'steel'),
  repeat(3, (k) => solid('coal' + k, `icosphere(.032,0) | move(${round(-.400 + [-.026, .028, 0][k])},${round(-.400 + [.012, .016, -.026][k])},-.250)`, 'graphite')),
);

export const attachments = {
  /** The fire seen through the arch. */
  glow: {budgetClass: 'common', mesh: () => archway('fire', HALF, round(FOOT + .025), -.356, -.32, 'molten')},
  /** The blowpipe along +z, the gather's middle at the origin. */
  pipe: {budgetClass: 'common', mesh: () => join(
    cyl('iron', .0125, .47, [0, 0, .255], 'steel', 8),
    cyl('grip', .022, .12, [0, 0, .415], 'timber', 8),
    cyl('mouthpiece', .018, .03, [0, 0, .495], 'copper', 8),
    box('mark', [.050, .012, .016], [0, 0, .335], 'poppy'),
  )},
  /** The gather of molten glass, round the origin: hotter than the fire behind it, so it stands out before the arch. */
  gather: {budgetClass: 'common', mesh: () => solid('gather', 'sphere(.055,segs=12,rings=8)', 'lamp_warm')},
  /** The status lamp on the hearth, in the machine's own place. */
  lamp: {budgetClass: 'common', mesh: () => join(
    cyl('lampSeat', .040, .022, [-.24, -.42, -.349], 'copper', 10),
    cyl('lampGlass', .030, .035, [-.24, -.42, -.3225], 'status_lamp', 10),
    solid('lampDome', 'cone(.030,.012,.018,segs=10) | move(-.24,-.42,-.296)', 'status_lamp'),
  )},
};

/** Chimney smoke, and the product on the capping plate. */
export const anchors = () => [
  {kind: 'smoke', at: [-.235, .290, .47], size: .45},
  {kind: 'display', at: [.06, .05, .253], size: 1},
];
