// Electric Miner Mk1-Mk5 (MINER): open rotary derrick with progressive Mk1 Foundry -> Mk5 Bloom
// motor housings. Keeps outer housing faces at +/-0.38 so near-camera Mk studs sit cleanly proud.
import {mk, box, cyl, pipe, join, repeat} from '../components.mjs';
import {derrickBase, minerParts} from '../miner-components.mjs';

export const block = 'MINER';
export const label = 'Miner Mk1';
export const tiers = 5;
export const budgetClass = 'common';

export function body(t) {
  const p = mk[t];
  const shellMat = t < 2 ? 'petrol' : 'ivory';
  const deckMat = t < 2 ? 'ivory' : 'petrol';
  const postMat = t < 2 ? 'petrol' : 'ivory';
  const corners = [[-.33, -.33], [.33, -.33], [-.33, .33], [.33, .33]];
  // Non-beacon roof corners (beacon sits at [+0.29, -0.29]).
  const crownCorners = [[-.28, .28], [-.28, -.28], [.28, .28]];
  return join(
    derrickBase(postMat, p.metal, t >= 1),
    // Tier-coloured collar and bevelled motor housing.
    box('collar', [.84, .84, .05], [0, 0, .165], 'tier', .025),
    box('housing', [.76, .76, .27], [0, 0, .325], shellMat, .045),
    box('roofDeck', [.70, .70, .03], [0, 0, .462], deckMat, .04),
    // Mk1+ corner trim caps on the motor housing (tucked below housing top 0.460 and proud at outer corners).
    corners.map(([x, y], i) => box('cap' + i, [.11, .11, .078], [x * 1.024, y * 1.024, .412], p.metal, .015)),
    t === 0 ? pipe('fanTrim', .242, .205, .018, [0, 0, .488], 'copper', 12) : '',
    // Mk2+: reinforced roof cross-braces avoiding the central rotor and [+0.29, -0.29] beacon.
    t >= 1 ? join(
      box('ribN', [.64, .055, .04], [0, .28, .485], 'steel', .01),
      box('ribW', [.055, .64, .04], [-.28, 0, .485], 'steel', .01),
    ) : '',
    // Mk3+: corner induction stator coils with glowing tier-lamp bands.
    t >= 2 ? corners.map(([x, y], i) => join(
      cyl('coil' + i, .052, .21, [x * 1.03, y * 1.03, .325], 'copper', 10),
      pipe('coilGlow' + i, .058, .044, .028, [x * 1.03, y * 1.03, .325], 'tier_lamp', 10),
    )) : '',
    // Mk4+: precision roof stabilizer cowls on the three non-beacon corners.
    t >= 3 ? crownCorners.map(([x, y], i) => join(
      box('fin' + i, [.16, .16, .08], [x, y, .51], t === 4 ? 'ivory' : 'petrol', .03),
      box('finAccent' + i, [.12, .12, .024], [x, y, .555], 'tier', .015),
    )) : '',
    // Mk5 Bloom: elevated ivory crown petals and luminous tier halo encircling the cooling rotor.
    t >= 4 ? join(
      pipe('bloomHalo', .26, .22, .028, [0, 0, .498], 'tier_lamp', 16),
      crownCorners.map(([x, y], i) => box('petal' + i, [.12, .12, .07], [x * 1.04, y * 1.04, .585], 'ivory', .025)),
    ) : '',
  );
}

export const parts = minerParts(t => mk[t].metal, t => t < 2 ? 'copper' : 'steel');
