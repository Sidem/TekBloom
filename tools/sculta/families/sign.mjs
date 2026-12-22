// Sign (SIGN): 2x1 framed TekBloom noticeboard (body = freestanding on twin posts; wall = flush wall board).
// Local origin at board centre; front text face sits at game +Z = Sculta -Y (y = -0.03), so the live
// procedural SIGN_FACE canvas sits cleanly proud at y = -0.035 without z-fighting.
import {box, join, repeat} from '../components.mjs';

export const block = 'SIGN';
export const label = 'Sign';
export const tiers = 1;
export const budgetClass = 'common';

function board(standing) {
  return join(
    // Recessed ivory-toned back panel (front face at y = -0.028, behind live SIGN_FACE at -0.035; tucked inside rails).
    box('panel', [1.86, .044, .86], [0, .006, 0], 'ivory', .008),
    // Bevelled petrol perimeter frame rails (front faces flush at y = -0.030; side rails stop cleanly at +-0.42).
    box('frameTop', [1.96, .062, .06], [0, .001, .45], 'petrol', .012),
    box('frameBot', [1.96, .062, .06], [0, .001, -.45], 'petrol', .012),
    box('frameL', [.06, .062, .84], [-.95, .001, 0], 'petrol', .012),
    box('frameR', [.06, .062, .84], [.95, .001, 0], 'petrol', .012),
    // Copper corner rivets centered cleanly inside the outer frame corners.
    [[-.948, .448], [.948, .448], [-.948, -.448], [.948, -.448]].map(([x, z], i) =>
      box('rivet' + i, [.040, .068, .040], [x, .001, z], 'copper', .008),
    ),
    // Standing variant adds twin rear support posts and cast base shoes (post starts inside shoe above z=-0.50).
    standing ? repeat(2, i => {
      const x = i ? .70 : -.70;
      return join(
        box('post' + i, [.08, .08, .94], [x, .07, .01], 'petrol', .012),
        box('shoe' + i, [.14, .14, .07], [x, .07, -.465], 'graphite', .018),
      );
    }) : '',
  );
}

export const body = () => board(true);
export const variants = {wall: () => board(false)};
