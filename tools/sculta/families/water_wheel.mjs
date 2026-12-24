// Water Wheel (WATER_WHEEL, upright 3x1x3, axle along the depth): braced A-frame trestles carrying round bearings, and
// the `wheel` on its axle. The wheel turns about the machine's depth axis by the simulated wheel angle, so it is an
// attachment that hydro/view.rs places, with the bucket water and splashes that stay live. The status lamp sits on the
// front bearing cap (game [0, 0.23, 0.42]). Paddles stand straight out, as water may drive the wheel either way.
import {box, cyl, preview, repeat, join} from '../components.mjs';

export const block = 'WATER_WHEEL';
export const label = 'Water Wheel';
export const tiers = 1;
export const budgetClass = 'common';

const mtag = (key) => ` | mat("${key}",color=(${preview(key).map((v) => +v.toFixed(5)).join(',')}))`;
/** A ring about the axle at depth `y`. */
const ring = (name, r, inner, wide, y, mat, seg) => `${name} = pipe(${r},${inner},${wide},segs=${seg}) | rot(90,0,0) | move(0,${y},0)${mtag(mat)}`;
/** A box `radial` long from the axle, centred at radius `r` and turned `deg` about it. */
const radial = (name, [long, wide, thick], r, y, deg, mat) => {
  const a = deg * Math.PI / 180;
  return `${name} = box(${long},${wide},${thick}) | rot(0,${-deg},0) | move(${(r * Math.cos(a)).toFixed(5)},${y},${(r * Math.sin(a)).toFixed(5)})${mtag(mat)}`;
};

export function body() {
  return join([-1, 1].map((s, i) => join(
    box('footing' + i, [1.68, .15, .13], [0, s * .42, -1.435], 'steel', .02),
    // Legs lean in from the footing to the bearing.
    [-1, 1].map((x, j) => `leg${i}${j} = box(.12,.10,1.36) | rot(0,${-x * 20.27},0) | move(${x * .40},${s * .42},-.71)${mtag('ivory')}`),
    [-1, 1].map((x, j) => box('shoe' + i + j, [.24, .125, .09], [x * .645, s * .42, -1.34], 'graphite', .02)),
    box('tie' + i, [.92, .075, .09], [0, s * .42, -.81], 'petrol'),
    box('saddle' + i, [.42, .115, .13], [0, s * .42, -.13], 'petrol', .02),
    cyl('bearing' + i, .165, .13, [0, s * .42, 0], 'graphite', 14, 'y'),
    box('cap' + i, [.20, .09, .07], [0, s * .42, .158], 'copper', .015),
  )));
}

function wheel() {
  return join(
    cyl('axle', .085, .985, [0, 0, 0], 'steel', 12, 'y'),
    cyl('hub', .26, .58, [0, 0, 0], 'petrol', 16, 'y'),
    ring('bandF', .285, .24, .07, -.22, 'copper', 16),
    ring('bandB', .285, .24, .07, .22, 'copper', 16),
    [-.17, .17].map((y, i) => repeat(8, (k) => radial('spoke' + i + k, [.80, .06, .085], .60, y, k * 45, 'copper'))),
    // Two ivory shrouds closed by the sole drum; twelve hardwood paddles with poppy lips.
    ring('shroudF', 1.25, .96, .055, -.27, 'ivory', 24),
    ring('shroudB', 1.25, .96, .055, .27, 'ivory', 24),
    ring('sole', 1.02, .975, .51, 0, 'petrol', 24),
    repeat(12, (k) => join(
      radial('paddle' + k, [.39, .47, .05], 1.205, 0, k * 30, 'firebrick'),
      radial('lip' + k, [.06, .52, .07], 1.39, 0, k * 30, 'poppy'),
    )),
  );
}

export const attachments = {wheel: {mesh: wheel, budgetClass: 'common'}};
