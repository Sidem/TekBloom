// Recycler (RECYCLER, 2x2x2, game x, y and z in +-1): a glutton with a face. Two lamps for eyes, a coin chute for a
// mouth, and an open hopper on its head where two toothed rolls pull everything in; the coins slide into a tray.
// The front is -y. factory/process/recycler/view.rs poses the attachments: two `roll`s about x at (0, .08 -+ .19, .43),
// the `wheel` about x at (.82, .08, .06), the `eyes`, items sinking into the rolls and coins sliding down the chute from
// (0, -.60, .02) to (0, -.80, -.17). The `heap` in the tray stands as high as the coins it holds. Ports: below z -.36.
import {box, cyl, solid, repeat, join} from '../components.mjs';
import {strut, ringX} from '../quarry-components.mjs';

export const block = 'RECYCLER';
export const label = 'Recycler';
export const tiers = 1;
export const budgetClass = 'common';

const ends = (fn) => repeat(2, (i) => fn(i ? 1 : -1, i));
const round = (v) => +v.toFixed(4);
const rect = (w, d) => `[(${round(-w / 2)},${round(-d / 2)}),(${round(w / 2)},${round(-d / 2)}),(${round(w / 2)},${round(d / 2)}),(${round(-w / 2)},${round(d / 2)})]`;
/** A funnel standing on z = `lo`: straight to `mid`, then flaring to `hi`; `wall` thick. */
const funnel = (name, [w, d], [W, D], [lo, mid, hi], wall, mat) => {
  const shell = (cut, a, b) => `loft([(${round(a)},${rect(w - cut, d - cut)}),(${mid},${rect(w - cut, d - cut)}),(${round(b)},${rect(W - cut, D - cut)})])`;
  return solid(name, `${shell(0, lo, hi)} | cut(${shell(2 * wall, lo - .02, hi + .02)}) | move(0,.08,0)`, mat);
};
/** One of the three chasing arrows round the origin, in the x-z plane. */
const arrow = 'extrude2d([(-.105,-.085),(.035,-.085),(.035,-.115),(.105,-.060),(.035,-.005),(.035,-.035),(-.075,-.035)],-.011,.011) | rot(90,0,0)';

export const body = () => join(
  // The house the ports open into, and the deck.
  box('house', [1.84, 1.84, .50], [0, 0, -.55], 'petrol', .05),
  box('deck', [1.92, 1.92, .05], [0, 0, -.315], 'steel', .06),
  // The head: an ivory cabinet with a petrol jaw.
  box('cabinet', [1.32, 1.26, .62], [0, .08, .02], 'ivory', .06),
  box('jawBand', [1.35, 1.29, .07], [0, .08, -.245], 'petrol', .06),
  box('neck', [1.20, 1.14, .05], [0, .08, .345], 'graphite'),
  // The face: sockets for the eyes under heavy brows, and rivets for freckles.
  ends((s, i) => join(
    cyl('socket' + i, .165, .05, [s * .30, -.565, .16], 'petrol', 16, 'y'),
    solid('brow' + i, `box(.36,.10,.055) | rot(0,${s * -14},0) | move(${s * .31},-.585,.325)`, 'poppy'),
    repeat(3, (k) => cyl('freckle' + i + k, .016, .02, [s * (.47 + (k % 2) * .06), -.558, -.03 - k * .045], 'copper', 6, 'y')),
  )),
  // The mouth: a dark slot between copper lips, the slide for a tongue.
  box('mouth', [.54, .05, .15], [0, -.560, .010], 'graphite'),
  box('lipTop', [.64, .09, .05], [0, -.590, .108], 'copper', .015),
  ends((s, i) => box('lipSide' + i, [.05, .09, .18], [s * .295, -.590, -.004], 'copper')),
  strut('tongue', [0, -.56, -.055], [0, -.80, -.195], [.52, .03], 'poppy'),
  ends((s, i) => strut('tongueRail' + i, [s * .275, -.56, -.030], [s * .275, -.80, -.170], [.03, .07], 'steel')),
  // The coin tray along the front.
  solid('tray', 'box(1.30,.27,.13) | cut(box(1.22,.19,.13,at=(0,0,.03))) | move(0,-.80,-.225)', 'copper'),
  ends((s, i) => box('trayEar' + i, [.05, .14, .06], [s * .675, -.80, -.235], 'petrol')),
  // The hopper, a floor in it, and the combs beside its rolls.
  funnel('hopper', [1.24, 1.02], [1.70, 1.48], [.37, .54, .90], .045, 'poppy'),
  solid('rim', `loft([(.885,${rect(1.75, 1.53)}),(.930,${rect(1.79, 1.57)})]) | cut(box(1.60,1.38,.2,at=(0,0,.9))) | move(0,.08,0)`, 'copper'),
  box('gullet', [1.14, .92, .02], [0, .08, .381], 'graphite'),
  ends((s, i) => box('comb' + i, [1.12, .03, .10], [0, .08 + s * .435, .44], 'steel')),
  // Three chasing arrows on the hopper's brow.
  repeat(3, (k) => solid('arrow' + k, `${arrow} | rot(0,${k * 120},0) | rot(32.6,0,0) | move(0,-.557,.715)`, 'ivory')),
  // The drive on the right: a motor on the deck, the wheel's bearing.
  box('bearing', [.10, .22, .22], [.70, .08, .06], 'petrol', .02),
  cyl('axle', .040, .26, [.79, .08, .06], 'steel', 10, 'x'),
  cyl('motor', .115, .34, [.79, .70, -.150], 'graphite', 12, 'y'),
  repeat(3, (k) => cyl('fin' + k, .130, .025, [.79, .61 + k * .085, -.150], 'steel', 12, 'y')),
  box('motorFoot', [.22, .30, .05], [.79, .70, -.268], 'copper'),
  // Bales of what came through before, on the left.
  repeat(2, (k) => join(
    box('bale' + k, [.24, .32, .20], [-.80, -.22 + k * .42, -.190], k ? 'graphite' : 'steel', .02),
    repeat(2, (n) => box('strap' + k + n, [.255, .030, .215], [-.80, -.30 + k * .42 + n * .16, -.186], 'copper')),
    box('scrap' + k, [.258, .07, .05], [-.80, -.22 + k * .42, -.150 - k * .06], k ? 'poppy' : 'solar'),
  )),
  box('baleTop', [.22, .30, .18], [-.80, -.01, .005], 'petrol', .02),
  box('baleTopStrap', [.235, .030, .195], [-.80, -.01, .009], 'copper'),
  // A service ladder and a pipe behind.
  ends((s, i) => box('stile' + i, [.035, .035, 1.06], [s * .14, .885, .225], 'steel')),
  repeat(5, (k) => cyl('rung' + k, .014, .26, [0, .885, -.14 + k * .20], 'steel', 6, 'x')),
  cyl('stack', .06, .50, [-.45, .82, -.04], 'steel', 10),
  cyl('stackCap', .085, .04, [-.45, .82, .23], 'copper', 10),
);

export const attachments = {
  /** A roll of hooked discs about x. */
  roll: {budgetClass: 'common', mesh: () => join(
    cyl('drum', .115, 1.06, [0, 0, 0], 'graphite', 12, 'x'),
    repeat(6, (k) => {
      const teeth = 7;
      const outline = repeat(teeth, (n) => {
        const a = (n / teeth) * 2 * Math.PI, at = (r, b) => `(${round(r * Math.cos(b))},${round(r * Math.sin(b))})`;
        return `${at(.150, a)},${at(.205, a + .50)}`;
      });
      return solid('disc' + k, `extrude2d([${outline}],-.045,.045) | rot(0,90,0) | rot(${k * 23},0,0) | move(${round(-.43 + k * .172)},0,0)`, k % 2 ? 'steel' : 'ivory');
    }),
  )},
  /** The flywheel about x, one spoke in poppy so that its turn shows. */
  wheel: {budgetClass: 'common', mesh: () => join(
    ringX('rim', .285, .215, .10, [0, 0, 0], 'petrol', 20),
    ringX('band', .292, .270, .04, [0, 0, 0], 'copper', 20),
    repeat(3, (k) => solid('spoke' + k, `box(${k ? .05 : .058},.05,.46) | rot(${k * 60},0,0)`, k ? 'steel' : 'poppy')),
    cyl('hub', .075, .125, [0, 0, 0], 'copper', 12, 'x'),
  )},
  /** Both eyes, in the machine's own place. */
  eyes: {budgetClass: 'common', mesh: () => join(
    ends((s, i) => join(
      cyl('eye' + i, .125, .03, [s * .30, -.600, .16], 'status_lamp', 16, 'y'),
      cyl('pupil' + i, .050, .03, [s * .275, -.612, .145], 'graphite', 10, 'y'),
    )),
  )},
};

export const parts = {
  /** The coins in the tray: sunk to its floor when empty. */
  heap: {
    mesh: () => join(
      box('bed', [1.18, .17, .04], [0, 0, -.015], 'gold'),
      repeat(9, (k) => solid('pile' + k, `cyl(${round(.075 - (k % 3) * .008)},.05,segs=8) | rot(${(k % 3 - 1) * 9},${(k % 2 ? 1 : -1) * 7},0) | move(${round(-.50 + k * .125)},${k % 2 ? .025 : -.02},${k % 3 === 1 ? .025 : .008})`, 'gold')),
    ),
    motion: () => ({kind: 'level', pivot: [0, -.80, -.250], axis: [0, 0, 1], amp: .085, rate: 0}),
  },
};
