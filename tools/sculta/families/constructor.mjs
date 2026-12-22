// Constructor Mk1-Mk5 (CONSTRUCTOR): open 2-post portal hydraulic stamping press driven by hybrid.rs.
// Sits atop the procedural Look::Band plinth (z = -0.50..-0.34), keeps the through-conveyor flat at
// TRACK_TOP = -0.18, leaves the central press portal (x in [-0.25, +0.25], z in [-0.18, +0.26]) open
// for press_view.rs's live ram/workpiece/cyan pressure bar, and leaves [+0.34, 0, +0.43] clear for Look::Lamp.
import {mk, box, cyl, pipe, join, repeat} from '../components.mjs';

export const block = 'CONSTRUCTOR';
export const label = 'Constructor';
export const tiers = 5;
export const budgetClass = 'common';

export function body(t) {
  const p = mk[t];
  const bedMat = t < 2 ? 'petrol' : 'ivory';
  const postMat = t < 2 || t === 4 ? 'ivory' : 'petrol';
  const crownMat = t < 2 ? 'petrol' : t < 4 ? 'ivory' : 'petrol';
  return join(
    // Machine bed sitting cleanly atop the procedural Look::Band plinth (z = -0.34..-0.22).
    box('bed', [.86, .86, .12], [0, 0, -.28], bedMat, .035),
    // Flat through-conveyor track flush at TRACK_TOP = -0.18 (rear/front rubber belts + central steel anvil die).
    box('trackBack', [.38, .28, .04], [0, .30, -.20], 'rubber', .006),
    box('anvil', [.38, .32, .04], [0, 0, -.20], 'steel', .008),
    box('trackFront', [.38, .28, .04], [0, -.30, -.20], 'rubber', .006),
    repeat(2, i => box('rail' + i, [.045, .86, .052], [i ? .215 : -.215, 0, -.194], 'steel', .008)),
    // Open 2-post portal gantry columns with wide front/back sightlines (x = +/-0.34, z = -0.22..+0.26).
    repeat(2, i => {
      const sx = i ? 1 : -1;
      return join(
        box('col' + i, [.16, .30, .48], [sx * .34, 0, .02], postMat, .025),
        // Mk2+: reinforced steel outer bolsters on both portal columns.
        t >= 1 ? box('bolster' + i, [.045, .24, .40], [sx * .435, 0, .02], 'steel', .01) : '',
        // Mk3+: vertical luminous tier-lamp strips inlaid on the front/back edges of each column.
        t >= 2 ? repeat(2, j => box('colLamp' + i + 'x' + j, [.036, .022, .32], [sx * .34, j ? .155 : -.155, .02], 'tier_lamp', .004)) : '',
      );
    }),
    // Overhead press crown starting cleanly at CROWN_BOTTOM = +0.26.
    box('crown', [.86, .36, .11], [0, 0, .315], crownMat, .035),
    box('crownBand', [.88, .12, .035], [0, 0, .315], t === 0 ? 'copper' : 'tier', .01),
    // Central hydraulic actuator cylinder & pressure cap atop the crown.
    cyl('actuator', .115, .085, [0, 0, .405], 'graphite', 12),
    cyl('actCap', .088, .036, [0, 0, .462], p.metal, 12),
    // Right-hand status lamp pedestal clearing Look::Lamp at [+0.34, 0, +0.43].
    cyl('lampSeat', .055, .036, [.34, 0, .385], 'graphite', 10),
    // Mk3+: twin copper induction capacitors flanking the central actuator.
    t >= 2 ? repeat(2, i => cyl('cap' + i, .048, .09, [i ? .19 : -.19, 0, .405], 'copper', 10)) : '',
    // Mk4+: precision cantilevered roof cheek guards (clear of actuator bottom .3625, lamp +0.34 and wheel -0.34).
    t >= 3 ? repeat(2, i => box('guard' + i, [.14, .32, .06], [i ? .18 : -.18, 0, .40], t === 4 ? 'ivory' : 'petrol', .02)) : '',
    // Mk5 Bloom: elevated ivory crown petal cowls flanking the central actuator + luminous actuator halo ring.
    t >= 4 ? join(
      pipe('bloomHalo', .145, .118, .03, [0, 0, .425], 'tier_lamp', 16),
      repeat(2, i => box('petal' + i, [.12, .26, .065], [i ? .21 : -.21, 0, .455], 'ivory', .025)),
    ) : '',
  );
}

export const parts = {
  // Horizontal pressure-governor handwheel on the left crown; spins while pressing, parks when idle.
  wheel: {
    mesh(t) {
      const mat = t < 2 ? 'copper' : 'steel';
      return join(
        pipe('rim', .082, .062, .024, [0, 0, .016], mat, 12),
        box('spoke', [.14, .022, .018], [0, 0, .016], 'graphite', .004),
        box('pointer', [.026, .076, .024], [0, .036, .028], 'poppy', .004),
        cyl('hub', .032, .036, [0, 0, .012], mat, 10),
      );
    },
    motion: t => ({kind: 'spin', pivot: [-.34, 0, .385], rate: 2.6 + t * .85}),
  },
};
