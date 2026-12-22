// Crusher Mk1-Mk3 (1x1x1): TekBloom jaw crusher with splayed feed hopper, open throat clearing
// Drive::Jaw at Sculta [0, -0.08, 0.36], twin side flywheels behind the spinning brass crank arms
// at x = +-0.403, front drive motor + V-belt, and an animated vibrating discharge grizzly chute.
import {mk, box, cyl, pipe, preview, repeat, join} from '../components.mjs';

export const block = 'CRUSHER';
export const label = 'Crusher';
export const tiers = 3;
export const budgetClass = 'common';

const mtag = (key) => ` | mat("${key}",color=(${preview(key).map((v) => +v.toFixed(5)).join(',')}))`;
const tiltX = (name, size, deg, at, mat) =>
  `${name} = box(${size.join(',')}) | rot(${deg},0,0) | move(${at.map((v) => +v.toFixed(5)).join(',')})${mtag(mat)}`;
const tiltY = (name, size, deg, at, mat) =>
  `${name} = box(${size.join(',')}) | rot(0,${deg},0) | move(${at.map((v) => +v.toFixed(5)).join(',')})${mtag(mat)}`;

// Side-aligned pipe along X axis for spoked flywheels.
const wheelRim = (name, r, inner, thick, at, mat, seg = 16) =>
  `${name} = pipe(${r},${inner},${thick},segs=${seg}) | rot(0,90,0) | move(${at.map((v) => +v.toFixed(5)).join(',')})${mtag(mat)}`;

export function body(t) {
  const p = mk[t];
  const seg = t === 2 ? 16 : 12;
  const hopperMat = t === 2 ? 'ivory' : 'steel';

  return join(
    // Heavy jaw-crusher main frame seated cleanly on the Look::Band plinth (z = -0.34..+0.24).
    box('frame', [0.56, 0.78, 0.58], [0, 0, -0.05], 'petrol', 0.025),
    box('frameCheekL', [0.06, 0.68, 0.50], [-0.285, 0.02, -0.04], p.metal, 0.015),
    box('frameCheekR', [0.06, 0.68, 0.50], [0.285, 0.02, -0.04], p.metal, 0.015),
    box('tierStripeF', [0.46, 0.025, 0.055], [0, -0.39, 0.16], p.signal, 0.005),
    box('tierStripeB', [0.46, 0.025, 0.055], [0, 0.39, 0.16], p.signal, 0.005),

    // Dark recessed jaw mouth floor + fixed front anvil jaw at (0, -0.25, 0.33); leaves Drive::Jaw clear at y = -0.08.
    box('mouthFloor', [0.42, 0.30, 0.02], [0, -0.16, 0.245], 'graphite'),
    box('fixedJaw', [0.36, 0.045, 0.17], [0, -0.26, 0.33], 'graphite', 0.006),

    // Flared four-wall ore-feed hopper around the jaw throat (flaring outward at top).
    tiltX('hopFront', [0.50, 0.04, 0.26], 21, [0, -0.35, 0.36], hopperMat),
    tiltX('hopBack', [0.50, 0.04, 0.26], -11, [0, 0.01, 0.36], hopperMat),
    tiltY('hopLeft', [0.04, 0.36, 0.26], -13, [-0.24, -0.16, 0.36], hopperMat),
    tiltY('hopRight', [0.04, 0.36, 0.26], 13, [0.24, -0.16, 0.36], hopperMat),

    // Rear eccentric bearing housing & shaft (z = 0.28, y = +0.16) carrying twin side flywheels at x = +-0.35.
    box('bearingHouse', [0.32, 0.26, 0.22], [0, 0.16, 0.28], 'petrol', 0.02),
    box('bearingCap', [0.34, 0.28, 0.04], [0, 0.16, 0.39], p.metal, 0.01),
    cyl('eccShaft', 0.036, 0.78, [0, 0.16, 0.28], 'steel', 10, 'x'),
    repeat(2, (s) => {
      const sx = s === 0 ? -0.35 : 0.35;
      return join(
        wheelRim('fwRim' + s, 0.255, 0.195, 0.064, [sx, 0.16, 0.28], 'graphite', seg),
        wheelRim('fwTrim' + s, 0.235, 0.210, 0.070, [sx, 0.16, 0.28], p.metal, seg),
        cyl('fwHub' + s, 0.085, 0.068, [sx, 0.16, 0.28], 'steel', 10, 'x'),
        box('fwSpokeV' + s, [0.036, 0.05, 0.41], [sx, 0.16, 0.28], 'steel'),
        box('fwSpokeH' + s, [0.036, 0.41, 0.05], [sx, 0.16, 0.28], 'steel'),
      );
    }),

    // Front-right electric drive motor + sloped rubber V-belt running from motor up to right flywheel.
    box('motorBody', [0.19, 0.24, 0.20], [0.37, -0.27, -0.22], 'graphite', 0.02),
    cyl('motorCan', 0.08, 0.22, [0.37, -0.27, -0.22], p.metal, 10, 'y'),
    tiltX('driveBelt', [0.032, 0.058, 0.66], -41, [0.43, -0.06, 0.03], 'rubber'),

    // Front discharge mouth opening frame (chute grizzly slides just below at z = -0.26).
    box('outMouth', [0.34, 0.025, 0.14], [0, -0.395, -0.15], 'graphite'),

    // Mk2+: Bolted steel hopper rim guard & reinforced cheek gussets.
    t >= 1
      ? join(
          box('hopCollarL', [0.05, 0.38, 0.04], [-0.275, -0.16, 0.465], p.metal, 0.008),
          box('hopCollarR', [0.05, 0.38, 0.04], [0.275, -0.16, 0.465], p.metal, 0.008),
          box('gussetL', [0.07, 0.18, 0.18], [-0.30, -0.24, -0.24], 'steel', 0.01),
          box('gussetB', [0.58, 0.06, 0.16], [0, 0.39, -0.24], 'steel', 0.01),
        )
      : '',

    // Mk3: Electrified induction torque coils + glowing tier_lamp load strips.
    t >= 2
      ? join(
          cyl('indCoilL', 0.065, 0.20, [-0.21, 0.28, 0.33], 'graphite', 10),
          cyl('indCoilR', 0.065, 0.20, [0.21, 0.28, 0.33], 'graphite', 10),
          pipe('indGlowL', 0.072, 0.055, 0.035, [-0.21, 0.28, 0.36], 'tier_lamp', 10),
          pipe('indGlowR', 0.072, 0.055, 0.035, [0.21, 0.28, 0.36], 'tier_lamp', 10),
          box('elecDeck', [0.31, 0.14, 0.035], [0, 0.28, 0.42], 'ivory', 0.01),
        )
      : '',
  );
}

export const parts = {
  // Vibrating crushed-ore discharge grizzly chute shaking forward/back at the front outlet.
  chute: {
    mesh(t) {
      const p = mk[t];
      return join(
        box('chuteBed', [0.32, 0.11, 0.045], [0, 0, 0], 'steel', 0.008),
        box('chuteRailL', [0.032, 0.12, 0.075], [-0.15, 0, 0.025], 'poppy', 0.005),
        box('chuteRailR', [0.032, 0.12, 0.075], [0.15, 0, 0.025], 'poppy', 0.005),
        box('chuteLip', [0.28, 0.024, 0.03], [0, -0.048, -0.012], p.metal, 0.004),
      );
    },
    motion: (t) => ({kind: 'slide', pivot: [0, -0.43, -0.26], axis: [0, 1, 0], amp: 0.022, rate: 16 + t * 5}),
  },
};
