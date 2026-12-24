// Loose stuff that lies in heaps: crushed and washed ore (broken rock and clean grit), charcoal, sulfur, quicklime, wood ash and
// the pigments, one mound of powder in every dye.
import {solid, repeat, join} from '../components.mjs';
import {cone, r4} from '../shapes.mjs';

/** Repeatable scatter: 0..1 for the `k`th number of heap `s`. */
const dice = (s, k) => { const v = Math.sin(s * 91.7 + k * 47.31) * 43758.5; return v - Math.floor(v); };
/** A broken lump about `r` across at `at`: a box with its corners knocked off by a second one. */
const lump = (n, r, at, seed, mat) => { const d = (k) => dice(seed, k), a = [d(1) * 90, d(2) * 90, d(3) * 180].map((v) => Math.round(v)); return solid(n,
  `sphere(${r4(r)},segs=6,rings=4) | scale(1,${r4(.72 + d(4) * .25)},${r4(.68 + d(5) * .25)}) | rot(${a}) | move(${at.map(r4)})`, mat); };
/** `n` lumps in three rings, `r` the biggest. */
const pile = (seed, mat, r = .125, other = mat) => join(
  cone('bed', .25, .10, .12, [0, 0, .060], mat, 9),
  repeat(6, (k) => { const a = (k / 6) * 6.283 + dice(seed, k) * .5; return lump('low' + k, r * (.80 + dice(seed, k + 20) * .25), [.185 * Math.cos(a), .185 * Math.sin(a), r * .66], seed + k, k % 3 ? mat : other); }),
  repeat(3, (k) => { const a = (k / 3) * 6.283 + .5 + dice(seed, k + 9) * .4; return lump('mid' + k, r * .88, [.090 * Math.cos(a), .090 * Math.sin(a), r * 1.52], seed + k + 7, k % 2 ? other : mat); }),
  lump('top', r * .70, [.01, 0, r * 2.35], seed + 11, mat),
);
/** Clean fine grit: a smooth cone with a few grains on it. */
const grit = (seed, mat) => join(
  cone('foot', .29, .20, .11, [0, 0, .055], mat, 12), cone('crown', .20, .05, .14, [0, 0, .18], mat, 10),
  repeat(5, (k) => { const a = k * 1.257 + dice(seed, k) * .8, t = .18 + dice(seed, k + 5) * .07; return lump('grain' + k, .040, [t * Math.cos(a), t * Math.sin(a), .29 - t], seed + k, mat); }),
);
/** Powder: a low soft mound with a scoop's dent beside its peak. */
const powder = (mat) => join(cone('foot', .29, .265, .040, [0, 0, .020], mat, 14), cone('slope', .265, .13, .13, [0, 0, .105], mat, 14), cone('peak', .13, .035, .080, [0, 0, .210], mat, 12),
  cone('spill', .10, .045, .050, [.20, -.15, .025], mat, 9), cone('spillB', .070, .030, .036, [-.22, -.13, .018], mat, 8));

export const items = {
  CRUSHED_IRON: () => pile(3, 'ore_iron', .125, 'iron'),
  CRUSHED_COPPER: () => pile(5, 'ore_copper', .125, 'copper'),
  CRUSHED_BAUXITE: () => pile(8, 'ore_bauxite'),
  WASHED_IRON: () => grit(3, 'ore_iron_clean'),
  WASHED_COPPER: () => grit(5, 'ore_copper_clean'),
  WASHED_BAUXITE: () => grit(8, 'ore_bauxite_clean'),
  CHARCOAL: () => join(
    repeat(4, (k) => solid('stick' + k, `cyl(${[.070, .062, .074, .058][k]},${[.40, .36, .34, .30][k]},segs=7) | rot(0,90,${[12, -28, 70, 35][k]}) | move(${[[-.02, .10, .070], [.03, -.10, .062], [-.08, 0, .165], [.09, .02, .180]][k]})`, 'coal')),
    repeat(4, (k) => lump('bit' + k, .060, [[.21, -.18, .040], [-.22, -.15, .040], [.22, .16, .040], [-.03, -.22, .036]][k], 31 + k, k % 2 ? 'graphite' : 'coal')),
    solid('cut', `cyl(.066,.006,segs=7) | rot(0,90,12) | move(.176,.142,.070)`, 'ash'),
  ),
  SULFUR: () => pile(13, 'sulfur', .118),
  QUICKLIME: () => pile(17, 'chalk', .120),
  WOOD_ASH: () => join(powder('ash'), repeat(3, (k) => lump('ember' + k, .036, [[.08, -.10, .165], [-.10, -.06, .180], [.17, .05, .110]][k], 41 + k, 'coal'))),
  PIGMENT_RED: {mesh: () => powder('dye'), dye: 'red'},
};
export const aliases = Object.fromEntries(['green', 'black', 'white', 'yellow', 'blue', 'orange', 'purple', 'cyan', 'lime', 'pink', 'sky', 'grey', 'brown', 'maroon', 'navy']
  .map((hue) => ['PIGMENT_' + hue.toUpperCase(), ['PIGMENT_RED', hue]]));
