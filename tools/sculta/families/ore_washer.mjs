// Ore Washer Mk1-Mk3 (1x1x1 ported: Back In, Front Out, Right Side tailings, Left Water pipe):
// TekBloom hydro-scrubber tank recessed cleanly inside +-0.38 so all 4 ports seat flush,
// shimmering wash-water basin, left copper/blue water riser into an overhead rinse arch, and
// a spinning central poppy-vaned hydro-impeller wash rotor.
import {mk, box, cyl, pipe, repeat, join} from '../components.mjs';

export const block = 'WASHER';
export const label = 'Ore Washer';
export const tiers = 3;
export const budgetClass = 'common';

export function body(t) {
  const p = mk[t];
  const seg = t === 2 ? 16 : 12;
  const trim = t === 2 ? 'ivory' : p.metal;

  return join(
    // Settling basin seated on Look::Band plinth (z = -0.38..+0.02), recessed inside +-0.38 for all 4 ports.
    box('tank', [0.76, 0.76, 0.40], [0, 0, -0.18], 'petrol', 0.03),
    box('tankRim', [0.80, 0.80, 0.045], [0, 0, 0.03], 'steel', 0.015),
    // Recessed open water pool surface inside the settling tank (basinLip bottom 0.020 clears pool bottom 0.0325).
    cyl('waterPool', 0.30, 0.025, [0, 0, 0.045], 'glass', seg),
    pipe('basinLip', 0.33, 0.28, 0.09, [0, 0, 0.065], 'petrol', seg),
    pipe('tierCollar', 0.345, 0.315, 0.04, [0, 0, 0.08], p.signal, seg),

    // Twin open wash-hood arch pillars leaving the spinning wash impeller visible from all four sides.
    box('pillarF', [0.10, 0.08, 0.36], [0, -0.34, 0.23], trim, 0.012),
    box('pillarB', [0.10, 0.08, 0.36], [0, 0.34, 0.23], trim, 0.012),
    box('archBridge', [0.14, 0.78, 0.06], [0, 0, 0.42], 'petrol', 0.018),
    box('archCap', [0.36, 0.36, 0.045], [0, 0, 0.445], 'steel', 0.015),

    // Left water riser climbing from the Left water inlet (-X) up into the overhead rinse spray manifold.
    cyl('waterRiser', 0.055, 0.48, [-0.36, 0, 0.18], 'port_in', 10),
    pipe('riserFlangeL', 0.072, 0.048, 0.035, [-0.36, 0, -0.02], 'copper', 10),
    pipe('riserFlangeH', 0.072, 0.048, 0.035, [-0.36, 0, 0.37], 'copper', 10),
    cyl('sprayHeader', 0.042, 0.62, [-0.05, 0, 0.40], 'port_in', 10, 'x'),
    cyl('sprayNozzleL', 0.028, 0.07, [-0.14, 0, 0.35], 'copper', 8),
    cyl('sprayNozzleR', 0.028, 0.07, [0.14, 0, 0.35], 'copper', 8),

    // Lamp pedestal under Look::Lamp at Sculta [0.33, -0.28, 0.34].
    cyl('lampPost', 0.04, 0.26, [0.33, -0.28, 0.16], 'graphite', 8),

    // Mk2+: Reinforced side splash shields & copper rinse bypass pipe.
    t >= 1
      ? join(
          box('baffleFL', [0.06, 0.20, 0.24], [-0.28, -0.28, 0.17], 'ivory', 0.01),
          box('baffleBL', [0.06, 0.20, 0.24], [-0.28, 0.28, 0.17], 'ivory', 0.01),
          box('baffleBR', [0.06, 0.20, 0.24], [0.28, 0.28, 0.17], 'ivory', 0.01),
          cyl('bypassR', 0.035, 0.32, [0.34, 0.16, 0.22], 'copper', 8),
        )
      : '',

    // Mk3: Electrified hydro-cyclone ring with glowing tier_lamp water sensors perched on the left baffles.
    t >= 2
      ? join(
          pipe('cycloneGlow', 0.355, 0.32, 0.045, [0, 0, 0.25], 'tier_lamp', seg),
          repeat(2, (i) => cyl('sensorPod' + i, 0.052, 0.10, [-0.28, (i * 2 - 1) * 0.28, 0.33], 'ivory', 10)),
        )
      : '',
  );
}

export const parts = {
  // Central vertical rotary hydro-scrubber impeller churning ore in the open water basin.
  rotor: {
    mesh(t) {
      const p = mk[t];
      const r = 0.23 + t * 0.01;
      return join(
        cyl('shaft', 0.042, 0.26, [0, 0, 0.04], 'steel', 10),
        pipe('drumRing', r, r - 0.032, 0.09, [0, 0, 0.02], p.metal, 12),
        box('vaneA', [r * 1.9, 0.03, 0.11], [0, 0, 0.02], 'poppy', 0.004),
        box('vaneB', [0.03, r * 1.9, 0.11], [0, 0, 0.02], 'poppy', 0.004),
        cyl('hubCap', 0.068, 0.05, [0, 0, 0.11], t === 2 ? 'tier_lamp' : 'copper', 10),
      );
    },
    motion: (t) => ({kind: 'spin', pivot: [0, 0, 0.15], rate: 3.0 + t * 1.3}),
  },
};
