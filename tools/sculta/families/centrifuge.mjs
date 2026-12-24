// Centrifuge (CENTRIFUGE, 2x2x3, x and y +-1, z +-1.5): one stage of a cascade: four slim rotors on their motors in a braced steel
// frame, feed and product headers on top; each rotor wears a spiral line to show its speed.
// Ports open in the base below z -.86. The product display stands on the head box.
import {box, cyl, solid, repeat, join} from '../components.mjs';
import {corners, ends, cone, rod, tube} from '../shapes.mjs';
import {lamp} from '../props.mjs';
import {skid} from '../plant.mjs';

export const block = 'CENTRIFUGE';
export const label = 'Centrifuge';
export const tiers = 1;
export const budgetClass = 'rare';

const DECK = -.77, AT = .44, TOP = 1.05;

export const body = () => join(
  skid(2, 2, -1.5),
  // The frame.
  corners((x, y, i) => box('post' + i, [.080, .080, TOP - DECK], [x * .84, y * .84, (TOP + DECK) / 2], 'ivory')),
  box('plate', [1.80, 1.80, .070], [0, 0, TOP + .035], 'ivory', .05),
  box('plateEdge', [1.82, 1.82, .026], [0, 0, TOP + .030], 'poppy', .055),
  ends((s, i) => join(
    box('railX' + i, [1.62, .050, .060], [0, s * .84, .14], 'steel'),
    box('railY' + i, [.050, 1.62, .060], [s * .84, 0, .14], 'steel'),
    rod('braceA' + i, [s * .84, -.80, .17], [s * .84, .80, TOP - .04], .016, 'steel', 6),
    rod('braceB' + i, [s * .84, .80, .17], [s * .84, -.80, TOP - .04], .016, 'steel', 6),
  )),
  box('spine', [.15, .15, TOP - DECK], [0, 0, (TOP + DECK) / 2], 'petrol'),
  // Each rotor's motor below and bearing above.
  corners((x, y, i) => join(
    cyl('motor' + i, .235, .090, [x * AT, y * AT, DECK + .045], 'petrol', 16),
    cyl('motorRing' + i, .250, .024, [x * AT, y * AT, DECK + .075], 'steel', 16),
    box('cable' + i, [.24, .060, .040], [x * .19, y * AT, DECK + .02], 'graphite'),
    cyl('bearing' + i, .115, .060, [x * AT, y * AT, TOP - .028], 'steel', 14),
    cyl('cap' + i, .090, .060, [x * AT, y * AT, TOP + .10], 'steel', 12),
    cyl('drop' + i, .026, .16, [x * AT, y * AT, TOP + .18], 'zinc', 8),
  )),
  // The headers and the head box.
  ends((s, i) => cyl('header' + i, .045, 1.44, [0, s * AT, TOP + .26], 'zinc', 10, 'x')),
  ends((s, i) => tube('link' + i, [[s * .60, -AT, TOP + .26], [s * .60, AT, TOP + .26]], .034, 'zinc', 8)),
  box('headBox', [.46, .46, .27], [0, 0, TOP + .205], 'ivory', .03),
  cyl('stand', .20, .030, [0, 0, TOP + .355], 'steel', 16),
);

export const parts = {
  /** One rotor, four times round the middle. */
  rotor: {
    mesh: () => join(
      cone('foot', .080, .19, .12, [0, 0, .06], 'steel', 16),
      cyl('tube', .205, 1.22, [0, 0, .73], 'zinc', 16),
      repeat(10, (k) => solid('stripe' + k, `box(.034,.12,.13) | move(.194,0,${(.18 + k * .122).toFixed(3)}) | rot(0,0,${k * 36})`, 'petrol')),
      repeat(2, (k) => cyl('ring' + k, .220, .036, [0, 0, .15 + k * 1.16], 'steel', 16)),
      cone('shoulder', .205, .070, .16, [0, 0, 1.42], 'zinc', 16),
      cyl('neck', .044, .14, [0, 0, 1.56], 'steel', 8),
    ),
    motion: () => ({kind: 'spin', pivot: [AT, AT, DECK + .115], rate: 15, copies: 4, stagger: .7}),
  },
  lamp: lamp([0, -.80, DECK + .012], 'z', .050),
};
export const anchors = () => [{kind: 'display', at: [0, 0, TOP + .370], size: 1}];
