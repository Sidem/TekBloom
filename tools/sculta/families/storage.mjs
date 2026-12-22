// Storage Box Mk1-Mk5 (STORAGE): TekBloom industrial supply crate -> modular Bloom vault.
// Cell-centre origin (Z up). Lid deck stays flush at z = +0.50 with an uncluttered 0.70x0.70 center
// for stackability and the dynamic lid label (box_label.rs); base plinth stays <= 0.92 wide at
// z = -0.43 so near-camera Mk studs (tier_mark.rs) sit cleanly proud.
import {mk, box, join, repeat} from '../components.mjs';

export const block = 'STORAGE';
export const label = 'Storage Box';
export const tiers = 5;
export const budgetClass = 'common';

export function body(t) {
  const p = mk[t];
  const bodyMat = t < 2 || t === 4 ? 'ivory' : 'petrol';
  const postMat = t < 2 || t === 4 ? 'petrol' : 'ivory';
  const lidMat = t < 2 || t === 4 ? 'ivory' : 'petrol';
  const rimMat = t < 2 ? 'petrol' : t < 4 ? 'ivory' : 'petrol';
  const fitMat = t === 3 ? 'steel' : p.metal;
  const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
  return join(
    // Recessed graphite base skid plinth (z = -0.50..-0.38, width 0.90 <= 0.92 for Mk studs).
    box('skid', [.90, .90, .12], [0, 0, -.44], 'graphite', .03),
    // Tier trim collar (copper on Mk1 Foundry, runtime tier colour on Mk2-Mk5).
    box('collar', [.93, .93, .05], [0, 0, -.355], t === 0 ? 'copper' : 'tier', .03),
    // Recessed main container body (z = -0.33..+0.30).
    box('crate', [.86, .86, .63], [0, 0, -.015], bodyMat, .04),
    // Four structural corner angle posts wrapping the crate body.
    corners.map(([sx, sy], i) => join(
      box('post' + i, [.10, .10, .61], [sx * .415, sy * .415, -.015], postMat, .018),
      // Mk4+ vertical glowing tier-lamp inlay strips tucked along the corner posts.
      t >= 3 ? box('postLamp' + i, [.03, .03, t === 4 ? .44 : .26], [sx * .458, sy * .458, -.015], 'tier_lamp', .005) : '',
    )),
    // Side carry handles on +/-X.
    repeat(2, i => box('handle' + i, [.045, .28, .065], [(i ? 1 : -1) * .45, 0, -.02], fitMat, .01)),
    // Front/back latch clasps with dark lock escutcheons on +/-Y.
    repeat(2, i => {
      const sy = i ? 1 : -1;
      return join(
        box('latch' + i, [.17, .045, .15], [0, sy * .460, .23], fitMat, .01),
        box('lock' + i, [.055, .016, .055], [0, sy * .485, .22], 'graphite', .004),
      );
    }),
    // Mk2+: horizontal reinforced steel belly strap wrapping the crate.
    t >= 1 ? box('bellyStrap', [.90, .90, .055], [0, 0, -.04], 'steel', .03) : '',
    // Mk3+: vertical panel ribs on all four sides and glowing latch shoulder indicators.
    t >= 2 ? join(
      repeat(2, i => {
        const s = i ? .22 : -.22;
        return join(
          box('ribX' + i, [.885, .04, .54], [0, s, -.015], fitMat, .008),
          box('ribY' + i, [.04, .885, .54], [s, 0, -.015], fitMat, .008),
        );
      }),
      repeat(2, i => box('rimLamp' + i, [.24, .018, .032], [0, (i ? 1 : -1) * .476, .34], 'tier_lamp', .004)),
    ) : '',
    // Overhanging bevelled lid rim (z = +0.30..+0.38) and flat deck flush at z = +0.50.
    box('lidRim', [.95, .95, .08], [0, 0, .34], rimMat, .045),
    box('lidDeck', [.90, .90, .12], [0, 0, .44], lidMat, .04),
    // Four corner lid bumpers wrapping the outer rim corners cleanly between lidDeck bottom (0.38) and flush top (0.50).
    corners.map(([sx, sy], i) => box('cap' + i, [.12, .12, .104], [sx * .414, sy * .414, .440], t === 4 ? 'tier' : fitMat, .018)),
  );
}
