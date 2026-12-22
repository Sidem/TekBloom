// Bed (BED): sculpted 2x1x1 expedition bed (ground-centre origin, Sculta +Y = game -Z toward headboard).
// Reused by placed beds (rest/bed_view.rs, scaling Z by 0.5 for legacy 1x1 beds) and item models (fixtures.rs).
import {box, cyl, join, repeat} from '../components.mjs';

export const block = 'BED';
export const label = 'Bed';
export const tiers = 1;
export const budgetClass = 'common';

export function body() {
  return join(
    // Four dark petrol timber corner posts (tall headboard posts at y = +0.89, foot posts at y = -0.89) + copper finials.
    repeat(2, i => {
      const x = i ? .40 : -.40;
      return join(
        box('headPost' + i, [.09, .09, .95], [x, .89, .475], 'petrol', .015),
        cyl('headFinial' + i, .056, .055, [x, .89, .975], 'copper', 10),
        box('footPost' + i, [.09, .09, .60], [x, -.89, .30], 'petrol', .015),
        cyl('footFinial' + i, .054, .048, [x, -.89, .622], 'copper', 10),
      );
    }),
    // Bedframe side rails and slatted base deck.
    repeat(2, i => box('rail' + i, [.06, 1.78, .15], [i ? .40 : -.40, 0, .22], 'petrol', .012)),
    box('slats', [.78, 1.72, .08], [0, 0, .21], 'graphite', .01),
    // Sculpted headboard and footboard panels + top rails.
    box('headPanel', [.74, .055, .64], [0, .89, .54], 'ivory', .012),
    box('headRail', [.84, .085, .08], [0, .89, .90], 'petrol', .016),
    box('headFoot', [.76, .07, .14], [0, .89, .22], 'petrol', .012),
    box('footPanel', [.74, .055, .32], [0, -.89, .36], 'ivory', .012),
    box('footRail', [.84, .085, .07], [0, -.89, .54], 'petrol', .016),
    // Plush cream wool mattress (top at z = +0.46).
    box('mattress', [.78, 1.72, .20], [0, 0, .36], 'ivory', .03),
    // Gently angled linen pillow resting against the headboard.
    'pillow = box(.64,.34,.13) | bevel(vertical,.04) | rot(-10,0,0) | move(0,.63,.51) | mat("ivory",color=(0.98431,0.94902,0.86275))',
    // Warm firebrick expedition quilt draping slightly over the mattress (stops cleanly ahead of mattress foot end -0.86).
    box('quilt', [.83, 1.21, .14], [0, -.235, .425], 'firebrick', .03),
    box('cuff', [.84, .18, .075], [0, .34, .475], 'ivory', .02),
  );
}
