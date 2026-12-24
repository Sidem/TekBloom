// Ground Station (GROUND_STATION, 3x3x2, x and y +-1.5, z +-1): a satellite dish on its pedestal, ribbed behind, its feed on four struts;
// it slowly looks about while it listens. Four equipment cabinets stand round it, joined by cable trays.
import {box, cyl, solid, repeat, join} from '../components.mjs';
import {ends, corners, around, cone, plateX, rod, moved} from '../shapes.mjs';
import {bolts, ladder} from '../plant.mjs';
import {lamp} from '../props.mjs';

export const block = 'GROUND_STATION';
export const label = 'Ground Station';
export const tiers = 1;
export const budgetClass = 'rare';

const DECK = -.80;

export const body = () => join(
  box('foot', [2.92, 2.92, .12], [0, 0, -.94], 'graphite', .04),
  box('slab', [2.86, 2.86, .080], [0, 0, -.840], 'cement', .04),
  // The pedestal.
  cyl('plinth', .62, .060, [0, 0, DECK + .03], 'steel', 28),
  bolts('plinthBolt', 12, .545, [0, 0, DECK + .070], .028),
  cone('pedestal', .44, .30, .42, [0, 0, DECK + .27], 'ivory', 24),
  cyl('pedestalMark', .345, .050, [0, 0, DECK + .38], 'poppy', 24),
  cyl('bearing', .34, .070, [0, 0, -.265], 'steel', 24),
  box('hatch', [.22, .060, .26], [0, -.375, DECK + .22], 'petrol', .02),
  // The cabinets and the trays between them and the pedestal.
  corners((x, y, i) => join(
    box('case' + i, [.44, .38, .50], [x * 1.08, y * 1.10, DECK + .25], 'ivory', .02),
    box('caseTop' + i, [.48, .42, .036], [x * 1.08, y * 1.10, DECK + .515], 'petrol', .02),
    repeat(3, (k) => box('vent' + i + k, [.30, .392, .022], [x * 1.08, y * 1.10, DECK + .13 + k * .060], 'graphite')),
    box('light' + i, [.10, .394, .030], [x * 1.08, y * 1.10, DECK + .40], 'charge'),
    solid('tray' + i, `box(.72,.11,.036) | rot(0,0,${y * x * 45}) | move(${x * .68},${y * .69},${DECK + .018})`, 'steel'),
  )),
);

/** The dish looking straight up from its hinge at 0. */
const dish = () => join(
  // The bowl, two steps of its curve, and the ribs behind.
  solid('bowl', 'cone(.24,.62,.115,segs=28) | cut(cone(.20,.590,.115,segs=28) | move(0,0,.026)) | move(0,0,.170)', 'ivory'),
  solid('bowlOut', 'cone(.62,.93,.170,segs=28) | cut(cone(.590,.905,.175,segs=28)) | move(0,0,.3125)', 'ivory'),
  solid('rim', 'pipe(.945,.900,.030,segs=28) | move(0,0,.398)', 'steel'),
  around(8, (a, k) => { const t = (a * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t); return rod('rib' + k, [.22 * c, .22 * s, .030], [.88 * c, .88 * s, .295], .020, 'steel', 5); }),
  cyl('boss', .24, .16, [0, 0, .040], 'petrol', 20),
  around(4, (a, k) => { const t = (a * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t); return rod('strut' + k, [.80 * c, .80 * s, .350], [.050 * c, .050 * s, .800], .013, 'steel', 6); }, 45),
  cyl('feed', .085, .13, [0, 0, .840], 'petrol', 14),
  cyl('horn', .050, .080, [0, 0, .740], 'zinc', 12),
  cyl('eye', .036, .012, [0, 0, .696], 'charge_flow', 10),
);
export const parts = {
  /** The fork and the dish, tilted back. */
  dish: {
    mesh: () => join(
      cyl('table', .29, .070, [0, 0, 0], 'petrol', 20),
      ends((s, i) => plateX('fork' + i, [[-.17, 0], [.17, 0], [.090, .46], [-.090, .46]], s * .300, .070, 'ivory')),
      cyl('axle', .062, .72, [0, 0, .38], 'steel', 12, 'x'),
      moved('rot(34,0,0) | move(0,0,.38)', dish()),
      moved('rot(34,0,0) | move(0,0,.38)', box('counter', [.30, .20, .16], [0, 0, -.120], 'graphite')),
    ),
    motion: () => ({kind: 'sway', pivot: [0, 0, -.18], rate: .22, amp: .9, base: 0, rest: -.35}),
  },
  lamp: lamp([0, -1.26, DECK + .012], 'z', .050),
};
