// Blast Furnace Mk1-Mk5 (2x2x3, game x/z in +-1, y in -1.5..+1.5): TekBloom cast-house base over the
// banded plinth, cylindrical hearth & tapered stack, copper bustle main with 4 tuyere goosenecks,
// inclined skip bridge aligned with furnace_view::draw_blast, rear Cowper hot-blast stove, twin
// bleeder uptakes, and a spinning upper-deck pressure governor wheel.
import {mk, box, cyl, pipe, preview, repeat, join} from '../components.mjs';

export const block = 'BLAST_FURNACE';
export const label = 'Blast Furnace';
export const tiers = 5;
export const budgetClass = 'common';

const mtag = (key) => ` | mat("${key}",color=(${preview(key).map((v) => +v.toFixed(5)).join(',')}))`;
const rotX = (name, shape, deg, at, mat) =>
  `${name} = ${shape} | rot(${deg},0,0) | move(${at.map((v) => +v.toFixed(5)).join(',')})${mtag(mat)}`;

// Sculta cone helper (bottom radius r0, top radius r1, height h, centered at at).
const frustum = (name, r0, r1, h, at, mat, seg = 16) =>
  `${name} = cone(${r0},${r1},${h},segs=${seg}) | move(${at.map((v) => +v.toFixed(5)).join(',')})${mtag(mat)}`;

export function body(t) {
  const p = mk[t];
  const seg = 12;
  const trim = t === 4 ? 'ivory' : p.metal;
  const shell = t === 4 ? 'ivory' : 'petrol';
  const corners = [
    [-0.55, 0.55],
    [0.55, 0.55],
    [-0.55, -0.55],
    [0.55, -0.55],
  ];

  return join(
    // Cast-house base resting cleanly atop the Look::Band plinth (z = -1.30..-0.80) with recessed front tap bay.
    box('casthouse', [1.78, 1.78, 0.50], [0, 0, -1.05], 'petrol', 0.04),
    box('casthouseDeck', [1.84, 1.84, 0.07], [0, 0, -0.81], 'steel', 0.02),
    // Front cast-house runner side kerbs flanking the live molten pig-iron stream at (x=0, y=-0.88, z=-0.77).
    box('runnerL', [0.06, 0.28, 0.10], [-0.11, -0.85, -0.77], 'graphite'),
    box('runnerR', [0.06, 0.28, 0.10], [0.11, -0.85, -0.77], 'graphite'),
    // Front tap-hole archway framing the glowing tap port at (0, -0.75, -0.62); lintel overhangs jambs by 0.01.
    box('tapLintel', [0.48, 0.14, 0.08], [0, -0.74, -0.50], p.metal, 0.015),
    box('tapJambL', [0.08, 0.12, 0.24], [-0.19, -0.74, -0.65], 'graphite'),
    box('tapJambR', [0.08, 0.12, 0.24], [0.19, -0.74, -0.65], 'graphite'),
    // Front-right corner beacon shelf underneath Look::Lamp at (0.84, -0.84, -0.74).
    box('lampShelf', [0.20, 0.20, 0.05], [0.84, -0.84, -0.81], 'graphite'),

    // Cylindrical firebrick hearth (r = 0.70, z = -0.80..-0.30) leaving the 4 tuyere peep-ports at (+-0.55, +-0.55, -0.58) visible.
    cyl('hearth', 0.70, 0.50, [0, 0, -0.55], 'firebrick', seg),
    cyl('hearthRing', 0.74, 0.07, [0, 0, -0.73], 'graphite', seg),
    // Bustle main ring (z = -0.22) + 4 tuyere downcomer goosenecks meeting the peep-ports.
    cyl('bustle', 0.82, 0.17, [0, 0, -0.22], p.metal, seg),
    cyl('bustleStripe', 0.835, 0.05, [0, 0, -0.22], p.signal, seg),
    repeat(4, (i) => {
      const [cx, cy] = corners[i];
      return join(
        cyl('tuyere' + i, 0.055, 0.28, [cx, cy, -0.41], p.metal, 8),
        box('tuyereCollar' + i, [0.12, 0.12, 0.05], [cx, cy, -0.52], 'graphite'),
      );
    }),

    // Tapered refractory stack (z = -0.14..+1.00) with bolted steel/petrol armor shell bands.
    frustum('stack', 0.72, 0.45, 1.14, [0, 0, 0.43], 'firebrick', seg),
    cyl('bandLow', 0.70, 0.06, [0, 0, 0.06], shell, seg),
    cyl('bandMid', 0.61, 0.06, [0, 0, 0.46], p.metal, seg),
    cyl('bandTop', 0.52, 0.06, [0, 0, 0.84], shell, seg),

    // Charging crown deck (z = 1.00..1.10) + open throat collar framing the live double-bell at (0, 0, 1.13..1.31).
    box('topDeck', [1.22, 1.22, 0.10], [0, 0, 1.05], 'petrol', 0.04),
    box('topDeckTrim', [1.26, 1.26, 0.035], [0, 0, 1.105], p.signal),
    pipe('throatCup', 0.28, 0.22, 0.18, [0, 0, 1.19], 'graphite', seg),
    pipe('throatLip', 0.30, 0.24, 0.04, [0, 0, 1.27], trim, seg),

    // Twin rear gas uptakes & bleeder stacks (right uptake smokes at [0.42, 0.42, 1.60]).
    cyl('uptakeL', 0.075, 0.42, [-0.42, 0.42, 1.31], 'steel', 8),
    cyl('uptakeR', 0.075, 0.42, [0.42, 0.42, 1.31], 'steel', 8),
    pipe('bleederL', 0.105, 0.065, 0.07, [-0.42, 0.42, 1.54], 'graphite', 8),
    pipe('bleederR', 0.105, 0.065, 0.07, [0.42, 0.42, 1.54], 'graphite', 8),

    // Inclined skip-hoist bridge aligned to furnace_view::draw_blast (pitch -0.32 rad = -18.3346 deg in Sculta X).
    rotX('skipRailL', 'box(0.045,0.08,1.96)', -18.3346, [-0.64, -0.565, 0.15], 'steel'),
    rotX('skipRailR', 'box(0.045,0.08,1.96)', -18.3346, [-0.46, -0.565, 0.15], 'steel'),
    rotX('skipDeck', 'box(0.16,0.04,1.92)', -18.3346, [-0.55, -0.565, 0.15], 'petrol'),
    // Skip headframe cross-bar at top of bridge.
    box('skipHead', [0.28, 0.14, 0.08], [-0.55, -0.26, 1.07], trim),

    // Rear-left Cowper hot-blast stove tower (at [-0.75, +0.75]) + domed cap + hot-blast connecting duct.
    cyl('cowperBody', 0.21, 1.58, [-0.75, 0.75, 0.0], 'firebrick', 10),
    frustum('cowperDome', 0.21, 0.07, 0.26, [-0.75, 0.75, 0.92], p.metal, 10),
    cyl('cowperRing0', 0.225, 0.05, [-0.75, 0.75, -0.45], 'petrol', 10),
    cyl('cowperRing1', 0.225, 0.05, [-0.75, 0.75, 0.20], 'petrol', 10),
    cyl('cowperRing2', 0.225, 0.05, [-0.75, 0.75, 0.76], p.signal, 10),
    // Hot-blast duct linking Cowper stove down into the bustle main.
    box('hotDuct', [0.16, 0.24, 0.14], [-0.66, 0.60, -0.22], 'copper'),

    // Mk2+: Reinforced vertical buckstay ribs around the furnace stack.
    t >= 1
      ? repeat(4, (i) => {
          const ang = (i * 90 + 45) * (Math.PI / 180);
          const rx = Math.cos(ang) * 0.62;
          const ry = Math.sin(ang) * 0.62;
          return box('rib' + i, [0.065, 0.065, 0.96], [rx, ry, 0.42], p.metal);
        })
      : '',

    // Mk3+: Electrified pre-heater induction coils on the right flank + glowing tier_lamp collars.
    t >= 2
      ? join(
          cyl('preheatCoil', 0.16, 1.10, [0.75, 0.75, -0.18], 'graphite', 10),
          repeat(3, (i) => cyl('preheatBand' + i, 0.175, 0.04, [0.75, 0.75, -0.52 + i * 0.34], 'tier_lamp', 10)),
          cyl('preheatCap', 0.17, 0.10, [0.75, 0.75, 0.42], trim, 10),
        )
      : '',

    // Mk4+: Precision upper-deck corner stanchions & cooling radiator fins (bottom 1.105 clears topDeckTrim 1.0875).
    t >= 3
      ? join(
          box('deckFinL', [0.05, 0.72, 0.16], [-0.59, 0.0, 1.185], 'petrol'),
          box('deckFinR', [0.05, 0.72, 0.16], [0.59, 0.0, 1.185], 'petrol'),
          box('precBar', [0.68, 0.07, 0.07], [0.10, -0.57, 1.16], trim),
        )
      : '',

    // Mk5: Bloom ivory crown collar and glowing induction halo around the charging throat.
    t === 4
      ? join(
          pipe('bloomHalo', 0.40, 0.33, 0.07, [0, 0, 1.16], 'tier_lamp', 12),
          repeat(4, (i) => {
            const ang = i * 90;
            return `petal${i} = box(0.24,0.06,0.14) | move(0,0.48,1.19) | rot(0,0,${ang})${mtag('ivory')}`;
          }),
        )
      : '',
  );
}

export const parts = {
  // Spinning hot-blast pressure governor wheel mounted on the front-right upper deck.
  governor: {
    mesh(t) {
      const p = mk[t];
      return join(
        cyl('govStem', 0.032, 0.06, [0, 0, -0.01], p.metal, 10),
        pipe('govRim', 0.145, 0.115, 0.036, [0, 0, 0.02], 'poppy', 12),
        box('govSpokeA', [0.24, 0.026, 0.028], [0, 0, 0.02], p.metal, 0.004),
        box('govSpokeB', [0.026, 0.24, 0.028], [0, 0, 0.02], p.metal, 0.004),
        cyl('govCap', 0.048, 0.05, [0, 0, 0.025], t >= 2 ? 'tier_lamp' : 'copper', 10),
      );
    },
    motion: (t) => ({kind: 'spin', pivot: [0.42, -0.42, 1.15], rate: 1.5 + t * 0.55}),
  },
};

// Right bleeder stack mouth (Sculta [0.42, 0.42, 1.60] -> game [0.42, 1.60, -0.42]).
export function anchors() {
  return [{kind: 'smoke', at: [0.42, 0.42, 1.60], size: 0.5}];
}
