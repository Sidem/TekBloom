// Steam Reformer (STEAM_REFORMER, 2x2x3, x and y +-1, z +-1.5): two rows of catalyst tubes standing in a fired box and gathered by a
// header drum above; their feet run red hot while it works. The stack stands behind.
// Ports open in the base below z -.86. The display stands on the drum.
import {box, cyl, repeat, join} from '../components.mjs';
import {ends, still, tube} from '../shapes.mjs';
import {lamp} from '../props.mjs';
import {drum, skid} from '../plant.mjs';

export const block = 'STEAM_REFORMER';
export const label = 'Steam Reformer';
export const tiers = 1;
export const budgetClass = 'common';

const DECK = -.77, TOP = -.22;
const PIPES = 6, X = (k) => +(-.60 + k * .24).toFixed(3);

export const body = () => join(
  skid(2, 2, -1.5),
  // The fired box between its buckstays, a row of peep slots in front.
  box('box', [1.56, .92, .52], [0, .02, DECK + .26], 'ivory'),
  repeat(5, (k) => box('buck' + k, [.050, .98, .53], [-.72 + k * .36, .02, DECK + .265], 'steel')),
  box('boxTop', [1.66, 1.02, .050], [0, .02, TOP - .010], 'petrol', .02),
  repeat(4, (k) => box('slot' + k, [.25, .030, .21], [-.54 + k * .36, -.450, DECK + .25], 'graphite')),
  // The tubes.
  repeat(PIPES, (k) => join(
    tube('front' + k, [[X(k), -.17, TOP], [X(k), -.17, .58], [X(k), -.02, .80]], .056, 'zinc', 8),
    tube('back' + k, [[X(k), .33, TOP], [X(k), .33, .58], [X(k), .18, .80]], .056, 'zinc', 8),
  )),
  ends((s, i) => box('guide' + i, [1.44, .050, .050], [0, i ? .400 : -.240, .30], 'petrol')),
  // The header on its two posts.
  drum('header', [0, .08, .92], .22, 1.40, 'ivory', {hoop: 'steel', seg: 16}),
  cyl('headerMark', .226, .080, [-.62, .08, .92], 'poppy', 16, 'x'),
  ends((s, i) => box('post' + i, [.070, .11, .98], [s * .78, .08, TOP + .49], 'petrol')),
  cyl('stand', .19, .040, [0, .08, 1.150], 'steel', 16),
  tube('down', [[-.40, .08, 1.10], [-.40, .08, 1.24], [-.40, .76, 1.24], [-.40, .76, DECK]], .044, 'zinc', 8),
  // The stack.
  cyl('stackFoot', .15, .12, [.66, .76, DECK + .06], 'graphite', 14),
  cyl('stack', .100, 1.80, [.66, .76, DECK + .96], 'zinc', 14),
  cyl('stackMark', .106, .090, [.66, .76, .90], 'poppy', 14),
  cyl('stackLip', .120, .036, [.66, .76, 1.07], 'steel', 14),
  box('flue', [.20, .30, .18], [.66, .58, DECK + .30], 'steel'),
);

export const parts = {
  fire: {
    mesh: () => repeat(4, (k) => repeat(2, (n) => box('tongue' + k + n, [.090, .034, .10 + ((k + n) % 3) * .025], [-.595 + k * .36 + n * .11, 0, ((k + n) % 3) * .012], 'molten'))),
    motion: still([0, -.460, DECK + .225]),
  },
  /** The front tubes' feet run hot. */
  feet: {mesh: () => repeat(PIPES, (k) => cyl('foot' + k, .062, .14, [X(k), 0, 0], 'molten', 8)), motion: still([0, -.17, -.115])},
  lamp: lamp([.78, -.80, DECK + .012], 'z', .050),
};
export const anchors = () => [
  {kind: 'smoke', at: [.66, .76, 1.10], size: .7},
  {kind: 'display', at: [0, .08, 1.172], size: 1},
];
