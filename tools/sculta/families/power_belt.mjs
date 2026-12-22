// Power Belt Mk1-Mk4: folded conveyor rails matching belt.mjs plus a right-rail copper power tap.
// Origin at cell floor centre (Z up, +Y forward). Top terminal crown meets belt_power::TAP_Y = 0.84
// at TAP_X = 0.44 while keeping z = 0.62..0.78 clear for the dynamic grid-coloured ceramic collar.
import {box, cyl, join} from '../components.mjs';
import {shell, material, tierTop} from '../belt-components.mjs';

export const block = 'POWER_BELT';
export const label = 'Power Belt';
export const tiers = 4;
export const budgetClass = 'common';

const TAP_X = 0.44;

export function body(t) {
  const fold = [.025, .04, .055, .07][t];
  const profile = [[.42, 0], [.50, 0], [.50, .26 - fold], [.48, .26], [.42, .26]];
  const polygon = '[' + profile.map(p => '(' + p.join(',') + ')').join(',') + ']';
  const clampMat = t < 2 ? 'petrol' : 'ivory';
  const collarMat = t < 2 ? 'copper' : 'steel';
  return join(
    'right = extrude2d(' + polygon + ',-.5,.5) | rot(90,0,0) | ' + material(shell(t)) + ' | ' + tierTop,
    'left = right | mirror(x)',
    // Copper bus strips running along the right rail into the terminal clamp (left rail stays clear for Mk studs).
    box('busFront', [.04, .34, .028], [.45, .29, .274], 'copper', .004),
    box('busBack', [.04, .34, .028], [.45, -.29, .274], 'copper', .004),
    // Reinforced mounting clamp saddle hugging the right rail (clear of the [-0.42, 0.42] tread and items).
    box('clamp', [.11, .24, .16], [TAP_X, 0, .34], clampMat, .015),
    t >= 1 ? join(
      box('gussetF', [.095, .035, .09], [TAP_X, .132, .315], 'steel', .006),
      box('gussetB', [.095, .035, .09], [TAP_X, -.132, .315], 'steel', .006),
    ) : '',
    cyl('baseCollar', .052, .045, [TAP_X, 0, .4425], collarMat, 10),
    // Copper conduit post; radius 0.032 stays cleanly inside the dynamic grid collar (r = 0.06, z = 0.70..0.76).
    cyl('post', .032, .36, [TAP_X, 0, .61], 'copper', 10),
    t >= 2 ? join(
      cyl('shedLo', .050, .022, [TAP_X, 0, .51], 'graphite', 10),
      cyl('shedHi', .050, .022, [TAP_X, 0, .58], 'graphite', 10),
    ) : '',
    // Stepped copper terminal cap ending flush at TAP_Y = 0.84 where power wires attach.
    cyl('cap', .048, .045, [TAP_X, 0, .8025], 'copper', 10),
    cyl('capCrown', .034, .015, [TAP_X, 0, .8325], collarMat, 10),
    t >= 3 ? join(
      box('clampLamp', [.016, .14, .045], [.491, 0, .34], 'tier_lamp', .004),
      cyl('capBand', .052, .016, [TAP_X, 0, .8025], 'tier', 10),
    ) : '',
  );
}
