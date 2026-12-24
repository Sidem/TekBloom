// Gas Turbine (GAS_TURBINE, 3x2x2, x +-1.5, y and z +-1): an industrial turbine on its bed: the bell mouth with the first fan stage,
// the compressor casing between bolted flanges, a ring of glowing combustors fed by an orange gas ring, and the exhaust box
// with its stack. Ports open in the base below z -.36.
import {box, cyl, solid, repeat, join} from '../components.mjs';
import {ends, around, still} from '../shapes.mjs';
import {lamp} from '../props.mjs';
import {motor, skid} from '../plant.mjs';

export const block = 'GAS_TURBINE';
export const label = 'Gas Turbine';
export const tiers = 1;
export const budgetClass = 'rare';

const DECK = -.27, Y = .06, Z = .30;
/** A length of casing along x from `x0` to `x1`, `r` at its start and `R` at its end. */
const casing = (n, x0, x1, r, R, mat, seg = 24) => solid(n, `cone(${r},${R},${(x1 - x0).toFixed(3)},segs=${seg}) | rot(0,90,0) | move(${((x0 + x1) / 2).toFixed(4)},${Y},${Z})`, mat);
const flange = (n, x, r) => join(
  cyl(n, r, .040, [x, Y, Z], 'steel', 24, 'x'),
  around(12, (a, k) => solid(n + 'Bolt' + k, `cyl(.018,.064,segs=6) | rot(0,90,0) | move(0,0,${(r - .030).toFixed(3)}) | rot(${a},0,0) | move(${x},${Y},${Z})`, 'zinc')),
);

export const body = () => join(
  skid(3, 2, -1),
  // The bed and the pedestals.
  ends((s, i) => box('bed' + i, [2.30, .12, .11], [-.13, Y + s * .30, DECK + .055], 'graphite')),
  [-.86, -.24, .46].map((x, k) => join(
    box('pedestal' + k, [.13, .56, .26], [x, Y, DECK + .23], 'petrol'),
    box('shoe' + k, [.20, .74, .040], [x, Y, DECK + .125], 'steel'),
  )),
  // The bell mouth.
  solid('bell', `cone(.52,.38,.44,segs=26) | cut(cone(.46,.32,.46,segs=26)) | rot(0,90,0) | move(-1.02,${Y},${Z})`, 'ivory'),
  solid('bellLip', `pipe(.545,.46,.040,segs=26) | rot(0,90,0) | move(-1.235,${Y},${Z})`, 'steel'),
  // Compressor, combustor, turbine.
  casing('compressor', -.80, -.22, .375, .295, 'petrol'),
  repeat(3, (k) => cyl('stage' + k, [.372, .350, .327][k], .024, [-.62 + k * .16, Y, Z], 'steel', 24, 'x')),
  flange('flangeA', -.80, .430),
  flange('flangeB', -.22, .365),
  casing('chamber', -.22, .30, .300, .300, 'zinc'),
  around(6, (a, k) => solid('can' + k, `box(.32,.10,.085) | move(0,0,.350) | rot(${a},0,0) | move(.04,${Y},${Z})`, 'steel'), 30),
  solid('gasRing', `pipe(.432,.402,.030,segs=24) | rot(0,90,0) | move(-.145,${Y},${Z})`, 'poppy'),
  flange('flangeC', .30, .400),
  casing('turbine', .30, .62, .335, .400, 'ivory'),
  // The exhaust box and its stack.
  box('exhaust', [.56, .92, .86], [.90, Y, .19], 'zinc', .03),
  repeat(3, (k) => box('exhaustRib' + k, [.040, .96, .88], [.70 + k * .20, Y, .19], 'steel')),
  box('stack', [.44, .62, .36], [.90, Y, .79], 'zinc'),
  box('stackMark', [.455, .635, .060], [.90, Y, .80], 'poppy'),
  box('stackLip', [.50, .68, .040], [.90, Y, .975], 'steel'),
  box('stackDark', [.38, .56, .012], [.90, Y, 1.000], 'graphite'),
  // The oil console and the starter in front.
  box('console', [.52, .24, .38], [.36, -.78, DECK + .19], 'ivory', .02),
  box('consoleDoor', [.44, .012, .28], [.36, -.904, DECK + .19], 'zinc'),
  box('screen', [.16, .014, .080], [.26, -.910, DECK + .27], 'charge'),
  motor('pump', [-.20, -.78, DECK + .13], .085, .24, 'x', 'petrol'),
  box('pumpBed', [.42, .20, .040], [-.20, -.78, DECK + .02], 'graphite'),
);

export const parts = {
  fan: {
    mesh: () => join(
      around(12, (a, k) => solid('blade' + k, `box(.018,.110,.245) | rot(0,0,32) | move(0,0,.222) | rot(${a},0,0)`, 'zinc')),
      solid('nose', 'cone(.125,.020,.20,segs=14) | rot(0,-90,0) | move(-.09,0,0)', 'steel'),
      // The white mark that shows it spins.
      solid('swirl', 'box(.12,.030,.040) | rot(0,-28,0) | move(-.080,0,.078)', 'ivory'),
    ),
    motion: () => ({kind: 'turn', pivot: [-1.08, Y, Z], axis: [1, 0, 0], rate: 16}),
  },
  glow: {
    mesh: () => around(6, (a, k) => solid('hot' + k, `box(.18,.060,.030) | move(0,0,.390) | rot(${a},0,0)`, 'molten'), 30),
    motion: still([.07, Y, Z]),
  },
  lamp: lamp([1.26, -.80, DECK + .012], 'z', .050),
};
