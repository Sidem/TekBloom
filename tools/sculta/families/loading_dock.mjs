// Loading Dock (LOADING_DOCK, one cell of rail, the track along y, x +-.8, z -.5..2.15): a loading bin on a steel portal over the
// track, filled by a bucket elevator on either side from the belts' hoppers; its spout hangs over the wagons. Cars run through the middle: nothing may stand within x +-.56 below z 1.12 but the rails (`clear`, checked by the
// build). Goods fall from the throat at z 1.12 to .70 (process/docks.rs).
import {box, cyl, repeat, join} from '../components.mjs';
import {ends, corners, plateY, shell, rod, r4} from '../shapes.mjs';
import {lamp} from '../props.mjs';

export const block = 'LOADING_DOCK';
export const label = 'Loading Dock';
export const tiers = 1;
export const budgetClass = 'common';
export const clear = [[-.56, -.6, -.34], [.56, .6, 1.12]];

/** The deck and rails every dock shares. */
export const track = (mat) => join(
  box('deck', [1.24, 1.00, .050], [0, 0, -.475], 'cement', .03),
  ends((s, i) => join(
    plateY('rail' + i, [[-.050, -.425], [.050, -.425], [.014, -.405], [.014, -.375], [.030, -.365], [.030, -.341], [-.030, -.341], [-.030, -.365], [-.014, -.375], [-.014, -.405]].map(([a, z]) => [s * .18 + a, z - .024 * (z < -.42)]), 0, 1.00, 'steel'),
    box('kerb' + i, [.050, 1.00, .062], [s * .530, 0, -.440], mat),
  )),
  repeat(2, (k) => box('sleeper' + k, [.66, .14, .030], [0, -.25 + k * .5, -.438], 'petrol')),
);
/** The hopper on either side where belts meet the dock: a petrol bin with a steel rim. */
export const hopper = (s, i, line) => join(
  shell('boot' + i, [[-.45, .19, .46, .02], [-.30, .215, .54, .02], [-.09, .215, .54, .02]], 'petrol', [s * .672, 0, 0]),
  box('bootMouth' + i, [.030, .40, .19], [s * .775, 0, -.265], 'graphite'),
  box('bootLip' + i, [.225, .58, .034], [s * .672, 0, -.080], 'steel'),
  box('bootLine' + i, [.040, .46, .026], [s * .776, 0, -.375], line),
);

/** A portal over the track that every dock shares: two square legs a side, a beam across each pair and one along. */
export const portal = (z) => ends((s, i) => join(
  ends((t, k) => box('leg' + i + k, [.075, .075, r4(z + .09)], [s * .715, t * .235, r4((z - .09) / 2)], 'ivory')),
  box('side' + i, [.085, .56, .090], [s * .715, 0, r4(z + .02)], 'ivory'),
  repeat(2, (k) => rod('brace' + i + k, [s * .715, k ? .21 : -.21, r4(.30 + k * .02)], [s * .715, k ? -.21 : .21, r4(z - .20)], .016, 'steel', 6)),
));

export const body = () => join(
  track('port_out'),
  ends((s, i) => join(
    hopper(s, i, 'port_out'),
    // The elevator's open casing: a back plate and a head with its drive.
    box('casing' + i, [.050, .200, 1.24], [s * .640, 0, .54], 'petrol'),
    box('headBox' + i, [.19, .26, .20], [s * .690, 0, 1.44], 'petrol', .02),
    cyl('drive' + i, .062, .16, [s * .690, .20, 1.45], 'steel', 10, 'y'),
    box('gutter' + i, [.34, .16, .040], [0, 0, 0], 'steel').replace(' | move', ` | rot(0,${s * 24},0) | move`).replace(/move\([^)]*\)/, `move(${s * .500},0,1.50)`),
  )),
  portal(1.30),
  ends((t, k) => box('cross' + k, [1.50, .075, .090], [0, t * .235, 1.32], 'ivory')),
  // The bin with its ribs and lid, and the spout below.
  shell('spout', [[1.125, .20, .20, .02], [1.24, .22, .22, .02], [1.44, .74, .66, .03]], 'zinc'),
  box('gate', [.28, .28, .040], [0, 0, 1.185], 'poppy'),
  box('bin', [.78, .70, .50], [0, 0, 1.68], 'zinc'),
  repeat(3, (k) => box('rib' + k, [.81, .73, .036], [0, 0, 1.50 + k * .18], 'steel')),
  box('lid', [.84, .76, .040], [0, 0, 1.945], 'petrol', .03),
  corners((x, y, i) => box('guardPost' + i, [.020, .020, .16], [x * .38, y * .34, 2.03], 'steel')),
  ends((s, i) => box('guard' + i, [.780, .018, .018], [0, s * .34, 2.105], 'steel')),
  ends((s, i) => box('guardEnd' + i, [.018, .700, .018], [s * .38, 0, 2.105], 'steel')),
);

export const parts = {
  /** The buckets climbing both stems. */
  buckets: {
    mesh: () => join(ends((s, i) => repeat(5, (k) => box('bucket' + i + k, [.050, .130, .070], [s * .700, 0, r4(-.02 + k * .24)], 'zinc')))),
    motion: () => ({kind: 'run', pivot: [0, 0, 0], axis: [0, 0, 1], rate: 1.6, amp: .24}),
  },
  lamp: lamp([0, 0, 1.972], 'z', .050),
};
