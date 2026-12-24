// Things that fly, each a carbon frame with a rotor on every arm: the construction drone; the cargo drone with its box slung
// under it (drone_view.rs); the personal drone in its owner's Mk colour (companion_view.rs); and the drop pod
// (factory/capsule.rs), a landing capsule on four legs. All look to -y; a drone's origin is its middle, the pod's its feet.
import {box, cyl, solid, repeat, join} from '../components.mjs';
import {along, ends, corners, around, cone, rod, shell} from '../shapes.mjs';

/** Four carbon arms out to the motors, `r` from the middle on each axis and `z` high; the front pair is marked. */
const arms = (r, z, w, mat = 'graphite') => corners((x, y, i) => {
  const a = Math.atan2(y, x) * 180 / Math.PI, far = Math.hypot(r, r);
  return join(
    solid('arm' + i, `box(${far.toFixed(3)},${w},${(w * .72).toFixed(3)}) | move(${(far / 2).toFixed(3)},0,${(z - .012).toFixed(3)}) | rot(0,0,${a.toFixed(3)})`, mat),
    y < 0 ? solid('mark' + i, `box(.040,${(w + .006).toFixed(3)},${(w * .72 + .006).toFixed(3)}) | move(${(far * .74).toFixed(3)},0,${(z - .012).toFixed(3)}) | rot(0,0,${a.toFixed(3)})`, 'poppy') : null,
    cyl('motor' + i, .036, .056, [x * r, y * r, z - .002], 'petrol', 12),
    cyl('bell' + i, .030, .012, [x * r, y * r, z + .030], 'zinc', 10),
  );
});
const rotor = (r, mat, tip) => join(
  around(3, (a, k) => join(
    solid('blade' + k, `box(${(r * .80).toFixed(3)},${(r * .24).toFixed(3)},.010) | bevel(vertical,${(r * .08).toFixed(3)}) | rot(12,0,0) | move(${(r * .48).toFixed(3)},0,0) | rot(0,0,${a})`, mat),
    solid('tip' + k, `box(${(r * .16).toFixed(3)},${(r * .20).toFixed(3)},.012) | rot(12,0,0) | move(${(r * .92).toFixed(3)},0,0) | rot(0,0,${a})`, tip),
  )),
  cone('hub', .026, .012, .030, [0, 0, .008], 'zinc', 8),
);
const seats = (r, z) => corners((x, y) => [x * r, y * r, z]);
/** The camera a drone looks out of: a dark housing, its ring and the lens. */
const eye = (y, z, r) => join(
  cyl('eye', r, r * .9, [0, y - r * .2, z], 'graphite', 14, 'y'),
  cyl('eyeRing', r * .78, r * .3, [0, y - r * .62, z], 'steel', 14, 'y'),
  cyl('eyeLens', r * .56, r * .3, [0, y - r * .70, z], 'glass', 12, 'y'),
  cyl('eyeLight', r * .20, r * .3, [0, y - r * .74, z], 'charge_flow', 8, 'y'),
);

const builder = () => join(
  along('body', [[.30, .030, -.010, .030, .014], [.20, .13, -.060, .070, .060], [.04, .235, -.090, .100, .090], [-.12, .225, -.085, .095, .088], [-.22, .13, -.050, .062, .052]], 'ivory', 4),
  along('belly', [[.21, .10, -.066, -.010, .024], [.04, .20, -.105, -.020, .036], [-.12, .19, -.098, -.018, .036], [-.20, .11, -.062, -.012, .022]], 'petrol', 3),
  eye(-.205, .010, .058),
  arms(.235, .085, .040),
  // The battery on its back, an antenna and the tail light.
  box('battery', [.13, .20, .050], [0, .045, .105], 'graphite', .02),
  box('strap', [.136, .030, .056], [0, .045, .106], 'zinc', .02),
  rod('antenna', [.050, .170, .070], [.050, .215, .190], .005, 'graphite', 5),
  box('tailLight', [.060, .014, .018], [0, .283, .012], 'lamp_warm'),
  // Four claws that hold the block.
  corners((x, y, i) => rod('claw' + i, [x * .075, .015 + y * .075, -.080], [x * .115, .015 + y * .085, -.145], .010, 'steel', 5)),
);

const carrier = () => join(
  shell('body', [[-.085, .22, .40, .04], [-.040, .30, .50, .06], [.060, .28, .46, .06], [.105, .18, .34, .04]], 'ivory', [0, .01, 0]),
  shell('belly', [[-.125, .18, .34, .03], [-.080, .24, .42, .04]], 'petrol', [0, .01, 0]),
  eye(-.245, .000, .062),
  arms(.260, .110, .046),
  // Two batteries on its back, the beacon between them.
  ends((s, i) => box('battery' + i, [.090, .24, .060], [s * .055, .030, .125], 'graphite', .01)),
  box('strap', [.210, .030, .068], [0, .030, .126], 'zinc', .01),
  cyl('beacon', .020, .030, [0, .185, .110], 'beacon', 8),
  // Skids beside the box, and the hooks for its straps.
  ends((s, i) => join(
    cyl('skid' + i, .011, .46, [s * .262, .01, -.235], 'graphite', 6, 'y'),
    ends((t, k) => rod('strut' + i + k, [s * .130, .01 + t * .13, -.060], [s * .262, .01 + t * .16, -.235], .009, 'graphite', 5)),
    box('hook' + i, [.030, .060, .060], [s * .10, 0, -.150], 'steel'),
  )),
);

/** The box's middle is .32 under the drone's, .30 high. */
const crate = () => join(
  box('case', [.46, .46, .27], [0, 0, -.335], 'petrol', .03),
  box('lid', [.475, .475, .050], [0, 0, -.215], 'ivory', .035),
  box('line', [.468, .468, .030], [0, 0, -.265], 'poppy', .032),
  corners((x, y, i) => box('corner' + i, [.050, .050, .060], [x * .213, y * .213, -.445], 'steel', .01)),
  ends((s, i) => box('strap' + i, [.040, .482, .276], [s * .12, 0, -.334], 'graphite')),
  ends((s, i) => rod('sling' + i, [s * .12, 0, -.200], [s * .10, 0, -.130], .012, 'steel', 5)),
);

const companion = () => join(
  // Two halves of a shell in the Mk's colour over a dark belly.
  along('belly', [[.17, .070, -.045, .010, .024], [.02, .14, -.062, .010, .034], [-.14, .10, -.050, .010, .028]], 'petrol', 3),
  ends((s, i) => solid('case' + i, `sphere(1,segs=12,rings=8) | scale(.060,.135,.050) | rot(0,0,${s * 7}) | move(${s * .044},.015,.010)`, 'tier')),
  box('seam', [.010, .20, .016], [0, .025, .055], 'steel'),
  eye(-.125, .000, .040),
  box('tail', [.060, .040, .030], [0, .175, -.013], 'charge_flow'),
  ends((s, i) => join(
    rod('skid' + i, [s * .070, -.075, -.128], [s * .070, .085, -.128], .008, 'graphite', 6),
    rod('strut' + i, [s * .045, 0, -.045], [s * .070, 0, -.128], .008, 'graphite', 6),
  )),
  // Side lights as on a ship: red to port (its left), green to starboard.
  box('red', [.022, .022, .016], [.215, -.215, -.025], 'beacon'),
  box('green', [.022, .022, .016], [-.215, -.215, -.025], 'lamp_green'),
  arms(.215, .025, .026),
);

/** Four legs stand on the ground at z 0; the thrusters' mouths are .74 out on the diagonals, .36 up. */
const pod = () => join(
  // Heat shield, trunk ring, the cone of the hull and its nose.
  cone('shield', .50, .70, .14, [0, 0, .29], 'graphite', 26),
  cyl('trunk', .72, .16, [0, 0, .43], 'petrol', 26),
  cyl('mark', .728, .050, [0, 0, .47], 'poppy', 26),
  cone('hull', .715, .42, .82, [0, 0, .92], 'ivory', 26),
  cyl('hullRing', .428, .040, [0, 0, 1.335], 'steel', 24),
  cone('nose', .41, .20, .24, [0, 0, 1.470], 'ivory', 24),
  cyl('dock', .19, .090, [0, 0, 1.630], 'steel', 18),
  cyl('dockCap', .14, .050, [0, 0, 1.690], 'petrol', 16),
  // The window in front, the hatch behind.
  solid('port', 'cyl(.18,.10,segs=20) | rot(70,0,0) | move(0,-.565,.95)', 'steel'),
  solid('portGlass', 'cyl(.135,.12,segs=18) | rot(70,0,0) | move(0,-.565,.95)', 'lamp_warm'),
  solid('hatch', 'box(.36,.050,.48) | rot(20,0,0) | move(0,.585,.88)', 'zinc'),
  // Four thruster pods, each with its nozzle.
  around(4, (a, k) => join(
    solid('thruster' + k, `loft([(.40,[(-.13,-.13),(.13,-.13),(.13,.13),(-.13,.13)]),(.66,[(-.13,-.11),(.09,-.11),(.09,.11),(-.13,.11)]),(.88,[(-.16,-.06),(-.06,-.06),(-.06,.06),(-.16,.06)])]) | move(.70,0,0) | rot(0,0,${a})`, 'ivory'),
    solid('nozzle' + k, `cone(.090,.055,.10,segs=12) | rot(0,-20,0) | move(.745,0,.385) | rot(0,0,${a})`, 'steel'),
  ), 45),
  around(4, (a, k) => join(
    solid('leg' + k, `cone(.040,.040,.44,segs=8) | rot(0,-42,0) | move(.80,0,.20) | rot(0,0,${a})`, 'zinc'),
    solid('strut' + k, `cyl(.020,.36,segs=6) | rot(0,-76,0) | move(.76,0,.10) | rot(0,0,${a})`, 'steel'),
    solid('foot' + k, `cone(.13,.070,.045,segs=12) | move(.95,0,.024) | rot(0,0,${a})`, 'graphite'),
  )),
);

export const items = {
  DRONE: {mesh: builder, budgetClass: 'common', pieces: {rotor: {mesh: () => rotor(.155, 'graphite', 'zinc'), seats: seats(.235, .130)}}},
  CARGO_DRONE: {
    mesh: carrier, budgetClass: 'common',
    pieces: {
      rotor: {mesh: () => rotor(.185, 'graphite', 'zinc'), seats: seats(.260, .155)},
      crate: {mesh: crate, budgetClass: 'common', seats: [[0, 0, 0]]},
      // The lamp on the box that tells it is loaded.
      loaded: {mesh: () => box('lamp', [.12, .016, .024], [0, -.243, -.262], 'lamp_warm')},
    },
  },
  PERSONAL_DRONE: {
    mesh: companion, budgetClass: 'common',
    pieces: {
      rotor: {mesh: () => rotor(.140, 'graphite', 'zinc'), seats: seats(.215, .068)},
      strobe: {mesh: () => ends((s, i) => box('flash' + i, [.026, .026, .018], [s * .215, .215, -.026], 'charge_flow'))},
    },
  },
  DROP_POD: {mesh: pod, budgetClass: 'common'},
};
export const aliases = {PERSONAL_DRONE_MK2: ['PERSONAL_DRONE', 1], PERSONAL_DRONE_MK3: ['PERSONAL_DRONE', 2]};
