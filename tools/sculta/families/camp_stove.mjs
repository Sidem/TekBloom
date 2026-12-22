// Camp Stove (STOVE): cast-iron & firebrick frontier cooking stove driven automatically by hybrid.rs.
// Leaves game [0, -0.16, +0.395] open for the live firebox glow, [-0.34, +0.28, +0.34] for the status lamp,
// and [+0.16, +0.42, +0.14] for the roof product display. The copper cooking pot lid simmers while cooking.
import {box, cyl, pipe, join, repeat} from '../components.mjs';

export const block = 'STOVE';
export const label = 'Camp Stove';
export const tiers = 1;
export const budgetClass = 'common';

export function body() {
  return join(
    // Heavy cast-iron hearth plinth (z = -0.50..-0.38).
    box('hearth', [.92, .92, .12], [0, 0, -.44], 'graphite', .03),
    // Firebrick stove chamber bound by petrol corner pilasters (z = -0.38..+0.18).
    box('body', [.80, .76, .56], [0, .02, -.10], 'firebrick', .035),
    [[-.39, -.34], [.39, -.34], [-.39, .38], [.39, .38]].map(([x, y], i) =>
      box('corner' + i, [.08, .08, .54], [x, y, -.10], 'petrol', .012),
    ),
    // Overhanging dark-iron cooktop plate (z = +0.18..+0.24).
    box('cooktop', [.86, .82, .06], [0, .02, .21], 'graphite', .025),
    // Front cast-iron firebox door frame around the live Look::Lamp grate (game z = +0.395 -> Sculta y = -0.395).
    box('doorTop', [.46, .045, .06], [0, -.37, -.01], 'petrol', .008),
    box('doorBot', [.46, .045, .06], [0, -.37, -.29], 'petrol', .008),
    repeat(2, i => box('doorSide' + i, [.065, .045, .24], [i ? .20 : -.20, -.37, -.15], 'petrol', .008)),
    box('handle', [.08, .035, .04], [.16, -.40, -.01], 'copper', .006),
    // Stovetop copper cooking pot with iron burner ring & side handles on the left burner ([-0.22, -0.04]).
    pipe('burner', .18, .13, .022, [-.22, -.04, .248], 'petrol', 12),
    cyl('pot', .155, .115, [-.22, -.04, .312], 'copper', 12),
    repeat(2, i => box('potEar' + i, [.04, .065, .028], [-.22 + (i ? .17 : -.17), -.04, .34], 'graphite', .005)),
    // Rear-right iron stovepipe chimney flue ending at [+0.26, +0.26, +0.46].
    cyl('flue', .076, .20, [.26, .26, .34], 'petrol', 10),
    pipe('flueCap', .096, .064, .036, [.26, .26, .442], 'graphite', 10),
    // Front-left status lamp socket clearing Look::Lamp at game [-0.34, +0.28, +0.34] and cooktop front (-0.39).
    box('lampSeat', [.12, .09, .028], [-.34, -.33, .24], 'petrol', .01),
  );
}

export const parts = {
  // Simmering pot lid: rests flat when idle, bobs gently when actively cooking a meal.
  lid: {
    mesh() {
      return join(
        cyl('cover', .168, .028, [0, 0, 0], 'graphite', 12),
        cyl('knob', .040, .032, [0, 0, .026], 'copper', 10),
        box('ventTab', [.046, .022, .018], [0, -.09, .018], 'poppy', .004),
      );
    },
    motion: () => ({kind: 'slide', pivot: [-.22, -.04, .382], axis: [0, 0, 1], rate: 8, amp: .012, rest: 0}),
  },
};

export function anchors() {
  return [{kind: 'smoke', at: [.26, .26, .46], size: .32}];
}
