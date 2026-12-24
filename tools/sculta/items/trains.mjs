// The train (factory/trains/model.rs), a modern high-speed set: the locomotive is a power car with a long drawn-out nose, a dark
// windscreen over it, a window band and an orange line; the wagon continues its sides, skirts and line round an open hold.
// z 0 is the top of the rails, the nose looks to -y. A dock lets +-.56 across and 1.46 up through; a wagon's goods stand on
// its floor at .78.
import {box, cyl, solid, repeat, join} from '../components.mjs';
import {along, ends, plateX, plateY} from '../shapes.mjs';

/** The locomotive's shell from its tail to its nose: [y, width, foot, top, corner]. */
const SHELL = [[1.13, .84, .24, 1.26, .15], [-.06, .84, .24, 1.26, .15], [-.30, .82, .24, 1.215, .15], [-.54, .765, .24, 1.080, .14], [-.78, .66, .25, .860, .12], [-.98, .505, .27, .650, .09], [-1.12, .330, .30, .500, .06], [-1.185, .170, .34, .425, .03]];
/** Where a bogie's middle lies (y), how far its axles are from it, and the wheels' radius. */
const BOGIES = [-.50, .72], WAGON_BOGIES = [-.70, .70], AXLE = .19, R = .13;
const bogies = (at) => at.map((y, i) => join(
  box('bogie' + i, [.50, .54, .080], [0, y, .190], 'graphite'),
  ends((s, k) => join(
    box('frame' + i + k, [.040, .52, .070], [s * .382, y, .145], 'steel'),
    cyl('box' + i + k, .034, .056, [s * .382, y - .19, .130], 'graphite', 8, 'x'),
    cyl('boxB' + i + k, .034, .056, [s * .382, y + .19, .130], 'graphite', 8, 'x'),
  )),
));
/** The rubber passage and coupler at one end. */
const passage = (n, y, s) => join(
  box(n + 'Bellows', [.60, .070, .58], [0, y, .68], 'rubber'),
  box(n + 'Coupler', [.12, .13, .090], [0, y + s * .005, .30], 'steel'),
);

const locomotive = () => join(
  along('shell', SHELL, 'ivory', 4),
  // The skirt over the bogies, and the line that dips along the nose.
  along('skirt', SHELL.map(([y, w, lo]) => [y, w + .010, lo - .075, lo + .085 * Math.min(1, w / .6), .02]), 'petrol', 1),
  along('line', [[1.135, .70, .84], [-.06, .70, .84], [-.30, .70, .82], [-.54, .67, .765], [-.78, .59, .66], [-.98, .485, .505], [-1.12, .405, .330], [-1.18, .385, .180]].map(([y, z, w]) => [y, w + .014, z - .022, z + .022, .008]), 'poppy', 1),
  // The windscreen lies in the slope of the nose; a band of windows runs back from it.
  along('screen', [[-.12, .54, 1.02, 1.266, .10], [-.30, .60, .98, 1.232, .10], [-.46, .56, .92, 1.140, .09], [-.62, .42, .86, 1.022, .07]], 'glass', 3),
  box('band', [.852, 1.06, .150], [0, .555, .965], 'glass'),
  repeat(4, (k) => box('mullion' + k, [.858, .040, .156], [0, .20 + k * .24, .965], 'ivory')),
  ends((s, i) => box('door' + i, [.008, .20, .58], [s * .420, -.10, .80], 'zinc')),
  ends((s, i) => box('doorPane' + i, [.016, .12, .150], [s * .421, -.10, .965], 'glass')),
  // Headlights in the nose, tail lights behind.
  ends((s, i) => solid('light' + i, `box(.085,.150,.030) | rot(43,0,${s * 12}) | move(${s * .165},-.945,.672)`, 'lamp_warm')),
  ends((s, i) => box('tail' + i, [.040, .020, .10], [s * .365, 1.135, .84], 'beacon')),
  // On the roof: the cooling units and an aerial.
  box('unit', [.46, .62, .070], [0, .62, 1.285], 'zinc', .02),
  repeat(3, (k) => box('grille' + k, [.36, .13, .012], [0, .42 + k * .20, 1.325], 'graphite')),
  solid('aerial', 'extrude2d([(-.05,0),(.05,0),(.05,.085),(.02,.085)],-.010,.010) | rot(90,0,0) | rot(0,0,90) | move(0,.14,1.255)', 'graphite'),
  passage('rear', 1.165, 1),
  bogies(BOGIES),
);

const axle = () => join(
  ends((s, i) => join(
    cyl('tyre' + i, R, .060, [s * .330, 0, 0], 'steel', 18, 'x'),
    cyl('disc' + i, R * .72, .068, [s * .330, 0, 0], 'zinc', 14, 'x'),
    // Two dark marks on each disc show that it turns.
    box('mark' + i, [.074, .150, .024], [s * .330, 0, 0], 'graphite'),
  )),
  cyl('axle', .028, .64, [0, 0, 0], 'steel', 8, 'x'),
);
const seats = (at) => at.flatMap((y) => [[0, +(y - AXLE).toFixed(3), R], [0, +(y + AXLE).toFixed(3), R]]);

const wagon = () => join(
  box('floor', [.74, 2.16, .30], [0, 0, .63], 'graphite'),
  box('bed', [.60, 2.20, .16], [0, 0, .40], 'graphite'),
  // Sides and ends with the locomotive's profile, a steel rim round the open hold.
  ends((s, i) => join(
    plateY('side' + i, [[.360, .24], [.420, .24], [.420, .97], [.362, .97]].map(([x, z]) => [s * x, z]), 0, 2.24, 'ivory'),
    plateX('end' + i, [[1.060, .30], [1.115, .30], [1.115, .97], [1.060, .97]].map(([y, z]) => [s * y, z]), 0, .74, 'ivory'),
    box('skirt' + i, [.066, 2.26, .160], [s * .392, 0, .245], 'petrol'),
    box('line' + i, [.014, 2.246, .044], [s * .420, 0, .700], 'poppy'),
    box('rim' + i, [.090, 2.27, .036], [s * .396, 0, .984], 'steel'),
    box('rimEnd' + i, [.72, .090, .036], [0, s * 1.090, .9835], 'steel'),
    // The rolled cover along the rim, and the hatches it is latched by.
    cyl('cover' + i, .026, 2.10, [s * .420, 0, 1.012], 'zinc', 8, 'y'),
    repeat(4, (k) => box('panel' + i + k, [.012, .46, .170], [s * .4205, -.81 + k * .54, .850], 'zinc')),
  )),
  passage('front', -1.155, -1),
  passage('rear', 1.155, 1),
  bogies(WAGON_BOGIES),
);

export const items = {
  LOCOMOTIVE: {mesh: locomotive, budgetClass: 'common', pieces: {axle: {mesh: axle, budgetClass: 'common', seats: seats(BOGIES)}}},
  WAGON: {mesh: wagon, budgetClass: 'common', pieces: {axle: {mesh: axle, budgetClass: 'common', seats: seats(WAGON_BOGIES)}}},
};
