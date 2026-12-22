// Power Cable (CABLE): compact copper-and-petrol junction hub plus modular conduit arms along
// connected faces; live grid colour sits on a procedural collar ring around the hub (cable.rs).
import {box, cyl, join} from '../components.mjs';

export const block = 'CABLE';
export const label = 'Power Cable';
export const tiers = 1;
export const budgetClass = 'common';

export function body() {
  return join(
    box('hub', [.17, .17, .17], [0, 0, 0], 'petrol', .035),
    box('trimX', [.185, .10, .10], [0, 0, 0], 'copper', .015),
    box('trimY', [.10, .185, .10], [0, 0, 0], 'copper', .015),
    box('trimZ', [.10, .10, .185], [0, 0, 0], 'copper', .015),
  );
}

// Half-cell conduit arm extending along +Z (game +Y) from the hub to the cell face (+0.50).
function arm() {
  return join(
    cyl('conduit', .036, .42, [0, 0, .28], 'copper', 8),
    cyl('ferrule', .048, .055, [0, 0, .12], 'graphite', 8),
  );
}

export const variants = {arm};
