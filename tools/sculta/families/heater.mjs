// Greenhouse Heater (HEATER, 1x1x1, every axis +-.5): a drum heater on a yoke: a round steel casing open at the front and the back,
// three rings that glow in each mouth while it has power behind a wire guard, a handle and a thermostat box.
import {box, cyl, solid, repeat, join} from '../components.mjs';
import {ends, around, still, tube} from '../shapes.mjs';
import {lamp} from '../props.mjs';

export const block = 'HEATER';
export const label = 'Greenhouse Heater';
export const tiers = 1;
export const budgetClass = 'common';

const Z = .030;

export const body = () => join(
  box('foot', [.80, .10, .050], [0, 0, -.475], 'graphite'),
  ends((s, i) => box('skid' + i, [.080, .56, .050], [s * .37, 0, -.476], 'graphite', .02)),
  ends((s, i) => box('yoke' + i, [.036, .10, .50], [s * .385, 0, -.21], 'steel')),
  ends((s, i) => cyl('knob' + i, .052, .040, [s * .418, 0, Z], 'poppy', 10, 'x')),
  cyl('drum', .335, .52, [0, 0, Z], 'ivory', 24, 'y'),
  repeat(2, (k) => cyl('seam' + k, .343, .024, [0, -.10 + k * .20, Z], 'steel', 24, 'y')),
  ends((s, i) => join(
    solid('mouth' + i, `pipe(.365,.300,.070,segs=24) | rot(90,0,0) | move(0,${s * .265},${Z})`, 'petrol'),
    cyl('dark' + i, .302, .012, [0, s * .264, Z], 'graphite', 20, 'y'),
    // The guard: rings and bars.
    solid('guard' + i, `pipe(.160,.146,.014,segs=16) | rot(90,0,0) | move(0,${s * .305},${Z})`, 'zinc'),
    repeat(3, (k) => solid('bar' + i + k, `box(.62,.012,.012) | rot(0,${k * 60},0) | move(0,${s * .300},${Z})`, 'zinc')),
  )),
  tube('handle', [[-.13, 0, .34], [-.13, 0, .44], [.13, 0, .44], [.13, 0, .34]], .018, 'graphite', 6),
  box('box', [.16, .14, .13], [.24, -.02, -.385], 'petrol', .02),
);

export const parts = {
  rings: {
    mesh: () => join(ends((s, i) => repeat(3, (k) =>
      solid('ring' + i + k, `pipe(${(.110 + k * .070).toFixed(3)},${(.080 + k * .070).toFixed(3)},.022,segs=16) | rot(90,0,0) | move(0,${s * .278},${Z})`, 'molten')))),
    motion: still(),
  },
  lamp: lamp([.24, -.02, -.312], 'z', .028),
};
