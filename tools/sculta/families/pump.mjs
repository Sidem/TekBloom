// Pump Mk1-Mk3 (PUMP, 1x1x1): an ivory volute on a petrol skid, driven by an upright motor under a poppy fan.
// Pipe arms (pipe.mjs) enter all six faces through the centre, so nothing but flanges may stand within 0.16 of an
// axis outside the casing. The status lamp (game [0, 0.37, 0.18]) and the near Mk studs stay live in pipe_model.rs.
import {mk, box, cyl, pipe, preview, repeat, join} from '../components.mjs';

export const block = 'PUMP';
export const label = 'Pump';
export const tiers = 3;
export const budgetClass = 'common';

const mtag = (key) => ` | mat("${key}",color=(${preview(key).map((v) => +v.toFixed(5)).join(',')}))`;
/** A hoop round the volute at `x`. */
const hoop = (name, x, mat) => `${name} = pipe(.292,.262,.045,segs=16) | rot(0,90,0) | move(${+x.toFixed(4)},0,-.06)${mtag(mat)}`;

export function body(t) {
  const p = mk[t];
  return join(
    box('skid', [.86, .86, .10], [0, 0, -.44], 'petrol', .05),
    box('tierBand', [.78, .78, .03], [0, 0, -.378], p.signal, .04),
    box('deck', [.68, .68, .03], [0, 0, -.366], 'graphite', .03),
    repeat(2, (i) => box('foot' + i, [.09, .44, .17], [i ? .15 : -.15, 0, -.29], 'graphite', .01)),

    // Volute along X with bolted end covers; the cross flanges seat the front and back pipes.
    cyl('volute', .27, .48, [0, 0, -.06], 'ivory', 16, 'x'),
    cyl('covers', .20, .58, [0, 0, -.03], 'steel', 12, 'x'),
    cyl('crossFlange', .165, .60, [0, 0, 0], 'petrol', 12, 'y'),
    repeat(p.ribs, (i) => hoop('hoop' + i, -.19 + i * (.38 / (p.ribs - 1)), 'copper')),

    // Upright motor with cooling ribs, its grille under the fan and the bezel behind the live status lamp.
    cyl('motorFlange', .20, .05, [0, 0, .21], 'steel', 12),
    cyl('motor', .165, .20, [0, 0, .31], 'petrol', 12),
    repeat(4, (i) => `rib${i} = box(.37,.024,.12) | rot(0,0,${i * 45}) | move(0,0,.31)${mtag('steel')}`),
    cyl('grille', .14, .03, [0, 0, .42], 'graphite', 12),
    box('lampBezel', [.17, .08, .12], [0, -.137, .365], 'graphite', .01),

    // Mk2+: a braced guard frame standing clear of the side pipes.
    t >= 1 && [-1, 1].map((x, i) => join(
      [-1, 1].map((y, j) => box('post' + i + j, [.055, .055, .60], [x * .355, y * .33, -.09], 'steel', .008)),
      box('rail' + i, [.075, .74, .05], [x * .355, 0, .225], 'ivory', .01),
    )),
    // Mk3: an induction ring on the motor and two pressure accumulators at the back.
    t >= 2 && join(
      pipe('induction', .205, .16, .035, [0, 0, .275], 'tier_lamp', 16),
      [-1, 1].map((x, i) => join(
        cyl('accumulator' + i, .06, .40, [x * .235, .345, -.16], 'copper', 10),
        cyl('accumulatorCap' + i, .045, .05, [x * .235, .345, .055], 'steel', 10),
      )),
    ),
  );
}

export const parts = {
  // The cooling fan. pipe_model.rs scales its rate with the pump's pressure and stops it when nothing flows.
  fan: {
    mesh: (t) => join(
      repeat(2 + t, (i) => `blade${i} = box(.31,.06,.022) | rot(0,0,${i * 180 / (2 + t)}) | move(0,0,${i * .003})${mtag('poppy')}`),
      cyl('hub', .05, .055, [0, 0, .004], 'copper', 10),
    ),
    motion: (t) => ({kind: 'spin', pivot: [0, 0, .462], rate: 10 + 2 * t}),
  },
};
