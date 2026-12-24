// Rocket parts and satellites: the grid of a light frame, the methane engine of the Starship kind, a steel tank and the four
// satellites, each a foil-wrapped bus with solar wings and the instrument that is its job.
import {box, cyl, pipe, solid, repeat, join} from '../components.mjs';
import {ends, corners, around, ball, cone, rod, plateX, plateZ, tube} from '../shapes.mjs';

/** A satellite's body in gold foil under an ivory deck, on the ring that held it to the rocket. */
const bus = (w, d, h, z = .10) => join(
  pipe('ring', .13, .105, .034, [0, 0, z - .017], 'zinc', 14), box('foil', [w, d, h], [0, 0, z + h / 2], 'gold', .02), box('deck', [w + .014, d + .014, .022], [0, 0, z + h + .011], 'ivory', .02),
  corners((x, y, i) => box('edge' + i, [.018, .018, h - .01], [x * (w / 2 - .004), y * (d / 2 - .004), z + h / 2], 'zinc')),
);
/** Two solar wings from `x0` out to `x1` along x, `d` deep, in `n` panels each. */
const wings = (x0, x1, d, z, n) => ends((s, i) => { const w = (x1 - x0) / n; return join(
  cyl('boom' + i, .014, x0 - .06, [s * (x0 + .06) / 2, 0, z], 'steel', 6, 'x'),
  repeat(n, (k) => join(box('panel' + i + k, [w - .014, d, .016], [s * (x0 + w * (k + .5)), 0, z], 'solar'), box('cell' + i + k, [.008, d - .02, .020], [s * (x0 + w * (k + .5)), 0, z], 'zinc'))),
  ends((t, k) => box('rail' + i + k, [x1 - x0, .012, .022], [s * (x0 + x1) / 2, t * d / 2, z], 'zinc')),
); });
const product = (mesh) => ({mesh, budgetClass: 'product'});

export const items = {
  /** An orthogrid panel: milled ribs in a square frame, braced corners. */
  LIGHT_FRAME: () => join(
    ends((s, i) => join(box('sideX' + i, [.84, .050, .090], [0, s * .395, .045], 'alu'), box('sideY' + i, [.050, .74, .090], [s * .395, 0, .045], 'alu'))),
    repeat(2, (k) => join(box('ribX' + k, [.74, .022, .060], [0, -.125 + k * .25, .045], 'zinc'), box('ribY' + k, [.022, .74, .060], [-.125 + k * .25, 0, .045], 'zinc'))),
    corners((x, y, i) => join(solid('brace' + i, `box(.26,.030,.050) | rot(0,0,${x * y > 0 ? -45 : 45}) | move(${x * .255},${y * .255},.045)`, 'alu'), cyl('bolt' + i, .030, .110, [x * .395, y * .395, .055], 'steel', 8))),
    box('tag', [.10, .054, .040], [.20, -.396, .045], 'poppy'),
  ),
  /** After the methane engine of Super Heavy: bell with its cooling hoops, throat, chamber, the two turbopumps and the gimbal. */
  ROCKET_ENGINE: product(() => join(
    cone('bellLow', .270, .215, .16, [0, 0, .080], 'steel', 20), cone('bellMid', .215, .140, .15, [0, 0, .235], 'steel', 20), cone('bellHigh', .140, .075, .09, [0, 0, .355], 'steel', 16),
    cyl('mouth', .279, .018, [0, 0, .009], 'graphite', 20), repeat(3, (k) => cyl('hoop' + k, [.244, .204, .160][k], .014, [0, 0, [.100, .180, .280][k]], 'zinc', 18)),
    cyl('chamber', .098, .17, [0, 0, .475], 'copper', 14), cyl('dome', .125, .060, [0, 0, .585], 'zinc', 14),
    cyl('pumpA', .066, .25, [.155, .02, .515], 'alu', 12), cyl('pumpB', .058, .22, [-.150, .02, .505], 'alu', 12), cyl('pumpCapA', .074, .036, [.155, .02, .640], 'graphite', 12), cyl('pumpCapB', .066, .036, [-.150, .02, .615], 'graphite', 12),
    tube('feedA', [[.155, .02, .400], [.140, -.01, .335], [.095, 0, .345]], .030, 'zinc', 6), tube('feedB', [[-.150, .02, .400], [-.140, -.01, .340], [-.095, 0, .350]], .026, 'zinc', 6),
    rod('cross', [-.15, .05, .57], [.15, .05, .57], .026, 'steel', 6), box('gimbal', [.13, .13, .050], [0, 0, .640], 'graphite', .02), cyl('pin', .024, .20, [0, 0, .690], 'steel', 8, 'x'), box('yoke', [.090, .070, .070], [0, 0, .705], 'steel'),
  )),
  /** A stainless ring-section tank with its weld lines, a raceway and a flanged feed at the top. */
  FUEL_TANK: product(() => join(
    cyl('body', .275, .56, [0, 0, .405], 'alu', 20), repeat(3, (k) => cyl('weld' + k, .2785, .014, [0, 0, .225 + k * .18], 'zinc', 20)),
    cone('domeTop', .275, .175, .080, [0, 0, .725], 'alu', 20), cone('domeCap', .175, .06, .034, [0, 0, .782], 'alu', 16), cone('domeLow', .175, .275, .080, [0, 0, .085], 'alu', 20),
    pipe('skirt', .235, .205, .085, [0, 0, .0425], 'graphite', 18), box('raceway', [.060, .050, .54], [.10, -.262, .405], 'ivory'), cyl('flange', .058, .034, [0, 0, .815], 'steel', 10),
    cyl('mark', .280, .040, [0, 0, .615], 'poppy', 20),
  )),
  /** Survey: a telescope looks down past its sun shade. */
  SURVEY_SATELLITE: product(() => join(bus(.24, .22, .22), wings(.17, .44, .26, .20, 2),
    cyl('scope', .080, .12, [0, -.04, .385], 'graphite', 14), cyl('shade', .088, .030, [0, -.04, .440], 'ivory', 14), cyl('lens', .062, .010, [0, -.04, .457], 'lens', 12),
    cyl('star', .026, .060, [.080, .070, .370], 'zinc', 8), box('mark', [.10, .012, .040], [0, -.112, .24], 'poppy'))),
  /** Comms: one deep dish and two horns. */
  COMMS_SATELLITE: product(() => join(bus(.22, .20, .18), wings(.17, .44, .22, .17, 2),
    cyl('stem', .026, .040, [0, 0, .320], 'steel', 8), cone('dish', .050, .185, .070, [0, 0, .370], 'ivory', 18), cone('bowl', .040, .172, .010, [0, 0, .4035], 'zinc', 18),
    around(3, (a, k) => solid('leg' + k, `cyl(.006,.17,segs=4) | rot(0,-50,0) | move(.070,0,.450) | rot(0,0,${a})`, 'steel')), cyl('feed', .022, .034, [0, 0, .490], 'poppy', 8),
    ends((s, i) => cone('horn' + i, .016, .036, .050, [s * .075, -.120, .20], 'copper', 8)))),
  /** Power: wide wings and the flat emitter that beams it down. */
  POWER_SATELLITE: product(() => join(bus(.20, .30, .13), wings(.13, .45, .62, .20, 3),
    box('emitter', [.24, .24, .022], [0, 0, .275], 'graphite', .02), repeat(3, (j) => repeat(3, (i) => box('patch' + j + i, [.054, .054, .010], [(i - 1) * .072, (j - 1) * .072, .290], 'copper'))),
    box('mark', [.12, .012, .036], [0, -.152, .17], 'poppy'))),
  /** Science: a magnetometer on a long boom and a boxed spectrometer. */
  SCIENCE_SATELLITE: product(() => join(bus(.22, .22, .20), wings(.17, .40, .22, .19, 2),
    rod('boom', [.04, .10, .30], [.04, .42, .40], .010, 'steel', 6), box('probe', [.050, .070, .050], [.04, .43, .403], 'ivory'),
    box('box', [.13, .11, .090], [-.03, -.03, .365], 'petrol', .01), cyl('port', .034, .020, [-.03, -.090, .370], 'lens', 10, 'y'), cone('horn', .022, .056, .070, [.080, -.05, .350], 'zinc', 10),
    rod('whipA', [-.08, .08, .32], [-.16, .16, .48], .006, 'zinc', 4), rod('whipB', [-.02, .09, .32], [-.05, .19, .49], .006, 'zinc', 4), box('mark', [.090, .012, .040], [0, -.112, .22], 'poppy'))),
};
