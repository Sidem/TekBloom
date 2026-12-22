// Research Lab Mk1-Mk4 (LAB): open four-pillar optical observatory surrounding the live glowing cyan
// holographic core, with progressive Mk1-Mk4 dome, telemetry mast and hovering spinning gimbal ring.
import {mk, box, cyl, pipe, join, repeat} from '../components.mjs';

export const block = 'LAB';
export const label = 'Research Lab';
export const tiers = 4;
export const budgetClass = 'common';

export function body(t) {
  const p = mk[t];
  const baseMat = t < 2 ? 'ivory' : 'petrol';
  const cageMat = t < 2 ? 'petrol' : 'ivory';
  const domeMat = t < 2 ? 'petrol' : 'ivory';
  const corners = [[-.265, -.265], [.265, -.265], [-.265, .265], [.265, .265]];
  // Non-lamp roof corners (procedural status lamp sits at [+0.32, -0.32, +0.29]).
  const crownCorners = [[-.28, .28], [-.28, -.28], [.28, .28]];
  return join(
    // Precision instrument plinth (width 0.92 <= 0.94 so near-camera Mk studs at half=0.47 sit proud).
    box('foot', [.92, .92, .08], [0, 0, -.46], 'graphite', .03),
    box('base', [.90, .90, .16], [0, 0, -.34], baseMat, .04),
    box('tierBand', [.93, .93, .045], [0, 0, -.265], t === 0 ? 'copper' : 'tier', .03),
    // Open lower & upper circular containment rings framing the live cyan core chamber.
    pipe('ringLo', .36, .29, .05, [0, 0, -.235], 'steel', 14),
    pipe('ringHi', .38, .30, .05, [0, 0, .215], 'steel', 14),
    // Four slender vertical framing pillars joining the lower ring directly into the observatory dome rim (hypot = 0.375).
    corners.map(([x, y], i) => join(
      box('pillar' + i, [.068, .068, .48], [x, y, -.01], cageMat, .012),
      t >= 3 ? box('pillarLamp' + i, [.024, .024, .32], [x * 1.12, y * 1.12, -.01], 'tier_lamp', .004) : '',
    )),
    // Stepped observatory dome cap and copper optical crown collar.
    cyl('domeLo', .385, .08, [0, 0, .265], domeMat, 14),
    cyl('domeHi', .28, .075, [0, 0, .33], domeMat, 14),
    pipe('crownCollar', .18, .12, .055, [0, 0, .385], p.metal, 12),
    // Mk2+: reinforced steel cross-ribs across the dome.
    t >= 1 ? join(
      box('domeRibX', [.68, .045, .045], [0, 0, .29], 'steel', .008),
      box('domeRibY', [.045, .68, .045], [0, 0, .29], 'steel', .008),
    ) : '',
    // Mk3+: luminous equatorial observatory telemetry ring standing cleanly proud around domeLo (r=0.385).
    t >= 2 ? pipe('glowRing', .398, .355, .032, [0, 0, .25], 'tier_lamp', 14) : '',
    // Mk4: precision roof stabilizer cowls on the three non-lamp corners (bottom .279 clears domeRib .2675) and twin mast.
    t >= 3 ? join(
      crownCorners.map(([x, y], i) => box('cowl' + i, [.13, .13, .072], [x, y, .315], 'ivory', .025)),
      cyl('mast2', .024, .30, [.28, .28, .49], 'steel', 8),
      pipe('dipole2', .072, .046, .03, [.28, .28, .62], 'tier_lamp', 10),
    ) : '',
    // Primary telemetry antenna mast & dipole ring at game [-0.28, y, -0.28] -> Sculta [-0.28, +0.28].
    cyl('mast', .028, .38, [-.28, .28, .46], 'steel', 8),
    pipe('dipole', .086, .056, .038, [-.28, .28, .64], 'copper', 10),
    t >= 2 ? pipe('dipoleMid', .070, .046, .028, [-.28, .28, .54], 'ivory', 10) : '',
    // Status lamp socket at game [+0.32, +0.24, +0.32] -> Sculta [+0.32, -0.32, +0.24].
    box('lampSeat', [.13, .13, .04], [.32, -.32, .235], 'graphite', .015),
  );
}

export const parts = {
  // Equatorial optical analysis gimbal hovering & spinning around the live cyan prism core while researching.
  gimbal: {
    mesh(t) {
      const mat = t < 2 ? 'copper' : 'steel';
      return join(
        pipe('ring', .235, .195, .034, [0, 0, 0], mat, 14),
        repeat(4, i => {
          const a = i * Math.PI / 2;
          return box('tab' + i, [.042, .042, .048], [Math.cos(a) * .225, Math.sin(a) * .225, 0], 'poppy', .006);
        }),
      );
    },
    motion: t => ({kind: 'spin', pivot: [0, 0, -.04], rate: 1.8 + t * .45}),
  },
};
