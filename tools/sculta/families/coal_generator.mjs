// Coal Generator Mk1-Mk2 (GENERATOR): steam-engine boiler with coal hopper, iron smokestack aligned
// to generator::CHIMNEY_MOUTH ([-0.22, +0.82, -0.26] game = [-0.22, +0.26, +0.82] Sculta), and a
// right-flank spoked flywheel spinning about X while supplying power.
import {box, cyl, pipe, join, repeat} from '../components.mjs';

export const block = 'GENERATOR';
export const label = 'Coal Generator';
export const tiers = 2;
export const budgetClass = 'common';

export function body(t) {
  const hullMat = t === 0 ? 'petrol' : 'ivory';
  const drumMat = t === 0 ? 'petrol' : 'steel';
  const accentMat = t === 0 ? 'copper' : 'tier';
  return join(
    // Cast-iron plinth base (width 0.92 <= 0.94 so near-camera Mk studs at half=0.47 sit cleanly proud).
    box('plinth', [.92, .92, .16], [0, 0, -.42], 'graphite', .03),
    // Main engine & firebox casing on the left flank (x = -0.39..+0.23, y = -0.36..+0.36).
    box('engine', [.62, .72, .42], [-.08, 0, -.13], hullMat, .04),
    // Recessed firebrick furnace panel on the left outer flank.
    box('firebox', [.03, .36, .18], [-.39, 0, -.18], 'firebrick', .006),
    // Horizontal cylindrical boiler drum nestled atop the engine casing, banded with circular metal hoops.
    cyl('boiler', .165, .64, [-.08, 0, .05], drumMat, 12, 'y'),
    repeat(2, i => 'hoop' + i + ' = pipe(.176,.155,.04,segs=12) | rot(90,0,0) | move(-.08,' + (i ? .18 : -.18) + ',.05) | mat("' + accentMat + '",color=(' + (accentMat === 'copper' ? '0.7098,0.47059,0.25882' : '0.94902,0.94902,0.94902') + '))'),
    // Mk2 reinforcement: runtime tier collar, steel flank braces and twin brass steam domes.
    t >= 1 ? join(
      box('tierCollar', [.66, .76, .06], [-.08, 0, -.28], 'tier', .02),
      cyl('dome', .095, .09, [-.08, .05, .23], 'copper', 10),
      box('ribL', [.04, .68, .06], [-.39, 0, -.04], 'steel', .01),
    ) : '',
    // Front-left coal feed hopper (game [-0.20, +0.20, +0.20] -> Sculta [-0.20, -0.20, +0.20]).
    box('hopper', [.32, .28, .22], [-.20, -.20, .18], 'petrol', .03),
    box('hopperRim', [.36, .32, .04], [-.20, -.20, .30], 'copper', .02),
    // Tall cylindrical iron smokestack ending at [-0.22, +0.26, +0.82] (generator::CHIMNEY_MOUTH).
    cyl('stackBase', .115, .06, [-.22, .26, .14], 'graphite', 12),
    cyl('stack', .084, .62, [-.22, .26, .48], 'petrol', 12),
    cyl('stackRing', .096, .035, [-.22, .26, .62], accentMat, 12),
    pipe('stackCrown', .115, .076, .05, [-.22, .26, .795], 'graphite', 12),
    // Drive axle stub extending to the right-flank flywheel at [+0.32, -0.05, 0].
    cyl('axle', .052, .14, [.26, -.05, 0], 'steel', 10, 'x'),
    // Status lamp socket at game [+0.12, +0.07, +0.28] (live procedural lamp sits at +0.12).
    box('lampSeat', [.14, .14, .04], [.12, -.28, .065], 'graphite', .015),
  );
}

export const parts = {
  // Heavy spoked flywheel standing in the YZ plane on the right flank, turning about X while supplying power.
  flywheel: {
    mesh(t) {
      return join(
        'rim = pipe(.30,.24,.065,segs=16) | rot(0,90,0) | mat("steel",color=(0.43137,0.50196,0.4902))',
        box('spokeA', [.046, .52, .07], [0, 0, 0], 'petrol', .008),
        box('spokeB', [.040, .07, .52], [0, 0, 0], 'petrol', .008),
        // Poppy motion balance weights on opposite rim edges (D-080: moving parts only).
        box('weightT', [.072, .09, .05], [0, 0, .265], 'poppy', .006),
        box('weightB', [.072, .09, .05], [0, 0, -.265], 'poppy', .006),
        cyl('hub', .078, .095, [.015, 0, 0], t === 0 ? 'copper' : 'tier', 12, 'x'),
      );
    },
    motion: () => ({kind: 'hinge', pivot: [.32, -.05, 0], rate: 5, amp: Math.PI, base: 0, rest: 0}),
  },
};

export function anchors() {
  return [{kind: 'smoke', at: [-.22, .26, .82], size: .45}];
}
