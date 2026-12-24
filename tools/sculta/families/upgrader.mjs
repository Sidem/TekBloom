// Upgrader (UPGRADER, 2x2x2, game x, y and z in +-1): a watchmaker's bench press. A portal carries a revolver of four
// kit heads, one per kit colour, over a clamping table; the head whose kit goes in swings to the front and presses.
// The front is -y. factory/process/upgrader/view.rs poses the attachments: the `turret` about its upright axis at
// (0, .32), the `head`s on it, the four `jaw`s round the table and the two `arm`s on the deck; the piece stands on the
// table (z -.20). The four side ports open below the deck (z -1 to -.36).
import {box, cyl, pipe, solid, repeat, join} from '../components.mjs';
import {strut} from '../quarry-components.mjs';
import {loft, plateX} from '../forester-components.mjs';

export const block = 'UPGRADER';
export const label = 'Upgrader';
export const tiers = 1;
export const budgetClass = 'common';

const ends = (fn) => repeat(2, (i) => fn(i ? 1 : -1, i));
const round = (v) => +v.toFixed(4);

export const body = () => join(
  // The house the ports open into, and the deck on it.
  box('house', [1.84, 1.84, .47], [0, 0, -.565], 'petrol', .05),
  box('deck', [1.92, 1.92, .055], [0, 0, -.3275], 'ivory', .08),
  box('deckPlate', [1.78, 1.78, .02], [0, 0, -.2975], 'steel', .06),
  // The clamping table: a stepped anvil with a copper ring marked off like a dial.
  cyl('tableFoot', .50, .05, [0, 0, -.270], 'petrol', 24),
  pipe('dial', .475, .36, .03, [0, 0, -.240], 'copper', 24),
  repeat(12, (k) => solid('tick' + k, `box(.016,${k % 3 ? .05 : .085},.012) | move(0,${k % 3 ? .43 : .415},0) | rot(0,0,${k * 30}) | move(0,0,-.223)`, k % 3 ? 'petrol' : 'poppy')),
  cyl('anvil', .27, .06, [0, 0, -.230], 'steel', 16),
  // Slides the jaws run in.
  repeat(4, (k) => solid('slide' + k, `box(.12,.20,.03) | move(0,-.40,0) | rot(0,0,${45 + k * 90}) | move(0,0,-.2085)`, 'graphite')),
  // The portal: two posts on copper feet, braced backwards, under an ivory beam.
  ends((s, i) => join(
    box('foot' + i, [.32, .36, .06], [s * .64, .60, -.258], 'copper', .03),
    box('post' + i, [.17, .22, .94], [s * .64, .60, .24], 'petrol', .02),
    box('postFace' + i, [.09, .02, .74], [s * .64, .486, .22], 'ivory'),
    repeat(3, (k) => cyl('rivet' + i + k, .018, .02, [s * .64, .472, -.06 + k * .20], 'copper', 6, 'y')),
    strut('brace' + i, [s * .64, .93, -.27], [s * .64, .70, .34], [.07, .06], 'steel'),
  )),
  box('beam', [1.52, .30, .15], [0, .60, .765], 'ivory', .03),
  box('beamBand', [1.54, .31, .035], [0, .60, .735], 'poppy', .03),
  box('beamTop', [.66, .28, .02], [0, .60, .848], 'petrol', .02),
  // The arm that holds the revolver, with the hub it turns on.
  loft('arm', [[.682, .34, .74, .08], [.825, .26, .68, .06]], 'petrol') + ' | move(0,.23,0)',
  cyl('hub', .10, .07, [0, .32, .665], 'copper', 12),
  cyl('lampSeat', .075, .03, [0, -.02, .838], 'copper', 12),
  // A gauge on the right post, a hand wheel on the left.
  cyl('gauge', .10, .035, [.64, .470, .52], 'copper', 14, 'y'),
  cyl('gaugeFace', .080, .035, [.64, .462, .52], 'ivory', 14, 'y'),
  solid('gaugeHand', 'box(.012,.02,.065) | move(0,0,.024) | rot(0,38,0) | move(.64,.445,.52)', 'poppy'),
  solid('wheelRim', 'pipe(.105,.080,.03,segs=14) | rot(90,0,0) | move(-.64,.440,.52)', 'copper'),
  box('wheelBarA', [.17, .022, .024], [-.64, .440, .52], 'steel'),
  box('wheelBarB', [.024, .020, .17], [-.64, .440, .52], 'steel'),
  cyl('wheelPin', .028, .09, [-.64, .455, .52], 'graphite', 8, 'y'),
  // Pedestals of the two arms, and trays of screws and spare gears between them.
  ends((s, i) => join(
    cyl('pedestal' + i, .125, .05, [s * .66, -.50, -.264], 'petrol', 12),
    cyl('pedestalCap' + i, .095, .05, [s * .66, -.50, -.225], 'copper', 12),
  )),
  box('tray', [.56, .20, .05], [0, -.76, -.264], 'timber', .02),
  repeat(3, (k) => box('trayBin' + k, [.155, .15, .014], [-.175 + k * .175, -.76, -.2375], ['graphite', 'petrol', 'graphite'][k])),
  repeat(5, (k) => cyl('screw' + k, .020, .028, [-.215 + (k % 3) * .040, -.795 + (k > 2 ? .055 : 0), -.219], 'steel', 6)),
  repeat(2, (k) => solid('spare' + k, `cyl(${k ? .038 : .052},.02,segs=8) | move(${k ? .045 : -.02},${k ? -.725 : -.775},${k ? -.212 : -.220})`, 'copper')),
  repeat(2, (k) => strut('driver' + k, [.125 + k * .055, -.76, -.225], [.205 + k * .055, -.76, -.055], [.020, .020], k ? 'solar' : 'poppy')),
  // Coils of hose from the house to the portal.
  repeat(3, (k) => solid('coil' + k, `pipe(.13,.095,.03,segs=12) | rot(90,0,0) | move(0,${round(.88 + k * .031)},-.10)`, k % 2 ? 'poppy' : 'rubber')),
  box('coilPeg', [.07, .12, .24], [0, .91, -.17], 'steel'),
);

export const attachments = {
  /** The revolver's disc about its axis at the origin, z 0 its middle: a sleeve for each head. */
  turret: {budgetClass: 'common', mesh: () => join(
    cyl('disc', .43, .06, [0, 0, 0], 'ivory', 24),
    pipe('rim', .445, .405, .03, [0, 0, 0], 'copper', 24),
    cyl('cap', .13, .075, [0, 0, 0], 'petrol', 12),
    repeat(4, (k) => solid('sleeve' + k, `pipe(.072,.040,.085,segs=10) | move(0,-.32,0) | rot(0,0,${k * 90})`, 'steel')),
    repeat(4, (k) => solid('spoke' + k, `box(.05,.16,.074) | move(0,-.17,0) | rot(0,0,${45 + k * 90})`, 'petrol')),
  )},
  /** A kit head: its canister in its kit's colour, the stem up through the revolver. The origin is the nozzle's tip. */
  head: {budgetClass: 'common', mesh: () => join(
    cyl('stem', .034, .24, [0, 0, .36], 'steel', 8),
    cyl('button', .050, .03, [0, 0, .475], 'copper', 8),
    cyl('canister', .095, .17, [0, 0, .165], 'tier', 14),
    ends((s, i) => cyl('hoop' + i, .102, .025, [0, 0, .165 + s * .078], 'petrol', 14)),
    solid('nozzle', 'cone(.022,.070,.065,segs=12) | move(0,0,.0425)', 'copper'),
    cyl('tip', .020, .02, [0, 0, .010], 'graphite', 8),
  )},
  /** A clamping jaw, its gripping face at y = 0, its body behind it at -y; z 0 is the table. */
  jaw: {budgetClass: 'common', mesh: () => join(
    box('shoe', [.105, .13, .045], [0, -.075, .0275], 'steel'),
    box('riser', [.085, .05, .10], [0, -.055, .090], 'petrol'),
    box('pad', [.075, .024, .055], [0, -.012, .115], 'poppy'),
    cyl('screw', .018, .10, [0, -.12, .09], 'copper', 6, 'y'),
  )},
  /** A tool arm along -y from its upright pivot at the origin. */
  arm: {budgetClass: 'common', mesh: () => join(
    cyl('post', .055, .20, [0, 0, .10], 'steel', 10),
    cyl('elbow', .070, .07, [0, 0, .215], 'petrol', 10),
    plateX('upper', [[.04, .19], [.04, .25], [-.26, .30], [-.26, .25]], 0, .06, 'ivory'),
    cyl('wrist', .045, .09, [0, -.27, .27], 'petrol', 10),
    cyl('grip', .030, .10, [0, -.27, .20], 'poppy', 8),
    strut('bit', [0, -.27, .17], [0, -.43, .06], [.018, .018], 'steel'),
    cyl('collar', .036, .03, [0, -.27, .150], 'copper', 8),
  )},
  /** The status lamp on the revolver's arm. */
  lamp: {budgetClass: 'common', mesh: () => join(
    cyl('glass', .055, .04, [0, 0, .02], 'status_lamp', 12),
    solid('dome', 'cone(.055,.022,.03,segs=12) | move(0,0,.055)', 'status_lamp'),
  )},
};

/** The product stands on the beam. */
export const anchors = () => [{kind: 'display', at: [0, .60, .858], size: 1}];
