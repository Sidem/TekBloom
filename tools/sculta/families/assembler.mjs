// Assembler Mk1-Mk5 (ASSEMBLER, 2x2x2, every axis +-1): a robot cell: a machined table on a skid, a conveyor through it with a fixture in
// the middle, an open frame whose gantry holds the press and the product. The table stays clear round the arms (the user
// asked for no cabinets or rails in the cell); each Mk adds to the frame overhead only.
// `factory/process/assembly_view.rs` poses the attachments: two robot arms on the table (z -.06) and the press's head. The
// table, conveyor (z 0) and fixture (z .08) match its constants. Ports open in all four walls below z -.36.
import {box, cyl, solid, repeat, join} from '../components.mjs';
import {ends, corners, cone, plateX} from '../shapes.mjs';
import {bolts, skid} from '../plant.mjs';
import {lamp} from '../props.mjs';

export const block = 'ASSEMBLER';
export const label = 'Assembler';
export const tiers = 5;
export const budgetClass = 'common';

const DECK = -.27, TABLE = -.06, RING = .96, P = .875;

export const body = (t) => join(
  skid(2, 2, -1),
  // The table: a graphite bed, its machined top in two halves beside the conveyor.
  box('bed', [1.70, 1.70, .15], [0, 0, DECK + .075], 'petrol'),
  ends((s, i) => box('top' + i, [.70, 1.84, .050], [s * .585, 0, TABLE - .025], 'zinc')),
  ends((s, i) => repeat(3, (k) => box('slot' + i + k, [.022, 1.70, .006], [s * (.36 + k * .20), 0, TABLE + .001], 'graphite'))),
  // The conveyor, its rails and end rollers, the fixture with four pins.
  box('belt', [.40, 1.86, .060], [0, 0, -.030], 'rubber'),
  ends((s, i) => box('rail' + i, [.030, 1.90, .090], [s * .220, 0, -.040], 'steel')),
  ends((s, i) => cyl('roller' + i, .034, .40, [0, s * .930, -.036], 'zinc', 10, 'x')),
  box('fixture', [.30, .30, .080], [0, 0, .040], 'steel'),
  corners((x, y, i) => cyl('pin' + i, .016, .030, [x * .125, y * .125, .090], 'gold', 6)),
  // The frame: posts on plates, a ring in the Mk's colour, the gantry with its carriage and the press's sleeve.
  corners((x, y, i) => join(
    box('post' + i, [.080, .080, RING - TABLE], [x * P, y * P, (RING + TABLE) / 2], 'ivory'),
    box('postFoot' + i, [.130, .130, .030], [x * P, y * P, TABLE + .015], 'graphite'),
  )),
  ends((s, i) => join(
    box('ringX' + i, [1.85, .090, .090], [0, s * P, RING], 'ivory'),
    box('ringY' + i, [.090, 1.66, .090], [s * P, 0, RING], 'ivory'),
    box('mark' + i, [1.30, .096, .034], [0, s * P, RING], 'tier'),
    box('beam' + i, [1.66, .060, .100], [0, s * .130, RING], 'steel'),
  )),
  box('carriage', [.42, .36, .20], [0, 0, .96], 'petrol', .03),
  box('carriageTop', [.46, .40, .030], [0, 0, 1.065], 'steel', .03),
  cyl('sleeve', .062, .22, [0, 0, .770], 'zinc', 14),
  cyl('sleeveRing', .076, .036, [0, 0, .680], 'steel', 14),
  // The cable chain from the carriage to the ring.
  box('chain', [.52, .060, .050], [.50, .235, 1.035], 'graphite'),
  repeat(5, (k) => box('link' + k, [.018, .068, .058], [.30 + k * .10, .235, 1.035], 'steel')),
  // What a better Mk hangs from its frame.
  t >= 1 && ends((s, i) => box('light' + i, [1.20, .040, .030], [0, s * .800, .925], 'lamp_warm')),
  t >= 2 && ends((s, i) => join(box('drive' + i, [.16, .20, .15], [s * .72, 0, 1.085], 'petrol', .02), cyl('driveCap' + i, .055, .050, [s * .72, 0, 1.180], 'zinc', 12))),
  t >= 3 && corners((x, y, i) => (x > 0 && y < 0 ? null : join(box('eye' + i, [.10, .10, .10], [x * .76, y * .76, .945], 'graphite', .02), solid('lens' + i, `cyl(.030,.030,segs=10) | move(${x * .76},${y * .76},.888)`, 'charge')))),
  t >= 4 && ends((s, i) => join(box('unit' + i, [.62, .24, .11], [0, s * .74, 1.055], 'ivory', .03), repeat(4, (k) => box('fin' + i + k, [.09, .20, .014], [-.21 + k * .14, s * .74, 1.114], 'graphite')))),
);

export const parts = {
  /** The camera that sweeps along the front of the ring. */
  scan: {
    mesh: (t) => join(
      box('housing', [.18 + t * .03, .100, .090], [0, 0, 0], 'graphite', .02),
      box('light', [.12 + t * .03, .060, .016], [0, 0, -.050], 'status_lamp'),
    ),
    motion: (t) => ({kind: 'slide', pivot: [0, -.745, .930], amp: .32 + t * .055, rate: 1.5 + t * .35}),
  },
  /** A stack light on the front right corner. */
  lamp: lamp([.875, -.875, 1.016], 'z', .050),
};

/** The arms are painted orange as robots are; every piece stands at the joint it turns about, a limb along +z. */
export const attachments = {
  waist: {budgetClass: 'common', tiers: 1, mesh: () => join(
    cyl('plate', .135, .030, [0, 0, .015], 'graphite', 16),
    bolts('bolt', 6, .112, [0, 0, .034], .012),
    cone('turret', .112, .085, .10, [0, 0, .080], 'poppy', 14),
    ends((s, i) => plateX('cheek' + i, [[-.060, .10], [.060, .10], [.045, .255], [-.045, .255]], s * .078, .030, 'poppy')),
    cyl('axle', .036, .21, [0, 0, .220], 'steel', 12, 'x'),
  )},
  upper: {budgetClass: 'common', tiers: 1, mesh: () => join(
    cyl('root', .062, .110, [0, 0, 0], 'graphite', 12, 'x'),
    solid('limb', 'loft([(.03,[(-.050,-.052),(.050,-.052),(.050,.052),(-.050,.052)]),(.41,[(-.040,-.040),(.040,-.040),(.040,.040),(-.040,.040)])])', 'poppy'),
    ends((s, i) => box('ram' + i, [.018, .034, .26], [s * .052, 0, .22], 'steel')),
  )},
  fore: {budgetClass: 'common', tiers: 1, mesh: () => join(
    cyl('elbow', .058, .150, [0, 0, 0], 'graphite', 12, 'x'),
    cyl('elbowCap', .036, .170, [0, 0, 0], 'steel', 10, 'x'),
    solid('limb', 'loft([(-.07,[(-.042,-.040),(.042,-.040),(.042,.040),(-.042,.040)]),(.10,[(-.040,-.042),(.040,-.042),(.040,.042),(-.040,.042)]),(.36,[(-.026,-.026),(.026,-.026),(.026,.026),(-.026,.026)])])', 'poppy'),
    cyl('wrist', .036, .070, [0, 0, .385], 'graphite', 10),
  )},
  /** The gripper hangs from the wrist; its fingers are the `finger`s. */
  hand: {budgetClass: 'common', tiers: 1, mesh: () => join(
    cyl('flange', .040, .026, [0, 0, -.020], 'steel', 12),
    box('palm', [.24, .070, .036], [0, 0, -.050], 'graphite', .01),
  )},
  finger: {budgetClass: 'common', tiers: 1, mesh: () => join(box('jaw', [.022, .050, .110], [0, 0, 0], 'steel'), box('pad', [.026, .054, .034], [0, 0, -.040], 'rubber'))},
  /** The press's head, its middle at the origin, on the ram that slides in the sleeve. */
  press: {budgetClass: 'common', tiers: 1, mesh: () => join(
    box('head', [.20, .20, .070], [0, 0, 0], 'steel', .03),
    box('face', [.15, .15, .024], [0, 0, -.044], 'graphite', .02),
    cyl('ram', .040, .33, [0, 0, .200], 'zinc', 12),
  )},
};

export const anchors = () => [{kind: 'display', at: [0, 0, 1.08], size: 1}];
