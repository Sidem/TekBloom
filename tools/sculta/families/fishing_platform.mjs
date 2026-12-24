// Fishing Platform (FISHING_PLATFORM, 2x2x2, every axis +-1): a pier over the water: a planked deck with a rail, a small wheelhouse
// and a pedestal crane behind it that lowers a square net from its winch.
// factory/process/fishing/view.rs stands the `pile`s under it (one block long, scaled), hangs the net from the `boom`'s tip
// at (0, 2.08, 1.27) and shows the `catch` in it. The front port opens in the skirt below z -.36.
import {box, cyl, solid, repeat, join} from '../components.mjs';
import {ends, corners, plateX, rake, rod, r4} from '../shapes.mjs';
import {lamp} from '../props.mjs';

export const block = 'FISHING_PLATFORM';
export const label = 'Fishing Platform';
export const tiers = 1;
export const budgetClass = 'common';

const FISH = [[-.50, .17], [-.40, .02], [-.50, -.15], [-.27, -.045], [-.05, -.15], [.22, -.13], [.42, -.055], [.50, .01], [.42, .075], [.20, .155], [-.06, .15], [-.27, .055]];

export const body = () => join(
  ends((s, i) => box('joist' + i, [1.80, .12, .10], [0, s * .74, -.95], 'steel')),
  repeat(9, (k) => box('plank' + k, [1.94, .200, .050], [0, -.864 + k * .216, -.875], k % 2 ? 'timber' : 'timber_light')),
  ends((s, i) => box('edge' + i, [.050, 1.95, .070], [s * .965, 0, -.870], 'steel')),
  // The skirt the port opens in.
  box('port', [1.50, .30, .46], [0, -.79, -.60], 'petrol'),
  box('portLip', [1.56, .36, .040], [0, -.79, -.350], 'ivory', .03),
  // The rail on both sides.
  ends((s, i) => join(
    repeat(3, (k) => box('railPost' + i + k, [.036, .036, .44], [s * .93, -.50 + k * .70, -.63], 'zinc')),
    repeat(2, (k) => cyl('rail' + i + k, .015, 1.44, [s * .93, .20, -.60 + k * .19], 'zinc', 6, 'y')),
  )),
  // The wheelhouse: panels, windows all round under an overhanging roof.
  box('house', [1.10, .84, .42], [0, .02, -.64], 'ivory'),
  box('stripe', [1.115, .855, .050], [0, .02, -.50], 'poppy'),
  box('glass', [1.04, .78, .34], [0, .02, -.26], 'glass'),
  corners((x, y, i) => box('post' + i, [.070, .070, .36], [x * .515, .02 + y * .385, -.26], 'ivory')),
  ends((s, i) => box('mullion' + i, [.036, .800, .34], [s * .17, .02, -.26], 'ivory')),
  box('roof', [1.30, 1.04, .060], [0, .02, -.055], 'petrol', .04),
  box('roofLip', [1.22, .96, .040], [0, .02, -.010], 'zinc', .04),
  rod('aerial', [-.44, .30, .00], [-.44, .30, .48], .010, 'steel', 5),
  box('radar', [.30, .040, .050], [.38, -.10, .115], 'ivory', .01),
  cyl('radarFoot', .050, .10, [.38, -.10, .05], 'steel', 10),
  // The crane's pedestal and winch.
  cyl('pedestalFoot', .18, .060, [0, .76, -.82], 'steel', 14),
  rake('mast', [0, .76, -.85], [0, .70, .98], .20, 'petrol', .13),
  solid('drum', 'cyl(.105,.40,segs=14) | rot(0,90,0) | move(0,.86,-.40)', 'rope'),
  ends((s, i) => cyl('cheek' + i, .130, .034, [s * .215, .86, -.40], 'steel', 14, 'x')),
  box('winchFoot', [.48, .13, .18], [0, .86, -.60], 'graphite'),
);

export const parts = {lamp: lamp([.68, -.79, -.318], 'z', .040)};

export const attachments = {
  /** The boom with its block and stays, on the machine's own frame. */
  boom: {budgetClass: 'common', mesh: () => join(
    ends((s, i) => join(
      rod('chord' + i, [s * .070, .66, .95], [s * .028, 2.10, 1.27], .024, 'ivory', 6),
      rod('stay' + i, [s * .050, .72, 1.34], [s * .024, 2.06, 1.30], .010, 'steel', 5),
    )),
    rod('under', [0, .66, .80], [0, 2.06, 1.22], .022, 'ivory', 6),
    repeat(5, (k) => { const y = .82 + k * .28, z = .95 + (y - .66) * .222, low = .80 + (y - .66) * .30, w = .070 - k * .009; return join(
      rod('rung' + k, [-w, y, z], [w, y, z], .010, 'ivory', 4), rod('web' + k, [0, y + .13, low + .04], [k % 2 ? w : -w, y, z], .010, 'ivory', 4)); }),
    box('king', [.090, .060, .44], [0, .70, 1.14], 'petrol'),
    box('tip', [.10, .10, .080], [0, 2.08, 1.26], 'poppy'),
    solid('sheave', 'pipe(.080,.025,.040,segs=12) | rot(0,90,0) | move(0,2.08,1.19)', 'steel'),
    ends((s, i) => box('sheaveCheek' + i, [.016, .10, .16], [s * .032, 2.08, 1.21], 'graphite')),
  )},
  /** One piling a block long, its top at 0, downwards. */
  pile: {budgetClass: 'common', mesh: () => cyl('log', .100, 1, [0, 0, -.5], 'timber_dark', 12)},
  /** What a haul brings up, about the net's lowest point. */
  catch: {budgetClass: 'common', mesh: () => join(repeat(4, (k) =>
    solid('fish' + k, `extrude2d([${FISH.map(([x, y]) => `(${r4(x * .36)},${r4(y * .36)})`)}],-.03,.03) | rot(${k * 20 - 25},${k * 14 - 20},${k * 97}) | move(${r4(.09 * Math.cos(k * 1.7))},${r4(.09 * Math.sin(k * 1.7))},${r4(.05 + k * .035)})`, k % 2 ? 'zinc' : 'steel')))},
};
