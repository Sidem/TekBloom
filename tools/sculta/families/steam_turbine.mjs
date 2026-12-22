// Steam Turbine (3x2x2, 1 tier): TekBloom compound HP/LP steam turbine-generator set.
// Aligns with Look::Band (z = -1.0..-0.80), Right steam inlet flanges (x = +1.40..+1.58),
// Look::Lamp (Sculta [1.22, -0.66, 0.50]), exhaust steam hood (smoke at [0.02, 0, 0.94]),
// live spinning 3-blade rotor at Sculta [-0.44, 0, 0.06] (bay x = -0.58..-0.30 kept clear!),
// and pulsing cyan alternator excitation strips at Sculta [-0.98, +-0.57, 0.18].
import {box, cyl, preview, repeat, join} from '../components.mjs';

export const block = 'TURBINE';
export const label = 'Steam Turbine';
export const tiers = 1;
export const budgetClass = 'common';

const mtag = (key) => ` | mat("${key}",color=(${preview(key).map((v) => +v.toFixed(5)).join(',')}))`;
const hoopX = (name, r, inner, thick, x, z, mat, seg = 16) =>
  `${name} = pipe(${r},${inner},${thick},segs=${seg}) | rot(0,90,0) | move(${x},0,${z})${mtag(mat)}`;

export function body() {
  return join(
    // Heavy steel-and-petrol bedplate pedestals seated on Look::Band (z = -0.80).
    box('pedAdmission', [0.46, 1.44, 0.70], [1.12, 0, -0.45], 'petrol', 0.025),
    box('pedTurbine', [1.10, 1.32, 0.44], [0.28, 0, -0.58], 'steel', 0.025),
    box('pedAlt', [0.90, 1.36, 0.48], [-0.98, 0, -0.56], 'petrol', 0.025),
    // Low oil-catch sump sitting cleanly between pedAlt (-0.53) and pedTurbine (-0.27), well below the rotor tips.
    box('shaftSump', [0.25, 1.06, 0.18], [-0.40, 0, -0.71], 'graphite', 0.015),

    // Right HP steam admission chest: twin vertical copper-capped throttle valve towers + crossover pipe.
    cyl('valveN', 0.17, 0.56, [1.14, 0.34, 0.14], 'port_out', 12),
    cyl('valveS', 0.17, 0.56, [1.14, -0.34, 0.14], 'port_out', 12),
    cyl('valveCapN', 0.19, 0.07, [1.14, 0.34, 0.42], 'copper', 12),
    cyl('valveCapS', 0.19, 0.07, [1.14, -0.34, 0.42], 'copper', 12),
    box('valveBridge', [0.24, 0.76, 0.12], [1.14, 0, 0.46], 'steel', 0.02),
    cyl('crossover', 0.11, 0.46, [0.92, 0, 0.48], 'copper', 12, 'x'),
    // Lamp pedestal beneath Look::Lamp at Sculta [1.22, -0.66, 0.50].
    cyl('lampPost', 0.055, 0.56, [1.22, -0.66, 0.16], 'graphite', 8),

    // Stepped horizontal HP (x = +0.62) and LP (x = +0.02) cylindrical turbine casings in ivory & petrol with copper hoops.
    cyl('hpCasing', 0.45, 0.52, [0.62, 0, 0.06], 'ivory', 16, 'x'),
    hoopX('hpHoopL', 0.475, 0.435, 0.055, 0.44, 0.06, 'copper'),
    hoopX('hpHoopR', 0.475, 0.435, 0.055, 0.78, 0.06, 'copper'),
    cyl('lpCasing', 0.62, 0.60, [0.02, 0, 0.10], 'ivory', 16, 'x'),
    hoopX('lpHoopL', 0.648, 0.605, 0.06, -0.22, 0.10, 'petrol'),
    hoopX('lpHoopM', 0.648, 0.605, 0.06, 0.02, 0.10, 'copper'),
    hoopX('lpHoopR', 0.648, 0.605, 0.06, 0.26, 0.10, 'petrol'),

    // Overhead exhaust steam condenser hood (smoke anchor at [0.02, 0, 0.94]).
    box('exhaustHood', [0.46, 0.72, 0.24], [0.02, 0, 0.78], 'petrol', 0.025),
    box('exhaustRim', [0.50, 0.76, 0.05], [0.02, 0, 0.90], 'graphite', 0.015),

    // Left cylindrical electrical alternator (x = -0.98, r = 0.53 so excitation strips at y = +-0.57 sit proud).
    cyl('altBody', 0.53, 0.82, [-0.98, 0, 0.06], 'petrol', 16, 'x'),
    cyl('altEndL', 0.46, 0.08, [-1.41, 0, 0.06], 'steel', 14, 'x'),
    repeat(3, (i) => hoopX('altRib' + i, 0.552, 0.515, 0.05, -1.24 + i * 0.26, 0.06, 'copper')),
    // Alternator top switchgear terminal cabinet + twin porcelain HV bushings.
    box('switchgear', [0.48, 0.56, 0.24], [-0.98, 0, 0.70], 'steel', 0.02),
    box('switchCap', [0.52, 0.60, 0.05], [-0.98, 0, 0.83], 'petrol', 0.015),
    cyl('bushingN', 0.06, 0.18, [-1.08, 0.14, 0.92], 'ivory', 10),
    cyl('bushingS', 0.06, 0.18, [-1.08, -0.14, 0.92], 'ivory', 10),
    cyl('bushingCapN', 0.045, 0.05, [-1.08, 0.14, 1.02], 'copper', 8),
    cyl('bushingCapS', 0.045, 0.05, [-1.08, -0.14, 1.02], 'copper', 8),
  );
}

export const parts = {
  // Spinning centrifugal Watt-style steam governor mounted atop the right admission chest.
  governor: {
    mesh() {
      return join(
        cyl('govShaft', 0.032, 0.22, [0, 0, 0.06], 'steel', 10),
        box('govArm', [0.30, 0.032, 0.032], [0, 0, 0.13], 'copper', 0.005),
        cyl('ballL', 0.055, 0.09, [-0.15, 0, 0.09], 'poppy', 10),
        cyl('ballR', 0.055, 0.09, [0.15, 0, 0.09], 'poppy', 10),
        cyl('govTop', 0.05, 0.045, [0, 0, 0.18], 'copper', 10),
      );
    },
    motion: () => ({kind: 'spin', pivot: [1.14, 0, 0.53], rate: 5.0}),
  },
};

// Exhaust hood vent (Sculta [0.02, 0, 0.94] -> game [0.02, 0.94, 0]).
export function anchors() {
  return [{kind: 'smoke', at: [0.02, 0, 0.94], size: 0.42}];
}
