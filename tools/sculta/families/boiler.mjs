// Boiler (2x2x2, 1 tier): TekBloom firebrick hearth & locomotive horizontal pressure drum.
// Aligns with Look::Band (z = -1.0..-0.80), Look::Fire firebox door (Sculta [0, -0.91, -0.45]),
// Look::Lamp (Sculta [0.85, -0.92, -0.72]), steam_view coal chutes, water/steam fittings, and
// front water sight-glass gauge (Sculta [0.72, -0.59, 0.25]).
import {box, cyl, pipe, preview, repeat, join} from '../components.mjs';

export const block = 'BOILER';
export const label = 'Boiler';
export const tiers = 1;
export const budgetClass = 'common';

const mtag = (key) => ` | mat("${key}",color=(${preview(key).map((v) => +v.toFixed(5)).join(',')}))`;
const drumHoop = (name, r, inner, thick, x, mat, seg = 16) =>
  `${name} = pipe(${r},${inner},${thick},segs=${seg}) | rot(0,90,0) | move(${x},0.1,0.35)${mtag(mat)}`;

export function body() {
  return join(
    // Firebrick furnace hearth resting on Look::Band plinth (z = -0.80..-0.10), flush with coal chutes & water ports.
    box('hearth', [1.78, 1.78, 0.70], [0, 0, -0.45], 'firebrick', 0.03),
    // Four petrol cast-iron corner piers bracing the masonry hearth (clear of hearth bottom -0.80 and hearthCap -0.125).
    repeat(4, (i) => {
      const sx = i & 1 ? 0.85 : -0.85;
      const sy = i & 2 ? 0.85 : -0.85;
      return box('pier' + i, [0.14, 0.14, 0.665], [sx, sy, -0.4575], 'petrol', 0.015);
    }),
    // Cast-iron & copper firebox lintel framing the live Look::Fire door at Sculta (0, -0.91, -0.45).
    box('doorLintel', [0.94, 0.10, 0.10], [0, -0.895, -0.21], 'copper', 0.015),
    box('doorSill', [0.94, 0.10, 0.08], [0, -0.89, -0.69], 'graphite', 0.015),
    box('doorJambL', [0.09, 0.08, 0.42], [-0.44, -0.89, -0.45], 'graphite', 0.01),
    box('doorJambR', [0.09, 0.08, 0.42], [0.44, -0.89, -0.45], 'graphite', 0.01),
    // Hearth crown coping plate & twin ivory saddle cradles carrying the cylindrical pressure drum.
    box('hearthCap', [1.84, 1.84, 0.07], [0, 0, -0.09], 'steel', 0.02),
    box('saddleL', [0.22, 1.18, 0.24], [-0.56, 0.10, 0.04], 'ivory', 0.02),
    box('saddleR', [0.22, 1.18, 0.24], [0.56, 0.10, 0.04], 'ivory', 0.02),

    // Horizontal cylindrical petrol boiler drum centered at (0, +0.10, 0.35), r = 0.62 (front at y = -0.52 clears gauge at -0.59).
    cyl('drum', 0.62, 1.66, [0, 0.10, 0.35], 'petrol', 16, 'x'),
    cyl('drumCapL', 0.56, 0.08, [-0.86, 0.10, 0.35], 'steel', 16, 'x'),
    cyl('drumCapR', 0.56, 0.08, [0.86, 0.10, 0.35], 'steel', 16, 'x'),
    // Four circular boiler pressure hoops banded around the drum.
    repeat(4, (i) => drumHoop('hoop' + i, 0.648, 0.605, 0.055, -0.60 + i * 0.40, i === 1 || i === 2 ? 'copper' : 'steel')),
    // Front bolted inspection manway plate on the drum end.
    cyl('manwayL', 0.26, 0.05, [-0.905, 0.10, 0.35], 'copper', 12, 'x'),
    cyl('manwayR', 0.26, 0.05, [0.905, 0.10, 0.35], 'copper', 12, 'x'),

    // Raised steam dome on top-right of the drum (x = +0.30) topped by the spinning pressure-relief wheel.
    cyl('steamDome', 0.24, 0.28, [0.30, 0.02, 1.00], 'steel', 14),
    cyl('domeCap', 0.26, 0.06, [0.30, 0.02, 1.13], 'copper', 14),

    // Tall tapered smokestack on top-left (x = -0.55, y = +0.20, mouth at z = 1.58).
    box('stackBase', [0.36, 0.36, 0.14], [-0.55, 0.20, 0.96], 'petrol', 0.02),
    `stackPipe = cone(0.16,0.125,0.56,segs=12) | move(-0.55,0.20,1.28)${mtag('graphite')}`,
    pipe('stackCrown', 0.165, 0.115, 0.06, [-0.55, 0.20, 1.55], 'copper', 12),
  );
}

export const parts = {
  // Spinning safety-valve pressure governor wheel atop the steam dome while boiling.
  valve: {
    mesh() {
      return join(
        cyl('stem', 0.036, 0.09, [0, 0, -0.02], 'copper', 10),
        pipe('rim', 0.16, 0.125, 0.038, [0, 0, 0.03], 'poppy', 12),
        box('spokeA', [0.26, 0.028, 0.028], [0, 0, 0.03], 'steel', 0.004),
        box('spokeB', [0.028, 0.26, 0.028], [0, 0, 0.03], 'steel', 0.004),
        cyl('cap', 0.052, 0.05, [0, 0, 0.038], 'copper', 10),
      );
    },
    motion: () => ({kind: 'spin', pivot: [0.30, 0.02, 1.19], rate: 2.4}),
  },
};

// Smokestack mouth (Sculta [-0.55, 0.20, 1.58] -> game [-0.55, 1.58, -0.20]).
export function anchors() {
  return [{kind: 'smoke', at: [-0.55, 0.20, 1.58], size: 0.8}];
}
