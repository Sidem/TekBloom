// AI Datacenter (DATACENTER, 4x4x3, x and y +-2, z +-1.5): a panelled hall with a glazed front showing five racks at work, sun
// blades down the sides, and on the roof four dry coolers round the plant room, with coolant pipes run between them.
// Its water inlet opens on the left below z -.86.
import {box, cyl, pipe, solid, repeat, join} from '../components.mjs';
import {ends, corners, around, tube, still} from '../shapes.mjs';
import {lamp} from '../props.mjs';
import {skid, rising} from '../plant.mjs';

export const block = 'DATACENTER';
export const label = 'Datacenter';
export const tiers = 1;
export const budgetClass = 'rare';

const DECK = -.77, ROOF = .62, RACKS = 5, UNIT = [1.10, 1.04], TOP = ROOF + .52;
const rackX = (k) => -1.24 + k * .62;

export const body = () => join(
  skid(4, 4, -1.5, {deck: 'cement', line: 'port_in'}),
  box('hall', [3.44, 3.30, 1.30], [0, .06, DECK + .65], 'petrol', .06),
  box('roof', [3.64, 3.62, .09], [0, .02, ROOF - .02], 'ivory', .08),
  box('parapet', [3.52, 3.50, .060], [0, .02, ROOF + .04], 'zinc', .06),
  // Corner piers, and sun blades on the sides and the back.
  corners((x, y, i) => box('pier' + i, [.22, .22, 1.31], [x * 1.68, .06 + y * 1.60, DECK + .655], 'ivory', .03)),
  repeat(9, (k) => ends((s, i) => box('blade' + k + i, [.11, .035, 1.12], [s * 1.765, -1.14 + k * .30, DECK + .66], 'zinc'))),
  repeat(9, (k) => box('bladeBack' + k, [.035, .11, 1.12], [-1.20 + k * .30, 1.755, DECK + .66], 'zinc')),
  // The front: a frame, dark glass and five racks before it.
  box('sill', [3.16, .16, .10], [0, -1.655, DECK + .05], 'steel'),
  box('lintel', [3.16, .16, .10], [0, -1.655, DECK + 1.24], 'steel'),
  repeat(RACKS, (k) => join(
    box('rack' + k, [.50, .10, 1.06], [rackX(k), -1.625, DECK + .64], 'graphite'),
    repeat(6, (n) => box('server' + k + n, [.42, .030, .115], [rackX(k), -1.680, DECK + .245 + n * .158], n === 3 ? 'zinc' : 'steel')),
  )),
  repeat(RACKS + 1, (k) => box('mullion' + k, [.050, .15, 1.10], [rackX(k) - .31, -1.660, DECK + .645], 'ivory')),
);

const lights = (k, rate, mats) => rising([rackX(k), -1.700, DECK + .245], 6, .158, (n, z) => ends((s, i) => box('led' + n + i, [.055, .012, .020], [.10 + s * .045, 0, z], mats[(n + i) % mats.length])), rate);
export const parts = {
  /** What stands on the roof: four dry coolers, the plant room and the coolant pipes. */
  coolers: {mesh: () => join(
    corners((x, y, i) => join(
      box('unit' + i, [1.10, 1.10, .34], [x * UNIT[0], y * UNIT[1], ROOF + .27], 'zinc', .05),
      repeat(3, (k) => box('fins' + i + k, [1.12, .96, .030], [x * UNIT[0], y * UNIT[1], ROOF + .19 + k * .08], 'graphite')),
      box('unitTop' + i, [1.14, 1.14, .050], [x * UNIT[0], y * UNIT[1], ROOF + .465], 'ivory', .05),
      pipe('ring' + i, .49, .435, .090, [x * UNIT[0], y * UNIT[1], ROOF + .53], 'steel', 20),
      cyl('dark' + i, .44, .020, [x * UNIT[0], y * UNIT[1], ROOF + .494], 'graphite', 18),
    )),
    box('plant', [.84, 1.30, .60], [0, .30, ROOF + .37], 'ivory', .05),
    box('plantRoof', [.90, 1.36, .050], [0, .30, ROOF + .69], 'petrol', .05),
    repeat(5, (k) => box('louvre' + k, [.60, .026, .055], [0, -.358, ROOF + .20 + k * .085], 'steel')),
    box('stripe', [.846, 1.306, .040], [0, .30, ROOF + .62], 'poppy', .05),
    // Coolant: cool in blue, warm in orange, both along the plant room.
    ends((s, i) => tube(s < 0 ? 'cold' : 'hot', [[s * .24, -.30, ROOF + .16], [s * .24, -1.04, ROOF + .16], [s * .62, -1.04, ROOF + .16]], .050, s < 0 ? 'port_in' : 'poppy', 8)),
    box('clip', [.66, .050, .060], [0, -.72, ROOF + .11], 'graphite'),
  ), motion: still([0, 0, 0])},
  /** The four fans, one mesh round the middle. */
  fan: {
    mesh: () => join(around(5, (a, k) => solid('blade' + k, `box(.32,.17,.016) | bevel(vertical,.05) | rot(20,0,0) | move(.255,0,0) | rot(0,0,${a})`, 'zinc')), cyl('hub', .105, .060, [0, 0, 0], 'petrol', 12)),
    motion: () => ({kind: 'spin', pivot: [UNIT[0], UNIT[1], TOP + .02], rate: 7.5}),
  },
  fan_b: {
    mesh: () => parts.fan.mesh(), motion: () => ({kind: 'spin', pivot: [-UNIT[0], UNIT[1], TOP + .02], rate: 7.1}),
  },
  fan_c: {
    mesh: () => parts.fan.mesh(), motion: () => ({kind: 'spin', pivot: [UNIT[0], -UNIT[1], TOP + .02], rate: 7.9}),
  },
  fan_d: {
    mesh: () => parts.fan.mesh(), motion: () => ({kind: 'spin', pivot: [-UNIT[0], -UNIT[1], TOP + .02], rate: 7.3}),
  },
  leds_a: lights(0, .9, ['charge_flow', 'lamp_green']),
  leds_b: lights(1, 1.6, ['charge_flow']),
  leds_c: lights(2, 1.1, ['charge_flow', 'lamp_green']),
  leds_d: lights(3, 1.9, ['charge_flow']),
  leds_e: lights(4, .7, ['lamp_green', 'charge_flow']),
  lamp: lamp([1.84, -1.84, DECK + .012], 'z', .050),
};
