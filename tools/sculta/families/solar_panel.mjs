// Solar Panel (SOLAR_PANEL, 2x2x1, game x/z in +-1, y in +-.5): a sunflower. Four petals of blue cells round a copper hub
// on a pedestal, leaning after the sun all day. factory/process/solar_view.rs poses `table` about its joint at z .04 by up
// to 24 degrees any way, so its rim dips to z -.42: the base stays under that slope (z < -.05 - .45 * distance).
// Players lay these out in fields: keep both meshes light.
import {box, cyl, pipe, solid, repeat, join} from '../components.mjs';

export const block = 'SOLAR_PANEL';
export const label = 'Solar Panel';
export const tiers = 1;
export const budgetClass = 'common';

/** A petal's outline in the +x +y quarter: `lo` to `hi` both ways, its corners at the hub and the rim cut off. */
const petal = (lo, hi, hub, rim) => [[hub - lo, lo], [hi, lo], [hi, rim - hi], [rim - hi, hi], [lo, hi], [lo, hub - lo]];
const plate = (name, points, from, to, k, mat) =>
  solid(name, `extrude2d([${points.map((p) => `(${p.map((v) => +v.toFixed(4))})`)}],${from},${to}) | rot(0,0,${k * 90})`, mat);
const LO = .025, HI = .955, HUB = .15, RIM = 1.65, FRAME = .042;
const [lo, hi, rim] = [LO + FRAME, HI - FRAME, RIM - FRAME * Math.SQRT2];

export const body = () => join(
  // Two crossed ballast beams with pads, the pedestal on them.
  box('beamX', [1.50, .20, .064], [0, 0, -.458], 'petrol'),
  box('beamY', [.20, 1.50, .064], [0, 0, -.458], 'petrol'),
  repeat(4, (k) => solid('pad' + k, `box(.30,.24,.05) | move(.76,0,-.475) | rot(0,0,${k * 90})`, 'graphite')),
  repeat(4, (k) => solid('bolt' + k, `cyl(.032,.03,segs=6) | move(.66,0,-.412) | rot(0,0,${k * 90})`, 'copper')),
  solid('pedestal', 'cone(.23,.11,.26,segs=12) | move(0,0,-.295)', 'ivory'),
  cyl('foot', .26, .05, [0, 0, -.409], 'copper', 12),
  cyl('joint', .085, .15, [0, 0, -.125], 'graphite', 10),
  cyl('collar', .125, .035, [0, 0, -.165], 'copper', 12),
  // The inverter crouches between the beams, its cable running to the pedestal.
  box('inverter', [.34, .26, .10], [.36, .33, -.44], 'ivory', .03),
  box('inverterLid', [.36, .28, .022], [.36, .33, -.382], 'petrol', .03),
  repeat(3, (k) => box('fin' + k, [.03, .275, .06], [.27 + k * .09, .33, -.445], 'steel')),
  solid('cable', 'box(.34,.045,.04) | rot(0,0,42) | move(.17,.155,-.44)', 'copper'),
);

export const attachments = {
  /** The leaning table, its joint at the origin and its cells facing up. */
  table: {budgetClass: 'common', mesh: () => join(
    repeat(4, (k) => join(
      plate('frame' + k, petal(LO, HI, HUB, RIM), -.022, .020, k, 'ivory'),
      plate('cells' + k, petal(lo, hi, HUB + FRAME * Math.SQRT2, rim), -.010, .027, k, 'solar'),
      // The seams between the cells.
      repeat(3, (i) => {
        const at = .27 + i * .215, end = Math.min(hi, rim - at);
        const seam = (n, long, x, y) => solid(`seam${n}${k}${i}`, `box(${long.map((v) => +v.toFixed(4))}) | move(${x},${y},.026) | rot(0,0,${k * 90})`, 'steel');
        const run = +(end - lo - .012).toFixed(4), mid = +((end + lo) / 2).toFixed(4);
        return join(seam('A', [run, .013, .010], mid, at), i === 1 && seam('B', [.013, run, .010], at, mid));
      }),
      // A status lamp in the notch between two petals.
      solid('lamp' + k, `box(.075,.044,.044) | move(.925,0,0) | rot(0,0,${k * 90})`, 'status_lamp'),
      solid('rib' + k, `box(.70,.06,.05) | move(.45,0,-.041) | rot(0,0,${k * 90 + 45})`, 'petrol'),
    )),
    cyl('hub', .135, .05, [0, 0, .018], 'copper', 12),
    pipe('hubRing', .16, .13, .028, [0, 0, .034], 'ivory', 12),
    // The sun seeker: it always points at the light.
    solid('seeker', 'cone(.058,.012,.075,segs=8) | move(0,0,.08)', 'poppy'),
    cyl('socket', .14, .09, [0, 0, -.065], 'graphite', 10),
  )},
};
