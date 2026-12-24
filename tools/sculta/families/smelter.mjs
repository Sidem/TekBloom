// Smelter Mk1-Mk5 (SMELTER, 1x1x1): every Mk is a brick furnace with an arched, glowing hearth over a casting bench;
// what melts the ore above it changes. Mk1 a bloomery with bellows and a brick chimney, Mk2 an iron-strapped shaft
// furnace with a charging lid, Mk3 an open induction crucible, Mk4 a converter that tilts to pour, Mk5 a
// plasma crucible under a lid of four brick-lined plates.
// Fixed by furnace_view::draw_smelter (live, game frame): fire in the arch (|x| < .17, z -.22..+.14, y -.28), pour
// and mould on the bench (y -.41), blower on the right flank from Mk2 (x .44, y .10, z -.06), plasma from Mk5's torch.
// The status lamp stands on the front-right pier: its top is z = .35 at (.34, -.225).
import {box, cyl, pipe, solid, repeat, join} from '../components.mjs';

export const block = 'SMELTER';
export const label = 'Smelter';
export const tiers = 5;
export const budgetClass = 'common';

/** Coursed brickwork from z0 to z1 round (cx, cy), tapering from w0 x d0 to w1 x d1, with joints and odd dark bricks. */
function masonry(name, n, [z0, z1], [w0, w1], [d0, d1], cy, cx = 0) {
  const step = (z1 - z0) / n;
  return repeat(n, (i) => {
    const k = n > 1 ? i / (n - 1) : 0, w = w0 + (w1 - w0) * k, d = d0 + (d1 - d0) * k;
    const z = z0 + step * (i + .5), h = step - .014, at = i % 2 ? [-.30, 0, .30] : [-.16, .16];
    return join(
      box(name + 'Bed' + i, [w - .02, d - .02, step], [cx, cy, z], 'mortar'),
      box(name + 'Course' + i, [w, d, h], [cx, cy, z], 'firebrick'),
      // Each joint runs right through, so one box marks both opposite walls.
      at.map((f, j) => join(
        box(name + 'JointX' + i + j, [w + .008, .012, h - .01], [cx, cy + f * d, z], 'mortar'),
        box(name + 'JointY' + i + j, [.012, d + .008, h - .01], [cx + f * w, cy, z], 'mortar'),
      )),
      box(name + 'DarkX' + i, [w + .014, d * .24, h - .02], [cx, cy + (i % 2 ? .15 : -.30) * d, z], 'brick_dark'),
      i % 2 === 0 && box(name + 'DarkY' + i, [w * .21, d + .014, h - .02], [cx + (i % 4 ? .28 : -.285) * w, cy, z], 'brick_dark'),
    );
  });
}

/** The hearth: a brick arch round the fire, its ring of wedge bricks, a low grate, and the casting bench with its mould. */
function hearth(t) {
  const R = .168, spring = -.02, arc = repeat(9, (i) => {
    const a = Math.PI * i / 8;
    return [+(-R * Math.cos(a)).toFixed(4), +(spring + R * Math.sin(a)).toFixed(4)];
  });
  const outline = [[-.2765, -.24], [-R, -.24], ...arc, [R, -.24], [.2765, -.24], [.2765, .16], [.19, .225], [-.19, .225], [-.2765, .16]];
  const wedge = (i) => `box(.072,.05,.07) | move(0,0,.205) | rot(0,${-78 + i * 26},0) | move(0,-.345,${spring})`;
  const key = ['copper', 'steel', 'tier', 'tier', 'tier_lamp'][t];
  return join(
    solid('archFace', `extrude2d([${outline.map((p) => '(' + p + ')')}],.15,.345) | rot(90,0,0)`, 'firebrick'),
    repeat(7, (i) => solid('wedge' + i, wedge(i), i === 3 ? key : i % 2 ? 'mortar' : 'brick_dark')),
    // Its flanks show courses too.
    repeat(8, (i) => box('archBed' + i, [.09, .188, .013], [i % 2 ? .24 : -.24, -.2475, -.172 + (i >> 1) * .091], 'mortar')),
    repeat(2, (i) => box('jamb' + i, [.07, .055, .19], [i ? .21 : -.21, -.345, -.135], 'brick_dark')),
    repeat(2, (i) => box('grate' + i, [.018, .018, .13], [i ? .10 : -.10, -.335, -.165], 'graphite')),
    box('grateBar', [.33, .016, .018], [0, -.336, -.125], 'graphite'),
    // Casting bench and the mould the live metal runs into.
    box('bench', [.64, .25, .085], [0, -.355, -.2975], 'graphite', .024),
    repeat(2, (i) => box('mouldSide' + i, [.047, .12, .052], [i ? .109 : -.109, -.41, -.237], 'steel')),
    box('mouldFront', [.18, .025, .046], [0, -.460, -.237], 'steel'),
    box('mouldBack', [.18, .025, .046], [0, -.355, -.237], 'steel'),
    // Ingots cast earlier, stacked at the end of the bench.
    box('ingotA', [.075, .13, .035], [.225, -.40, -.2375], 'copper'),
    box('ingotB', [.06, .12, .032], [.225, -.40, -.204], 'copper'),
    // The pier under the status lamp.
    cyl('pier', .042, .555, [.34, -.225, .0575], 'graphite', 8),
    cyl('pierCap', .056, .022, [.34, -.225, .336], t ? 'steel' : 'copper', 10),
  );
}

/** The housing behind the live blower wheel on the right flank. */
const blower = (x) => cyl('blower', .115, .43 - x, [(x + .43) / 2, .10, -.06], 'petrol', 12, 'x');

const shells = [
  // Mk1: a squat bloomery. Copper bands, a brick chimney, a coal basket and the fixed half of the bellows.
  () => join(
    box('slab', [.90, .86, .10], [0, .02, -.285], 'petrol', .05),
    masonry('wall', 6, [-.235, .36], [.66, .50], [.62, .46], .10),
    box('bandLow', [.645, .605, .03], [0, .10, .012], 'copper', .01),
    box('bandHigh', [.55, .51, .03], [0, .10, .262], 'copper', .01),
    box('crown', [.57, .53, .045], [0, .10, .38], 'brick_dark', .02),
    pipe('throat', .09, .062, .07, [-.17, -.04, .43], 'graphite', 12),
    masonry('stack', 4, [.395, .80], [.21, .18], [.21, .18], .24, -.17),
    solid('stackCap', 'box(.25,.25,.05) | cut(box(.12,.12,.2)) | move(-.17,.24,.82)', 'copper'),
    box('flue', [.13, .13, .01], [-.17, .24, .806], 'graphite'),
    // Bellows: nozzle, lower board and frame. The upper board is the moving part.
    cyl('nozzle', .026, .12, [-.40, -.12, -.03], 'copper', 8, 'y'),
    box('nozzleBend', [.10, .05, .05], [-.35, -.165, -.03], 'copper'),
    box('bellowsBoard', [.13, .36, .024], [-.415, .10, -.055], 'timber', .02),
    box('bellowsLeg', [.05, .05, .17], [-.415, .22, -.15], 'timber_dark'),
    // Charcoal in a plank basket by the right wall.
    box('basket', [.13, .30, .12], [.405, .13, -.172], 'timber'),
    box('basketRim', [.142, .312, .022], [.405, .13, -.115], 'timber_dark'),
    repeat(4, (i) => solid('charcoal' + i, `icosphere(${[.052, .045, .05, .04][i]},0) | move(${[.40, .415, .395, .41][i]},${.025 + i * .07},-.095)`, 'graphite')),
  ),
  // Mk2: a taller shaft in a cage of steel buckstays with tie rods, a hood over the arch and a riveted stack.
  () => join(
    box('slab', [.90, .86, .10], [0, .02, -.285], 'petrol', .05),
    masonry('wall', 6, [-.235, .40], [.70, .60], [.62, .54], .10),
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y], i) => y < 0
      ? x < 0 && box('stay' + i, [.075, .075, .645], [-.345, -.205, .0825], 'steel')
      : box('stay' + i, [.075, .075, .745], [x * .345, .405, .1325], 'steel')),
    [-.02, .30].map((z, i) => join(
      box('strap' + i, [.725, .645, .05], [0, .10, z], 'steel'),
      repeat(3, (j) => cyl('rodX' + i + j, .02, .755, [0, -.08 + j * .18, z], 'graphite', 6, 'x')),
      repeat(2, (j) => cyl('rodY' + i + j, .02, .675, [j ? .21 : -.21, .10, z], 'graphite', 6, 'y')),
    )),
    box('crown', [.68, .60, .05], [0, .10, .42], 'petrol', .03),
    // The hood that catches the arch's smoke.
    solid('hood', 'loft([(0.215,[(-.30,-.43),(.27,-.43),(.27,-.20),(-.30,-.20)]),(0.385,[(-.17,-.27),(.17,-.27),(.17,-.15),(-.17,-.15)])])', 'petrol'),
    box('hoodLip', [.59, .25, .02], [-.015, -.315, .202], 'tier'),
    // Charging hopper; its lid is the moving part.
    solid('hopper', 'loft([(0.43,[(.03,-.08),(.23,-.08),(.23,.12),(.03,.12)]),(0.55,[(-.01,-.12),(.27,-.12),(.27,.16),(-.01,.16)])]) | cut(box(.22,.22,.08,at=(.13,.02,.55)))', 'steel'),
    cyl('stack', .085, .46, [-.18, .27, .66], 'graphite', 12),
    cyl('stackFoot', .10, .05, [-.18, .27, .465], 'steel', 12),
    cyl('stackBand', .094, .028, [-.18, .27, .68], 'tier', 12),
    pipe('stackLip', .104, .066, .05, [-.18, .27, .89], 'copper', 12),
    blower(.33),
    cyl('windRiser', .032, .20, [.405, .10, .13], 'copper', 8),
    cyl('windInlet', .032, .12, [.36, .10, .215], 'copper', 8, 'x'),
  ),
  // Mk3: a refractory crucible in a water-cooled copper coil, standing on the brick hearth.
  () => join(
    box('slab', [.90, .86, .10], [0, .02, -.285], 'petrol', .05),
    masonry('wall', 4, [-.235, .15], [.74, .72], [.64, .62], .10),
    box('deck', [.80, .68, .045], [0, .10, .17], 'steel', .04),
    cyl('crucible', .232, .37, [0, .10, .375], 'mortar', 16),
    repeat(5, (i) => cyl('coil' + i, .272, .04, [0, .10, .235 + i * .066], 'copper', 16)),
    pipe('lip', .252, .186, .05, [0, .10, .575], 'firebrick', 16),
    solid('pourLip', 'extrude2d([(-.06,0),(.06,0),(.035,-.09),(-.035,-.09)],.56,.592) | move(0,-.13,0)', 'firebrick'),
    // Four laminated yokes hold the coil.
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y], i) => join(
      box('yoke' + i, [.075, .075, .35], [x * .215, .10 + y * .215, .365], 'petrol', .015),
      box('yokeClamp' + i, [.092, .092, .03], [x * .215, .10 + y * .215, .50], 'tier'),
    )),
    // The furnace transformer on the left feeds the coil through two bus bars.
    box('transformer', [.13, .34, .47], [-.415, .10, .425], 'petrol', .02),
    box('cabinetTop', [.27, .27, .034], [-.352, .10, .665], 'steel', .02),
    repeat(4, (i) => box('fin' + i, [.15, .018, .36], [-.415, -.02 + i * .08, .42], 'steel')),
    repeat(2, (i) => box('bus' + i, [.16, .05, .022], [-.31, .10, .27 + i * .132], 'copper')),
    cyl('waterMain', .03, .60, [.33, .30, .06], 'port_in', 8),
    box('waterElbow', [.12, .05, .05], [.29, .307, .36], 'port_in'),
    blower(.35),
  ),
  // Mk4: a converter slung between two bearing towers under a gantry; the vessel is the moving part.
  () => join(
    box('slab', [.92, .88, .10], [0, .02, -.285], 'petrol', .05),
    masonry('wall', 4, [-.235, .15], [.74, .72], [.64, .62], .10),
    box('deck', [.82, .70, .045], [0, .10, .17], 'petrol', .04),
    box('deckEdge', [.835, .715, .018], [0, .10, .168], 'tier', .04),
    repeat(2, (i) => {
      const x = i ? .375 : -.375;
      return join(
        solid('tower' + i, `extrude2d([(-.14,.18),(.14,.18),(.065,.80),(-.065,.80)],-.04,.04) | rot(90,0,0) | rot(0,0,90) | move(${x},.10,0)`, 'petrol'),
        cyl('bearing' + i, .092, .11, [x, .10, .49], 'steel', 14, 'x'),
        cyl('bearingCap' + i, .055, .13, [x, .10, .49], 'copper', 10, 'x'),
      );
    }),
    box('gantry', [.86, .15, .055], [0, .10, .815], 'ivory', .02),
    box('gantryPad', [.27, .25, .024], [0, .10, .846], 'steel', .03),
    box('gantryLamp', [.40, .16, .018], [0, .10, .815], 'tier_lamp'),
    // The launder that takes the pour down into the hearth.
    solid('launder', 'box(.26,.17,.09) | cut(box(.18,.10,.08,at=(0,0,.04))) | move(0,-.175,.225)', 'firebrick'),
    box('launderBand', [.275, .185, .024], [0, -.175, .205], 'steel'),
    repeat(2, (i) => box('ladder' + i, [.018, .018, .56], [i ? -.23 : -.11, .445, .05], 'steel')),
    repeat(5, (i) => box('rung' + i, [.12, .014, .014], [-.17, .445, -.16 + i * .1], 'steel')),
    blower(.35),
  ),
  // Mk5: a plasma crucible. A steel-rimmed basin over brick; the lid's plates are the moving part, a torch hangs over the pool.
  () => join(
    box('slab', [.92, .88, .10], [0, .02, -.285], 'petrol', .06),
    masonry('wall', 4, [-.235, .13], [.74, .72], [.64, .62], .10),
    box('deck', [.84, .74, .045], [0, .08, .155], 'ivory', .08),
    box('deckEdge', [.855, .755, .018], [0, .08, .152], 'copper', .08),
    solid('basin', 'revolve([(.225,.17),(.30,.17),(.345,.27),(.345,.325),(.245,.325),(.225,.17)],segs=20)', 'ivory'),
    cyl('basinFloor', .24, .10, [0, 0, .225], 'firebrick', 20),
    cyl('basinRing', .352, .022, [0, 0, .285], 'tier_lamp', 20),
    repeat(2, (i) => {
      const x = i ? .355 : -.355;
      return join(
        box('pylon' + i, [.085, .085, .62], [x, .365, .47], 'ivory', .025),
        box('pylonFoot' + i, [.11, .11, .05], [x, .365, .20], 'copper', .02),
        cyl('coolant' + i, .024, .50, [x * .82, .39, .43], 'port_in', 8),
      );
    }),
    box('yoke', [.80, .10, .06], [0, .365, .79], 'ivory', .025),
    box('arm', [.10, .42, .05], [0, .17, .795], 'ivory', .02),
    cyl('stand', .135, .024, [0, .32, .826], 'steel', 16),
    cyl('torch', .062, .12, [0, 0, .755], 'copper', 12),
    cyl('torchRing', .072, .022, [0, 0, .74], 'tier_lamp', 12),
    solid('torchTip', 'cone(.018,.045,.09,segs=12) | move(0,0,.66)', 'graphite'),
    blower(.35),
  ),
];

export const body = (t) => join(hearth(t), shells[t]());

/** One of the lid's four plates, a flat triangle cut off at the tip, `k` of its full width, standing up from its hinge. */
const plate = (name, y, t, k, mat, foot = 0) => {
  const ring = (z, w) => `(${z},[(${-w * k},${y}),(${w * k},${y}),(${w * k},${y + t}),(${-w * k},${y + t})])`;
  return solid(name, `loft([${ring(foot, .160)},${ring(.255 * (k < 1 ? .94 : 1), .034)}])`, mat);
};

export const parts = {
  // What works the furnace. Authored at its pivot; it stands still while the machine does.
  works: {
    mesh: (t) => [
      // Mk1 bellows: the upper board and its leather, pumped from the back end.
      () => join(
        box('board', [.13, .36, .024], [0, .18, .075], 'poppy', .02),
        solid('leather', 'loft([(-.03,[(-.05,.0),(.05,.0),(.05,.33),(-.05,.33)]),(.065,[(-.058,.01),(.058,.01),(.058,.345),(-.058,.345)])])', 'rubber'),
        cyl('grip', .016, .15, [0, .33, .10], 'timber', 8, 'x'),
        repeat(2, (i) => box('pleat' + i, [.122, .354, .014], [0, .172, .0 + i * .035], 'timber_dark')),
      ),
      // Mk2 charging lid.
      () => join(
        box('lid', [.29, .29, .03], [0, -.145, .018], 'poppy', .03),
        box('lidRib', [.05, .27, .025], [0, -.145, .04], 'steel'),
        cyl('lidHinge', .022, .22, [0, 0, .01], 'graphite', 8, 'x'),
        cyl('lidKnob', .03, .035, [0, -.215, .06], 'copper', 8),
      ),
      // Mk3 stirrer: a bar turning on the crucible's rim with two paddles in the bath.
      () => join(
        box('bar', [.45, .042, .028], [0, 0, .018], 'poppy', .01),
        cyl('hub', .05, .045, [0, 0, .022], 'steel', 12),
        repeat(2, (i) => join(
          box('paddle' + i, [.05, .014, .075], [i ? .10 : -.10, 0, -.03], 'graphite'),
          cyl('roller' + i, .028, .05, [i ? .217 : -.217, 0, .012], 'graphite', 8, 'x'),
        )),
      ),
      // Mk4 converter: a pear-shaped vessel on trunnions, brick at the mouth, coils round the belly.
      () => join(
        solid('vessel', 'revolve([(0,-.235),(.12,-.235),(.20,-.15),(.222,-.04),(.222,.05),(.150,.185),(0,.185)],segs=16)', 'steel'),
        pipe('mouth', .158, .112, .06, [0, 0, .205], 'firebrick', 16),
        cyl('charge', .113, .02, [0, 0, .195], 'molten', 16),
        repeat(3, (i) => cyl('band' + i, .234, .026, [0, 0, -.045 + i * .045], i === 1 ? 'poppy' : 'copper', 16)),
        cyl('trunnion', .05, .62, [0, 0, 0], 'graphite', 10, 'x'),
        cyl('foot', .13, .03, [0, 0, -.24], 'graphite', 12),
      ),
      // Mk5 lid plate: steel outside, brick inside, ribbed. Four copies close over the pool.
      () => join(plate('shell', -.012, .022, 1, 'steel'), plate('lining', .008, .018, .88, 'firebrick', .012),
        repeat(2, (i) => solid('rib' + i, `box(.014,.020,.20) | rot(0,${i ? -16 : 16},0) | move(${i ? .062 : -.062},-.018,.12)`, 'petrol')),
        cyl('hinge', .02, .30, [0, 0, 0], 'graphite', 8, 'x')),
    ][t](),
    motion: (t) => [
      {kind: 'hinge', pivot: [-.415, -.08, -.01], rate: 3.2, base: .17, amp: .13, rest: .03},
      {kind: 'hinge', pivot: [.13, .16, .555], rate: 1.6, base: -.42, amp: .30, rest: 0},
      {kind: 'spin', pivot: [0, .10, .60], rate: 1.1},
      {kind: 'hinge', pivot: [0, .10, .49], rate: .9, base: .42, amp: .42, rest: 0},
      {kind: 'hinge', pivot: [0, -.315, .335], rate: .8, base: .42, amp: .10, rest: -.80, copies: 4, stagger: .35},
    ][t],
  },
  // What glows: coals in the shaft, or the molten pool. It turns slowly, so the lumps and dross drift.
  melt: {
    mesh: (t) => {
      const [r, lumps] = [[.066, 4], [.10, 6], [.188, 4], [.085, 0], [.232, 5]][t];
      return join(
        t === 3 ? box('pool', [.176, .096, .016], [0, 0, 0], 'molten') : cyl('pool', r, .016, [0, 0, 0], 'molten', 16),
        repeat(lumps, (i) => {
          const a = i * 2.4, d = r * (.35 + .11 * (i % 4)), x = (d * Math.cos(a)).toFixed(4), y = (d * Math.sin(a)).toFixed(4);
          return t < 2
            ? solid('coal' + i, `icosphere(${.03 + .006 * (i % 3)},0) | move(${x},${y},.012)`, i % 2 ? 'graphite' : 'molten')
            : solid('dross' + i, `cyl(${.022 + .008 * (i % 3)},.012,segs=6) | move(${x},${y},.006)`, 'brick_dark');
        }),
      );
    },
    motion: (t) => (t === 3
      ? {kind: 'slide', pivot: [0, -.175, .248], axis: [0, 0, 1], rate: .9, amp: .006}
      : {kind: 'spin', pivot: [[-.17, -.04, .445], [.13, .02, .525], [0, .10, .572], null, [0, 0, .298]][t], rate: [.12, .15, -.35, 0, .25][t]}),
  },
};

// The flue mouth smokes while it burns fuel; the electric tiers (Mk3 on) have no flue. The product stands on the
// crown (Mk1, Mk2), the transformer cabinet (Mk3), the gantry (Mk4) or the torch's yoke (Mk5), clear of the melt.
export function anchors(t) {
  const display = [[.11, .04, .4025], [-.165, -.02, .445], [-.32, .10, .682], [0, .10, .858], [0, .32, .838]][t];
  return [
    ...(t < 2 ? [{kind: 'smoke', at: t ? [-.18, .27, .93] : [-.17, .24, .86], size: .5}] : []),
    {kind: 'display', at: display, size: 1},
  ];
}
