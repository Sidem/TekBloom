// The lift trucks (lifters/model.rs): the pallet jack, a steel tiller over its pump; the electric forklift with its counterweight,
// overhead guard and mast. They look to -y, z 0 is the floor. The `forks` rise with the load, which stands on them at
// z .12; `cab` is what its driver sees of the forklift.
import {box, cyl, solid, repeat, join} from '../components.mjs';
import {ends, ball, cone, rake, rod, plateX, shell, tube} from '../shapes.mjs';

const wheel = (n, x, y, r, w, seg = 16) => join(
  cyl(n + 'Tyre', r, w, [x, y, r], 'rubber', seg, 'x'),
  cyl(n + 'Rim', r * .62, w + .012, [x, y, r], 'ivory', seg - 2, 'x'),
  cyl(n + 'Hub', r * .24, w + .030, [x, y, r], 'steel', 8, 'x'),
);
/** Two forks from y `back` to `tip` with tapered ends, on a cross plate. */
const forks = (back, tip, mat, w) => ends((s, i) => plateX('fork' + i, [[tip, .050], [tip, .066], [tip + .16, .118], [back, .118], [back, .058], [tip + .16, .058]], s * .24, w, mat));

const jack = () => join(
  ends((s, i) => join(
    wheel('steer' + i, s * .15, .24, .09, .070),
    wheel('load' + i, s * .24, -.60, .045, .080, 10),
    rod('link' + i, [s * .24, -.56, .050], [s * .17, .16, .075], .016, 'steel', 6),
  )),
  box('axle', [.22, .060, .060], [0, .24, .090], 'steel'),
  // The hydraulic pump: a body, its ram and the foot pedal.
  cyl('pump', .100, .20, [0, .23, .24], 'petrol', 16),
  cyl('pumpRing', .108, .030, [0, .23, .33], 'steel', 16),
  cyl('ram', .040, .14, [0, .23, .39], 'zinc', 12),
  box('pedal', [.12, .12, .022], [.13, .32, .22], 'graphite'),
  // The tiller: a square tube up to a loop with a rubber grip.
  box('knuckle', [.13, .090, .080], [0, .245, .455], 'graphite'),
  rake('stem', [0, .250, .46], [0, .335, .92], .046, 'ivory'),
  box('stemMark', [.052, .058, .060], [0, .316, .80], 'poppy'),
  tube('loop', [[0, .335, .90], [-.115, .345, .945], [-.150, .360, 1.03], [-.110, .372, 1.105], [.110, .372, 1.105], [.150, .360, 1.03], [.115, .345, .945], [0, .335, .90]], .017, 'steel', 8),
  cyl('grip', .027, .19, [0, .372, 1.105], 'rubber', 10, 'x'),
  rod('trigger', [0, .345, .93], [0, .366, 1.06], .009, 'steel', 5),
);
const jackForks = () => join(
  forks(.12, -.70, 'ivory', .13),
  box('apron', [.62, .10, .16], [0, .165, .155], 'ivory'),
  box('apronTop', [.64, .12, .024], [0, .165, .240], 'steel'),
);

/** The forklift's mast: two rails `x` apart at y `y`, `h` high, tied at the top. */
const mast = (x, y, h) => join(
  ends((s, i) => join(box('rail' + i, [.060, .080, h], [s * x, y, .07 + h / 2], 'graphite'), box('railIn' + i, [.030, .092, h - .10], [s * (x - .040), y, .07 + h / 2], 'steel'))),
  box('mastTop', [x * 2 + .08, .090, .060], [0, y, .070 + h], 'graphite'),
);
const truck = () => join(
  ends((s, i) => join(wheel('front' + i, s * .345, -.24, .150, .110, 20), wheel('rear' + i, s * .325, .34, .125, .10, 18))),
  box('chassis', [.54, .86, .20], [0, .06, .25], 'graphite'),
  // The counterweight behind, the battery case under the seat, the dash in front.
  shell('weight', [[.20, .60, .26, .05], [.30, .68, .32, .07], [.60, .66, .30, .07], [.67, .58, .24, .05]], 'petrol', [0, .500, 0]),
  box('weightMark', [.688, .328, .040], [0, .500, .440], 'poppy', .072),
  box('case', [.60, .40, .34], [0, .160, .500], 'ivory', .02),
  box('caseLid', [.62, .42, .030], [0, .160, .670], 'petrol', .02),
  box('dash', [.58, .12, .46], [0, -.215, .500], 'ivory', .02),
  box('dashTop', [.48, .13, .020], [0, -.215, .742], 'graphite'),
  ends((s, i) => join(
    plateX('mudguard' + i, [[-.430, .30], [-.400, .345], [-.080, .345], [-.050, .30], [-.050, .33], [-.075, .372], [-.405, .372], [-.430, .33]], s * .345, .13, 'graphite'),
    box('step' + i, [.12, .16, .026], [s * .34, .06, .20], 'steel'),
    box('tail' + i, [.10, .024, .036], [s * .20, .664, .54], 'beacon'),
  )),
  // The seat, the steering column.
  box('seat', [.36, .30, .080], [0, .200, .725], 'graphite', .03),
  solid('seatBack', 'box(.34,.060,.34) | bevel(vertical,.02) | rot(-10,0,0) | move(0,.365,.90)', 'graphite'),
  rod('column', [0, -.18, .72], [0, -.06, .90], .016, 'steel', 6),
  solid('steering', 'pipe(.110,.090,.020,segs=20) | rot(-32,0,0) | move(0,-.055,.905)', 'graphite'),
  mast(.28, -.34, 1.42),
  cyl('ram', .040, 1.10, [0, -.325, .62], 'zinc', 10),
  // The overhead guard: four posts and a barred roof.
  ends((s, i) => join(
    rod('guardFront' + i, [s * .27, -.255, .70], [s * .27, -.150, 1.500], .022, 'graphite', 6),
    rod('guardBack' + i, [s * .27, .560, .64], [s * .27, .430, 1.500], .022, 'graphite', 6),
    box('roofSide' + i, [.050, .72, .050], [s * .285, .140, 1.520], 'ivory'),
    box('roofEnd' + i, [.62, .050, .050], [0, .140 + s * .345, 1.5195], 'ivory'),
  )),
  repeat(5, (k) => box('roofBar' + k, [.50, .024, .036], [0, -.080 + k * .11, 1.520], 'ivory')),
  // Lights in the dash, one over the roof.
  ends((s, i) => join(cyl('lightRim' + i, .056, .050, [s * .19, -.285, .60], 'steel', 14, 'y'), cyl('light' + i, .042, .058, [s * .19, -.287, .60], 'lamp_warm', 14, 'y'))),
  cone('beacon', .042, .028, .060, [0, .360, 1.572], 'lamp_warm', 12),
);
const carriage = () => join(
  forks(-.38, -1.18, 'steel', .11),
  box('plate', [.66, .050, .10], [0, -.405, .17], 'petrol'),
  box('plateTop', [.66, .050, .060], [0, -.405, .42], 'petrol'),
  repeat(4, (k) => box('bar' + k, [.030, .040, .28], [-.27 + k * .18, -.405, .28], 'steel')),
  ends((s, i) => solid('chain' + i, `box(.022,.022,.50) | move(${s * .12},-.375,.62)`, 'steel')),
);
/** From the driver's place: the dash, wheel and levers, the mast wide apart, nothing overhead. */
const cab = () => join(
  box('dash', [.72, .26, .36], [0, -.335, .560], 'ivory', .03),
  box('dashTop', [.66, .22, .024], [0, -.335, .750], 'graphite', .02),
  rod('column', [-.14, -.33, .74], [-.14, -.29, .99], .020, 'steel', 8),
  solid('steering', 'pipe(.125,.102,.022,segs=24) | rot(-18,0,0) | move(-.14,-.285,1.00)', 'graphite'),
  solid('spoke', 'box(.21,.024,.012) | rot(-18,0,0) | move(-.14,-.285,1.00)', 'steel'),
  box('panel', [.16, .11, .016], [.09, -.33, .770], 'petrol'),
  box('panelGlass', [.13, .080, .012], [.09, -.33, .776], 'glass_light'),
  box('needle', [.040, .008, .008], [.095, -.33, .785], 'poppy'),
  ends((s, i) => join(rod('lever' + i, [.265 + s * .040, -.34, .75], [.265 + s * .040, -.31, .92], .010, 'steel', 6), ball('leverKnob' + i, .026, [.265 + s * .040, -.31, .93], i ? 'poppy' : 'graphite', 9, 6))),
  mast(.36, -.52, 1.60),
);

export const items = {
  PALLET_JACK: {mesh: jack, budgetClass: 'common', pieces: {forks: {mesh: jackForks, seats: [[0, 0, 0]]}}},
  FORKLIFT: {
    mesh: truck, budgetClass: 'common',
    pieces: {forks: {mesh: carriage, seats: [[0, 0, 0]]}, cab: {mesh: cab, budgetClass: 'common'}},
  },
};
