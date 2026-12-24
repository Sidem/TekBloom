// Recycler (RECYCLER, 2x2x2, game x, y and z in +-1): a twin-shaft shredder: a steel cabinet under a flared hopper in which two
// toothed rolls draw everything in; what it was worth slides out below, coin by coin, into a tray.
// The front is -y. factory/process/recycler/view.rs poses the attachments: two `roll`s about x at (0, .08 -+ .19, .43),
// the `wheel` about x at (.82, .08, .06), the `glow` that shows its state, items sinking into the rolls and coins sliding down
// the chute from (0, -.60, .02) to (0, -.80, -.17). The `heap` in the tray stands as high as the coins it holds. Ports: below z -.36.
import {box, cyl, solid, repeat, join} from '../components.mjs';
import {strut, ringX} from '../quarry-components.mjs';
import {ends, corners, plateX, plateY, r4} from '../shapes.mjs';
import {motor, skid} from '../plant.mjs';

export const block = 'RECYCLER';
export const label = 'Recycler';
export const tiers = 1;
export const budgetClass = 'rare';

const Y = .08, DECK = -.27;

export const body = () => join(
  skid(2, 2, -1),
  // The cabinet: panels between corner posts, ribs on the sides that take the rolls' load.
  box('cabinet', [1.24, 1.14, .62], [0, Y, .040], 'ivory'),
  corners((x, y, i) => box('post' + i, [.090, .090, .64], [x * .60, Y + y * .55, .045], 'petrol')),
  box('cabinetFoot', [1.32, 1.22, .070], [0, Y, DECK + .035], 'graphite'),
  box('cabinetTop', [1.32, 1.22, .050], [0, Y, .360], 'petrol'),
  box('cabinetMark', [1.250, 1.150, .070], [0, Y, .260], 'poppy'),
  // The throat: a floor, four walls that flare into the hopper, combs beside the rolls.
  box('gullet', [1.14, .92, .02], [0, Y, .392], 'graphite'),
  ends((s, i) => join(
    plateX('hopperY' + i, [[Y + s * .50, .38], [Y + s * .50, .60], [Y + s * .70, .90], [Y + s * .74, .90], [Y + s * .54, .59], [Y + s * .54, .38]], 0, 1.26, 'zinc'),
    plateY('hopperX' + i, [[s * .60, .38], [s * .60, .60], [s * .80, .90], [s * .84, .90], [s * .64, .59], [s * .64, .38]], Y, 1.06, 'zinc'),
    box('lipY' + i, [1.70, .060, .050], [0, Y + s * .730, .905], 'steel'),
    box('lipX' + i, [.060, 1.40, .048], [s * .830, Y, .905], 'steel'),
    box('comb' + i, [1.12, .03, .10], [0, Y + s * .435, .45], 'steel'),
  )),
  // The hopper's corners close the gaps between the flared walls.
  corners((x, y, i) => solid('corner' + i, `loft([(.60,[(-.02,-.02),(.02,-.02),(.02,.02),(-.02,.02)]),(.90,[(-.125,-.125),(.125,-.125),(.125,.125),(-.125,.125)])]) | cut(loft([(.59,[(-.02,-.02),(.004,-.02),(.004,.004),(-.02,.004)]),(.92,[(-.14,-.14),(.095,-.14),(.095,.095),(-.14,.095)])])) | rot(0,0,${[180, 270, 90, 0][i]}) | move(${x * .62},${Y + y * .52},0) | move(${x * .10 * 0},0,0)`, 'zinc')),
  // The mouth the coins leave by, and their slide.
  box('mouth', [.54, .06, .15], [0, -.510, .010], 'graphite'),
  box('lipTop', [.66, .12, .045], [0, -.545, .108], 'steel'),
  ends((s, i) => box('lipSide' + i, [.050, .11, .18], [s * .300, -.545, -.004], 'steel')),
  strut('slide', [0, -.50, -.045], [0, -.80, -.195], [.52, .03], 'zinc'),
  ends((s, i) => strut('slideRail' + i, [s * .275, -.50, -.020], [s * .275, -.80, -.170], [.03, .07], 'steel')),
  solid('tray', 'box(1.28,.26,.12) | cut(box(1.20,.18,.12,at=(0,0,.03))) | move(0,-.80,-.210)', 'steel'),
  // The drive on the right: the flywheel's bearing and the motor.
  box('bearing', [.12, .22, .22], [.69, Y, .06], 'petrol'),
  cyl('axle', .040, .26, [.79, Y, .06], 'steel', 12, 'x'),
  motor('motor', [.80, .66, -.100], .115, .34, 'y', 'petrol', 14),
  box('motorBed', [.24, .38, .050], [.80, .66, DECK + .025], 'graphite'),
  // What came through before: three pressed bales on the left.
  repeat(3, (k) => join(
    box('bale' + k, [.22, .24, .20], [-.80, -.34 + k * .30, DECK + .10], ['zinc', 'copper', 'steel'][k]),
    repeat(2, (n) => box('strap' + k + n, [.228, .022, .208], [-.80, -.40 + k * .30 + n * .12, DECK + .104], 'graphite')),
  )),
);

export const attachments = {
  /** A roll of hooked discs about x. */
  roll: {budgetClass: 'common', mesh: () => join(
    cyl('drum', .115, 1.06, [0, 0, 0], 'graphite', 14, 'x'),
    repeat(6, (k) => {
      const teeth = 7;
      const outline = repeat(teeth, (n) => {
        const a = (n / teeth) * 2 * Math.PI, at = (r, b) => `(${r4(r * Math.cos(b))},${r4(r * Math.sin(b))})`;
        return `${at(.150, a)},${at(.205, a + .50)}`;
      });
      return solid('disc' + k, `extrude2d([${outline}],-.045,.045) | rot(0,90,0) | rot(${k * 23},0,0) | move(${r4(-.43 + k * .172)},0,0)`, k % 2 ? 'steel' : 'zinc');
    }),
  )},
  /** The flywheel about x, one spoke in orange so that its turn shows. */
  wheel: {budgetClass: 'common', mesh: () => join(
    ringX('rim', .285, .225, .10, [0, 0, 0], 'steel', 24),
    repeat(3, (k) => solid('spoke' + k, `box(.045,.060,.46) | rot(${k * 60},0,0)`, k ? 'petrol' : 'poppy')),
    cyl('hub', .075, .125, [0, 0, 0], 'zinc', 14, 'x'),
  )},
  /** Two bands of light beside the mouth, in the machine's own place. */
  glow: {budgetClass: 'common', mesh: () => ends((s, i) => box('band' + i, [.15, .040, .040], [s * .43, -.500, .060], 'status_lamp'))},
};

export const parts = {
  /** The coins in the tray: sunk to its floor when empty. */
  heap: {
    mesh: () => join(
      box('bed', [1.18, .17, .04], [0, 0, -.015], 'gold'),
      repeat(9, (k) => solid('pile' + k, `cyl(${r4(.075 - (k % 3) * .008)},.05,segs=10) | rot(${(k % 3 - 1) * 9},${(k % 2 ? 1 : -1) * 7},0) | move(${r4(-.50 + k * .125)},${k % 2 ? .025 : -.02},${k % 3 === 1 ? .025 : .008})`, 'gold')),
    ),
    motion: () => ({kind: 'level', pivot: [0, -.80, -.240], axis: [0, 0, 1], amp: .085, rate: 0}),
  },
};
