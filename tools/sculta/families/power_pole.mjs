// Power Pole Mk1-Mk4 (POLE): 2-block-tall TekBloom utility mast (z = -0.50..+1.575, cell-centre origin).
// Wire seats sit at x = +/-0.28, top at z = +1.575 (pole_hang.rs). Keeps post radius <= 0.056 around
// z = -0.08 (near Mk collars) and z = +1.22 (dynamic grid-colour ring), and crossarm width = 0.72 so
// dynamic grid-colour end caps at x = +/-0.367 sit cleanly flush.
import {mk, box, cyl, pipe, join, repeat} from '../components.mjs';

export const block = 'POLE';
export const label = 'Power Pole';
export const tiers = 4;
export const budgetClass = 'common';

const INSULATOR_X = 0.28;

function poleMesh(t, standing) {
  const p = mk[t];
  const postMat = t < 2 ? 'petrol' : 'ivory';
  const armMat = t < 2 ? 'petrol' : 'ivory';
  const accentMat = t === 0 ? 'copper' : 'tier';
  return join(
    // Ground plinth (omitted on wall-mounted poles so the wall bracket takes over cleanly).
    standing ? join(
      box('foot', [t === 3 ? .42 : .38, t === 3 ? .42 : .38, t === 3 ? .11 : .15], [0, 0, t === 3 ? -.395 : -.425], 'graphite', .04),
      box('footCap', [.28, .28, .055], [0, 0, -.325], postMat, .03),
      t >= 3 ? box('subBase', [.46, .46, .06], [0, 0, -.47], 'petrol', .04) : '',
    ) : cyl('postCapBot', .066, .04, [0, 0, -.44], 'graphite', 10),
    // Stepped cylindrical mast (r <= 0.056 at z = -0.08 and r = 0.048 at z = +1.22 for collars & grid ring).
    cyl('postLo', .056, .84, [0, 0, -.02], 'steel', 10),
    cyl('postStep', .068, .05, [0, 0, .40], postMat, 10),
    cyl('postHi', .048, .96, [0, 0, .88], postMat, 10),
    // Tier accent sleeve low on the mast.
    cyl('tierBand', .078, .11, [0, 0, -.25], accentMat, 10),
    // Mk3+: luminous telemetry collar rings mid-mast (well clear of Mk collars at -0.08 and grid ring at 1.22).
    t >= 2 ? pipe('glowCollar', .068, .048, .045, [0, 0, .62], 'tier_lamp', 10) : '',
    t >= 3 ? pipe('glowCollarHi', .068, .048, .04, [0, 0, .74], 'tier_lamp', 10) : '',
    // Crossarm at z = +1.34 (width 0.72 so dynamic grid caps at x = +/-0.367 sit flush).
    box('crossarm', [.72, .11, .08], [0, 0, 1.34], armMat, .015),
    box('armHub', [.16, .14, .11], [0, 0, 1.34], 'graphite', .02),
    // Mk2+: reinforced steel gussets under the crossarm.
    t >= 1 ? repeat(2, i => box('gusset' + i, [.16, .065, .07], [i ? .14 : -.14, 0, 1.275], 'steel', .012)) : '',
    // Mk4 Substation: upper precision bus bridge and twin corner trim fins.
    t >= 3 ? join(
      box('subCrown', [.42, .06, .045], [0, 0, 1.40], 'steel', .01),
      repeat(2, i => box('subFin' + i, [.06, .13, .11], [i ? .28 : -.28, 0, 1.34], 'tier', .01)),
    ) : '',
    // Twin ceramic-and-glass insulator stacks with copper wire-seat caps at z = +1.55 (top at +1.575).
    repeat(2, i => {
      const x = i ? INSULATOR_X : -INSULATOR_X;
      return join(
        cyl('insCore' + i, .040, .17, [x, 0, 1.445], 'glass', 10),
        cyl('shedLo' + i, .072, .034, [x, 0, 1.41], 'ivory', 10),
        cyl('shedHi' + i, .072, .034, [x, 0, 1.48], 'ivory', 10),
        cyl('cap' + i, .044, .05, [x, 0, 1.55], 'copper', 10),
      );
    }),
  );
}

// Wall-mounting bracket pointing toward +X (rotated by yaw for all four wall sides).
function bracket(t) {
  const mat = t < 2 ? 'petrol' : 'ivory';
  return join(
    box('wallPlate', [.08, .24, 1.30], [.46, 0, .40], mat, .018),
    box('strutLo', [.38, .072, .072], [.25, 0, -.12], 'steel', .012),
    box('strutHi', [.38, .072, .072], [.25, 0, .85], 'steel', .012),
    cyl('clampLo', .068, .085, [0, 0, -.12], 'graphite', 10),
    cyl('clampHi', .068, .085, [0, 0, .85], 'graphite', 10),
  );
}

export const body = t => poleMesh(t, true);
export const variants = {wall: t => poleMesh(t, false), bracket};
