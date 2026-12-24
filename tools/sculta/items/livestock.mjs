// Livestock on the way to a pasture: each animal looks out of a slatted transport crate, its breed told by its head.
import {box, cyl, solid, repeat, join} from '../components.mjs';
import {ends, corners, along, ball, rod} from '../shapes.mjs';

/** The crate, `h` high at its posts: floor, steel-shod corners, two slats a side. */
const crate = (h, animal) => join(
  box('floor', [.80, .74, .040], [0, 0, .020], 'timber'), corners((x, y, i) => join(box('post' + i, [.050, .050, h], [x * .375, y * .345, h / 2], 'timber_dark'), box('shoe' + i, [.060, .060, .070], [x * .375, y * .345, .035], 'steel'))),
  ends((s, i) => repeat(2, (k) => join(box('side' + i + k, [.022, .66, .075], [s * .385, 0, .125 + k * (h - .19)], 'timber_light'), box('cross' + i + k, [.72, .022, .075], [0, s * .355, .125 + k * (h - .19)], 'timber_light')))),
  animal,
);
const eyes = (x, y, z) => ends((s, i) => box('eye' + i, [.012, .026, .026], [s * x, y, z], 'coal'));
const ears = (x, y, z, size, mat, droop = 20) => ends((s, i) => solid('ear' + i, `box(${size}) | rot(0,${s * droop},0) | move(${s * x},${y},${z})`, mat));

const cow = join(
  along('body', [[.310, .240, .120, .480, .07], [.040, .360, .060, .510, .10], [-.170, .270, .140, .520, .08]], 'crust', 2),
  along('head', [[-.080, .180, .380, .610, .05], [-.200, .190, .400, .640, .05], [-.330, .130, .370, .540, .04]], 'crust', 2), along('muzzle', [[-.320, .136, .362, .500, .04], [-.400, .120, .368, .470, .04]], 'pork', 2),
  ears(.140, -.150, .590, '.110,.026,.055', 'crust'), ends((s, i) => rod('horn' + i, [s * .060, -.150, .620], [s * .110, -.170, .725], .020, 'chalk', 5, .006)), eyes(.092, -.235, .560),
);
const sheep = join(
  along('body', [[.290, .260, .120, .440, .08], [.030, .440, .070, .500, .12], [-.150, .330, .130, .490, .10]], 'wool', 2), ball('brow', .080, [0, -.170, .545], 'wool', 8, 5),
  along('head', [[-.130, .150, .400, .580, .04], [-.240, .140, .390, .570, .04], [-.360, .085, .370, .460, .025]], 'coal', 2), ears(.120, -.185, .520, '.100,.026,.045', 'coal', 30),
);
const pig = join(
  along('body', [[.310, .250, .100, .400, .08], [.050, .380, .050, .460, .12], [-.150, .310, .080, .450, .10]], 'pork', 2), along('head', [[-.110, .250, .200, .460, .07], [-.230, .220, .200, .440, .06], [-.310, .130, .210, .350, .04]], 'pork', 2),
  cyl('snout', .060, .050, [0, -.330, .285], 'fat', 10, 'y'), ends((s, i) => box('nostril' + i, [.018, .010, .026], [s * .024, -.354, .288], 'coal')), ears(.090, -.215, .470, '.080,.022,.100', 'pork', 24), eyes(.104, -.250, .380),
);
const hen = join(
  along('body', [[.260, .060, .330, .420, .02], [.120, .200, .140, .360, .06], [-.050, .260, .060, .320, .08], [-.180, .150, .140, .330, .05]], 'milk', 2), ends((s, i) => solid('wing' + i, `box(.030,.220,.130) | rot(6,0,0) | move(${s * .126},.030,.215)`, 'chalk')),
  along('neck', [[-.090, .120, .260, .430, .04], [-.170, .100, .300, .480, .035], [-.240, .070, .360, .470, .025]], 'milk', 2), box('comb', [.018, .110, .060], [0, -.165, .495], 'cherry'), box('beak', [.030, .060, .026], [0, -.262, .410], 'cheese'), box('wattle', [.026, .020, .046], [0, -.238, .355], 'cherry'), eyes(.046, -.205, .435),
);

export const items = {CATTLE_CRATE: () => crate(.46, cow), SHEEP_CRATE: () => crate(.42, sheep), PIG_CRATE: () => crate(.38, pig), CHICKEN_CRATE: () => crate(.32, hen)};
export const aliases = {CATTLE_PAIR: ['CATTLE_CRATE', 0], SHEEP_PAIR: ['SHEEP_CRATE', 0], PIG_PAIR: ['PIG_CRATE', 0], CHICKEN_PAIR: ['CHICKEN_CRATE', 0]};
