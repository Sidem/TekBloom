// Solar Panel (SOLAR_PANEL, 2x2x1, game x/z in +-1, y in +-.5): a sun tracker. Four framed modules of blue cells on a torque
// tube over a pedestal, leaning after the sun all day. factory/process/solar_view.rs poses `table` about its joint at z .04 by up
// to 24 degrees any way, so its rim dips to z -.42: the base stays under that slope (z < -.05 - .45 * distance).
// Players lay these out in fields: keep both meshes light.
import {box, cyl, solid, repeat, join} from '../components.mjs';
import {corners, ends, r4} from '../shapes.mjs';

export const block = 'SOLAR_PANEL';
export const label = 'Solar Panel';
export const tiers = 1;
export const budgetClass = 'common';

/** A module: how wide, how deep, and the gap between two. */
const W = .940, D = .720, GAP = .018;

export const body = () => join(
  // Two crossed ballast beams with pads, the pedestal on them.
  box('beamX', [1.50, .20, .064], [0, 0, -.458], 'petrol'),
  box('beamY', [.20, 1.50, .064], [0, 0, -.458], 'petrol'),
  repeat(4, (k) => solid('pad' + k, `box(.30,.24,.05) | move(.76,0,-.475) | rot(0,0,${k * 90})`, 'graphite')),
  repeat(4, (k) => solid('bolt' + k, `cyl(.032,.03,segs=6) | move(.66,0,-.412) | rot(0,0,${k * 90})`, 'zinc')),
  solid('pedestal', 'cone(.23,.11,.26,segs=12) | move(0,0,-.295)', 'ivory'),
  cyl('foot', .26, .05, [0, 0, -.409], 'steel', 12),
  cyl('joint', .085, .15, [0, 0, -.125], 'graphite', 10),
  cyl('collar', .125, .035, [0, 0, -.165], 'poppy', 12),
  // The inverter crouches between the beams, its cable running to the pedestal.
  box('inverter', [.34, .26, .10], [.36, .33, -.44], 'ivory', .03),
  box('inverterLid', [.36, .28, .022], [.36, .33, -.382], 'petrol', .03),
  repeat(3, (k) => box('fin' + k, [.03, .275, .06], [.27 + k * .09, .33, -.445], 'steel')),
  solid('cable', 'box(.34,.045,.04) | rot(0,0,42) | move(.17,.155,-.44)', 'rubber'),
);

export const attachments = {
  /** The leaning table, its joint at the origin and its cells facing up. */
  table: {budgetClass: 'common', mesh: () => join(
    corners((x, y, i) => {
      const [cx, cy] = [r4(x * (W + GAP) / 2), r4(y * (D + GAP) / 2)];
      return join(
        box('frame' + i, [W, D, .042], [cx, cy, 0], 'zinc'),
        box('cells' + i, [W - .044, D - .044, .046], [cx, cy, .002], 'solar'),
        // The seams between the cells.
        repeat(4, (k) => box('seamX' + i + k, [.009, D - .050, .046], [r4(cx - .36 + k * .24), cy, .0035], 'steel')),
        repeat(2, (k) => box('seamY' + i + k, [W - .050, .009, .046], [cx, r4(cy - .12 + k * .24), .0030], 'steel')),
      );
    }),
    // Under them the torque tube, two purlins a side and the joint's socket.
    cyl('tube', .042, 1.70, [0, 0, -.066], 'steel', 10, 'x'),
    corners((x, y, i) => box('purlin' + i, [.050, .66, .036], [x * .46, y * .34, -.039], 'petrol')),
    cyl('socket', .14, .07, [0, 0, -.075], 'graphite', 10),
    // The sun sensor on its upper edge, a status lamp at both ends.
    box('sensor', [.10, .070, .050], [0, .700, .040], 'graphite'),
    solid('eye', 'cone(.026,.014,.030,segs=8) | move(0,.700,.078)', 'charge'),
    ends((s, i) => box('lamp' + i, [.040, .13, .050], [s * .955, 0, .002], 'status_lamp')),
  )},
};
