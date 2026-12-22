// Burner Miner (COAL_MINER): fuel-burning foundry drill rig with framed firebox windows,
// side fuel hopper and cylindrical iron smokestack ending at [-0.26, +0.26, +0.95] (chimney_mouth).
import {box, cyl, pipe, join, repeat} from '../components.mjs';
import {derrickBase, minerParts} from '../miner-components.mjs';

export const block = 'COAL_MINER';
export const label = 'Burner Miner';
export const tiers = 1;
export const budgetClass = 'common';

export function body() {
  return join(
    derrickBase('petrol', 'copper', false),
    // Dark soot/iron foundry collar and riveted petrol + firebrick furnace housing.
    box('collar', [.84, .84, .05], [0, 0, .165], 'graphite', .02),
    box('housing', [.76, .76, .27], [0, 0, .325], 'petrol', .045),
    box('furnaceCore', [.42, .77, .17], [0, 0, .31], 'firebrick', .015),
    // Copper lintel frames above and below the live firebox windows (y = +/-0.392, z = 0.255..0.365).
    repeat(2, i => {
      const y = i ? .385 : -.385;
      return join(
        box('lintelTop' + i, [.34, .024, .024], [0, y, .392], 'copper', .004),
        box('lintelBot' + i, [.34, .024, .024], [0, y, .228], 'copper', .004),
      );
    }),
    // Copper boiler straps wrapping the furnace sides.
    repeat(2, i => box('strap' + i, [.79, .065, .24], [0, i ? .25 : -.25, .325], 'copper', .012)),
    // Top foundry cap deck and copper fuel hopper on the [+0.24, +0.24] corner.
    box('roofPlate', [.68, .68, .03], [0, 0, .462], 'ivory', .04),
    box('hopperBase', [.18, .18, .09], [.26, .26, .515], 'petrol', .02),
    box('hopperLip', [.22, .22, .03], [.26, .26, .565], 'copper', .015),
    // Tall cylindrical iron smokestack aligned with miner_model::chimney_mouth ([-0.26, +0.26, +0.95]).
    cyl('stackBase', .105, .05, [-.26, .26, .485], 'graphite', 12),
    cyl('stack', .078, .42, [-.26, .26, .70], 'petrol', 12),
    cyl('stackRing', .090, .03, [-.26, .26, .78], 'copper', 12),
    pipe('stackCrown', .108, .072, .05, [-.26, .26, .925], 'graphite', 12),
  );
}

export const parts = minerParts(() => 'copper', () => 'copper');

export function anchors() {
  return [{kind: 'smoke', at: [-.26, .26, .95], size: .4}];
}
