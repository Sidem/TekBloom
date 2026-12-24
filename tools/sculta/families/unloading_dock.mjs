// Unloading Dock (UNLOADING_DOCK, one cell of rail, the track along y, x +-.8, z -.5..1.75): a pit under the track and a light steel
// roof on a portal over it: the wagons drop their goods through the grate between the rails, two shakers rattle them loose, and
// the hoppers hand them to belts. Cars run through the middle: nothing may stand within x +-.56 below z 1.12 but the
// rails (`clear`, checked by the build).
import {box, cyl, repeat, join} from '../components.mjs';
import {ends, plateY, r4} from '../shapes.mjs';
import {lamp} from '../props.mjs';
import {track, hopper, portal} from './loading_dock.mjs';

export const block = 'UNLOADING_DOCK';
export const label = 'Unloading Dock';
export const tiers = 1;
export const budgetClass = 'common';
export const clear = [[-.56, -.6, -.34], [.56, .6, 1.12]];

export const body = () => join(
  track('port_in'),
  // The pit between the rails, barred.
  box('pit', [.25, .90, .030], [0, 0, -.4385], 'graphite'),
  repeat(8, (k) => box('bar' + k, [.25, .034, .040], [0, r4(-.385 + k * .11), -.4335], 'steel')),
  ends((s, i) => join(
    hopper(s, i, 'port_in'),
    box('duct' + i, [.30, .40, .050], [s * .420, 0, -.4335], 'graphite'),
    box('shakerArm' + i, [.050, .30, .050], [s * .690, s * .16, .24], 'steel'),
    box('lamp' + i, [.080, .40, .030], [s * .40, 0, 1.360], 'lamp_warm'),
  )),
  portal(1.30),
  ends((t, k) => box('cross' + k, [1.50, .075, .090], [0, t * .235, 1.42], 'ivory')),
  // The roof, two shallow falls of seamed sheet.
  ends((s, i) => join(
    plateY('sheet' + i, [[0, 1.600], [s * .80, 1.480], [s * .80, 1.515], [0, 1.635]], 0, 1.06, 'zinc'),
    repeat(5, (k) => plateY('seam' + i + k, [[0, 1.600], [s * .805, 1.478], [s * .805, 1.535], [0, 1.655]], -.52 + k * .26, .022, 'steel')),
    box('eave' + i, [.026, 1.08, .060], [s * .800, 0, 1.490], 'poppy'),
  )),
  box('ridge', [.12, 1.08, .030], [0, 0, 1.655], 'steel'),
);

const shaker = (s) => ({
  mesh: () => join(cyl('drum', .080, .18, [0, 0, 0], 'zinc', 14), cyl('cap', .062, .22, [0, 0, 0], 'petrol', 12), box('foot', [.050, .12, .040], [0, -s * .05, 0], 'steel')),
  motion: () => ({kind: 'slide', pivot: [s * .690, s * .30, .24], axis: [0, 0, 1], rate: 34, amp: .018}),
});
export const parts = {shaker_left: shaker(-1), shaker_right: shaker(1), lamp: lamp([.690, -.22, -.060], 'z', .040)};
