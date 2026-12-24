// Metal stock: ingots, plates, rod, girder, screws, wire, gear, scrap, the silicon boule and the wafer. Real mill and foundry
// goods; what they are shows in the shape as well as in the metal.
import {box, cyl, pipe, solid, repeat, join} from '../components.mjs';
import {ends, corners, around, cone, rod, plateX, plateY, plateZ, shell, tube, moved} from '../shapes.mjs';

/** A cast bar `w` long across x: a tapered body with cut corners and the shallow pool its top set into. */
const cast = (mat, w = .86, d = .42, h = .24) => join(
  shell('bar', [[0, w, d, .04], [h, w - .12, d - .13, .04]], mat),
  shell('pool', [[h, w - .20, d - .20, .03], [h + .012, w - .22, d - .22, .03]], mat),
);
/** A square billet from (x, y, z) with sheared ends. */
const billet = (n, y, z, mat) => box(n, [.90, .19, .19], [0, y, z], mat, 0);
const strap = (n, x, w, h) => join(box(n + 'Top', [.036, w, .012], [x, 0, h + .004], 'steel'), ends((s, i) => box(n + 'Side' + i, [.036, .012, h + .010], [x, s * (w / 2 - .002), h / 2 + .005], 'steel')));

/** A gear blank of `teeth` in outline (x, y). */
const toothed = (teeth, r, R) => repeat(teeth * 4, (k) => { const a = ((k + .5) / (teeth * 4)) * 2 * Math.PI, q = k % 4 < 2 ? R : r; return [q * Math.cos(a), q * Math.sin(a)]; });
const screw = (n, turn, tilt, at) => moved(`rot(0,${tilt},${turn}) | move(${at})`,
  solid(n + 'Head', 'cyl(.062,.040,segs=6) | move(0,0,.13)', 'steel'),
  solid(n + 'Shank', 'cyl(.028,.23,segs=8) | move(0,0,.005)', 'zinc'),
  repeat(3, (k) => solid(n + 'Thread' + k, `cyl(.037,.018,segs=8) | move(0,0,${-.090 + k * .048})`, 'steel')));

export const items = {
  IRON_INGOT: () => join(cast('iron'), box('mark', [.26, .10, .012], [0, 0, .256], 'graphite')),
  COPPER_INGOT: () => join(cast('copper', .86, .42, .22), repeat(3, (k) => box('mark' + k, [.050, .16, .012], [-.12 + k * .12, 0, .236], 'copper'))),
  STEEL_INGOT: () => join(
    ends((s, i) => billet('low' + i, s * .10, .095, 'blued')), billet('top', 0, .285, 'blued'),
    ends((s, i) => join(strap('strap' + i, s * .28, .40, .194), box('tie' + i, [.036, .20, .012], [s * .28, 0, .384], 'steel'), ends((t, k) => box('tieSide' + i + k, [.036, .012, .19], [s * .28, t * .099, .291], 'steel')))),
  ),
  /** A remelt T-bar: a wide deck over a keel, as smelters pour them for forklifts. */
  ALUMINIUM_INGOT: () => join(
    plateX('tee', [[-.12, 0], [.12, 0], [.15, .10], [.26, .13], [.24, .26], [-.24, .26], [-.26, .13], [-.15, .10]], 0, .88, 'alu'),
    ends((s, i) => box('band' + i, [.036, .505, .012], [s * .27, 0, .263], 'steel')),
    box('stamp', [.20, .14, .008], [0, 0, .262], 'zinc'),
  ),
  /** Two rolled plates, the upper one shifted: it shows that it is sheet. */
  IRON_PLATE: () => join(box('low', [.80, .80, .050], [-.015, .015, .025], 'iron', .03), box('high', [.80, .80, .050], [.015, -.015, .078], 'iron', .03),
    corners((x, y, i) => cyl('hole' + i, .036, .008, [.015 + x * .32, -.015 + y * .32, .104], 'graphite', 8))),
  STEEL_PLATE: () => join(box('plate', [.82, .82, .080], [0, 0, .040], 'blued', .10),
    // Raised tread, as on a deck plate.
    repeat(4, (j) => repeat(4, (i) => solid('tread' + j + i, `box(.13,.030,.014) | rot(0,0,${(i + j) % 2 ? 45 : -45}) | move(${-.285 + i * .19},${-.285 + j * .19},.085)`, 'steel')))),
  ALUMINIUM_PLATE: () => join(
    solid('coil', 'pipe(.155,.060,.80,segs=16) | rot(0,90,0) | move(0,.22,.155)', 'alu'),
    ends((s, i) => solid('coilWind' + i, `pipe(.112,.100,.812,segs=14) | rot(0,90,0) | move(0,.22,.155)`.replace('.812', i ? '.812' : '.808'), 'zinc')).slice(0, 1),
    box('sheet', [.80, .62, .022], [0, -.085, .011], 'alu'),
    repeat(2, (k) => box('flute' + k, [.74, .028, .012], [0, -.30 + k * .16, .026], 'zinc')),
  ),
  /** Three bars in a bundle with two ties. */
  IRON_ROD: () => join(
    repeat(3, (k) => cyl('bar' + k, .046, .94 - k * .02, [k === 1 ? .015 : 0, [-.048, .048, 0][k], [.046, .046, .128][k]], 'iron', 10, 'x')),
    ends((s, i) => solid('tie' + i, `pipe(.105,.090,.026,segs=10) | rot(0,90,0) | move(${s * .27},0,.080)`, 'steel')),
  ),
  STEEL_BEAM: () => join(
    plateX('beam', [[-.14, 0], [.14, 0], [.14, .040], [.022, .058], [.022, .222], [.14, .240], [.14, .28], [-.14, .28], [-.14, .240], [-.022, .222], [-.022, .058], [-.14, .040]], 0, .96, 'blued'),
    ends((s, i) => repeat(2, (k) => cyl('hole' + i + k, .022, .052, [s * .40, 0, .100 + k * .080], 'graphite', 8, 'y'))),
    box('paint', [.10, .288, .010], [.18, 0, .278], 'poppy'),
  ),
  SCREW: () => join(screw('a', 20, 90, '-.05,-.06,.062'), screw('b', 130, 90, '.05,.03,.062'), screw('c', 75, 78, '-.02,.02,.155')),
  /** Copper wire wound on a plywood drum. */
  COPPER_WIRE: () => join(
    cyl('core', .10, .30, [0, 0, .25], 'timber', 6, 'x'),
    ends((s, i) => join(cyl('flange' + i, .25, .032, [s * .165, 0, .25], 'timber_light', 16, 'x'), cyl('hub' + i, .055, .046, [s * .165, 0, .25], 'steel', 6, 'x'))),
    repeat(5, (k) => cyl('turn' + k, .200 - (k % 2) * .008, .0585, [-.118 + k * .059, 0, .25], 'copper', 13, 'x')),
    tube('tail', [[.10, -.19, .28], [.10, -.215, .12], [.06, -.235, .03]], .014, 'copper', 6),
  ),
  GEAR: () => join(
    plateZ('rim', toothed(14, .315, .385), .075, .15, 'steel'),
    pipe('dish', .25, .125, .164, [0, 0, .075], 'zinc', 18),
    cyl('hub', .13, .20, [0, 0, .10], 'steel', 14),
    cyl('bore', .062, .206, [0, 0, .10], 'graphite', 12),
    box('key', [.030, .05, .206], [0, .070, .10], 'graphite'),
  ),
  STICK: () => join(
    rod('low', [-.47, .02, .055], [.03, -.015, .050], .044, 'timber', 7, .038), rod('high', [.01, -.015, .050], [.46, .03, .062], .038, 'timber', 7, .026),
    rod('twig', [.14, 0, .055], [.27, -.13, .085], .018, 'timber_dark', 5, .012), cyl('knot', .049, .030, [-.18, 0, .053], 'timber_dark', 7, 'x'),
  ),
  /** Torn sheet, a length of angle, a bent pipe and an old gear. */
  SCRAP_METAL: () => join(
    solid('sheetA', 'box(.42,.32,.026) | rot(8,-6,24) | move(-.05,.05,.060)', 'rust'),
    solid('sheetB', 'box(.30,.24,.022) | rot(-16,12,-35) | move(.08,-.07,.125)', 'zinc'),
    moved('rot(0,-9,-22) | move(-.03,-.05,.185)', plateX('angle', [[-.06, 0], [.06, 0], [.06, .016], [-.044, .016], [-.044, .12], [-.06, .12]], 0, .46, 'rust')),
    rod('pipe', [-.22, -.18, .045], [.16, .20, .16], .034, 'iron', 8), rod('pipeB', [.15, .19, .155], [.24, .17, .06], .034, 'iron', 8),
    moved('rot(62,0,30) | move(.12,-.17,.12)', plateZ('cog', toothed(8, .085, .115), 0, .04, 'steel')),
  ),
  /** A pulled crystal: the seed neck, its shoulder, the ground body and the tail, on a cradle. */
  SILICON: () => join(
    cyl('body', .155, .56, [.02, 0, .195], 'silicon', 18, 'x'),
    solid('shoulder', 'cone(.155,.030,.14,segs=18) | rot(0,-90,0) | move(-.33,0,.195)', 'silicon'), cyl('neck', .024, .10, [-.44, 0, .195], 'silicon', 8, 'x'),
    solid('tail', 'cone(.155,.040,.11,segs=18) | rot(0,90,0) | move(.355,0,.195)', 'silicon'),
    ends((s, i) => plateX('cradle' + i, [[-.17, 0], [.17, 0], [.15, .13], [0, .055], [-.15, .13]], .02 + s * .19, .050, 'plastic')),
  ),
  /** A finished wafer in its carrier tray: the disc and its grid of dies, a flat on its edge. */
  WAFER: () => join(
    solid('disc', 'cyl(.335,.020,segs=28) | cut(box(.70,.10,.10) | move(0,-.365,0)) | move(0,.015,.016)', 'silicon'),
    repeat(5, (j) => repeat(j % 4 ? 5 : 3, (i) => { const n = j % 4 ? 5 : 3; return box('die' + j + i, [.094, .094, .006], [(i - (n - 1) / 2) * .112, (j - 2) * .112, .028], (i + j) % 3 ? 'solar' : 'tile'); })),
  ),
};
