// Rectenna (RECTENNA, 5x5x1, x and y +-2.5, z +-.5): a field that lives off beams from the sky: five rows of tilted antenna panels, each a
// grid of copper dipoles, whose diodes light while a satellite is overhead; the power runs to an inverter at the side.
import {box, cyl, solid, repeat, join} from '../components.mjs';
import {ends, still, r4} from '../shapes.mjs';
import {lamp} from '../props.mjs';

export const block = 'RECTENNA';
export const label = 'Rectenna';
export const tiers = 1;
export const budgetClass = 'rare';

const DECK = -.375, ROWS = repeat(5, (j) => r4(-1.86 + j * .94)), COLS = 11, TILT = 30, MID = -.030;
/** Puts a piece authored on a flat panel at 0 into row `y`. */
const on = (y) => `rot(${TILT},0,0) | move(-.12,${y},${MID})`;

export const body = () => join(
  box('foot', [4.92, 4.92, .10], [0, 0, -.45], 'graphite', .04),
  box('slab', [4.86, 4.86, .036], [0, 0, -.390], 'cement', .04),
  ROWS.map((y, j) => join(
    solid('panel' + j, `box(4.30,.74,.026) | ${on(y)}`, 'petrol'),
    ends((s, i) => solid('edge' + j + i, `box(4.36,.036,.046) | move(0,${s * .372},0) | ${on(y)}`, 'zinc')),
    repeat(4, (k) => join(
      box('postLow' + j + k, [.050, .050, r4(MID - DECK - .11)], [-1.92 + k * 1.20, y - .22, r4((MID + DECK - .11) / 2)], 'steel'),
      box('postHigh' + j + k, [.050, .050, r4(MID - DECK + .11)], [-1.92 + k * 1.20, y + .22, r4((MID + DECK + .11) / 2)], 'steel'),
    )),
    cyl('bus' + j, .022, 4.40, [.02, y + .34, DECK + .024], 'graphite', 6, 'x'),
  )),
  // The inverter in the front right corner, and the trunk line.
  cyl('trunk', .036, 4.10, [2.24, .06, DECK + .036], 'graphite', 8, 'y'),
  box('inverter', [.32, .52, .46], [2.24, -1.70, DECK + .23], 'ivory', .02),
  box('inverterTop', [.36, .56, .036], [2.24, -1.70, DECK + .475], 'petrol', .02),
  box('inverterMark', [.328, .528, .050], [2.24, -1.70, DECK + .38], 'poppy', .02),
  repeat(3, (k) => box('louvre' + k, [.328, .34, .020], [2.24, -1.70, DECK + .12 + k * .055], 'graphite')),
);

const cells = (n, size, z, mat) => ROWS.map((y, j) => repeat(COLS, (k) => ends((s, i) => solid(n + j + '_' + k + i, `box(${size}) | move(${r4(-1.95 + k * .39)},${s * .175},${z}) | ${on(y)}`, mat))));
export const parts = {
  /** The dipoles, a mesh of their own: a bar along each cell and its feed. */
  dipoles: {mesh: () => cells('bar', '.29,.034,.020', .020, 'copper'), motion: still([0, 0, 0])},
  glow: {mesh: () => cells('light', '.060,.062,.022', .030, 'charge_flow'), motion: still([0, 0, 0], true)},
  diodes: {mesh: () => cells('diode', '.056,.058,.020', .026, 'graphite'), motion: still([0, 0, 0])},
  lamp: lamp([2.24, -2.18, DECK + .012], 'z', .040),
};
