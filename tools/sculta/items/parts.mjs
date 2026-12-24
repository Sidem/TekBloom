// Made parts: plastic, the motor, electronics, drives, cells and the avionics, after the real components.
import {box, cyl, pipe, solid, repeat, join} from '../components.mjs';
import {ends, corners, around, ball, cone, rod, plateX, plateY, shell, tube} from '../shapes.mjs';

/** A chip package with its legs along both long sides. */
const chip = (n, [x, y, z], w, d, mat = 'graphite') => join(box(n, [w, d, .032], [x, y, z + .020], mat), ends((s, i) => box(n + 'Legs' + i, [w * .86, .024, .012], [x, y + s * (d / 2 + .010), z + .008], 'zinc')));

export const items = {
  /** Pellets are how plastic ships, sheets are how it is used: a stack of three with cut corners. */
  PLASTIC: () => join(
    box('low', [.80, .54, .034], [0, 0, .017], 'plastic', .04), solid('mid', 'box(.80,.54,.034) | bevel(vertical,.04) | rot(0,0,3) | move(0,.005,.054)', 'milk'),
    solid('high', 'box(.80,.54,.034) | bevel(vertical,.04) | rot(0,0,-3) | move(0,0,.091)', 'plastic'), box('tag', [.16, .10, .006], [.26, -.16, .1105], 'poppy'),
  ),
  MOTOR: () => join(
    box('foot', [.40, .34, .036], [.02, 0, .018], 'graphite'), ends((s, i) => box('leg' + i, [.32, .050, .12], [.02, s * .125, .085], 'petrol')),
    cyl('stator', .185, .40, [.02, 0, .235], 'petrol', 18, 'x'),
    // Cooling fins along the housing.
    around(9, (a, k) => solid('fin' + k, `box(.36,.022,.030) | move(0,0,.194) | rot(${a},0,0) | move(.02,0,.235)`, 'petrol'), 20),
    cyl('bell', .192, .036, [-.195, 0, .235], 'steel', 18, 'x'), cyl('cowl', .176, .090, [.262, 0, .235], 'graphite', 16, 'x'),
    cyl('boss', .070, .036, [-.228, 0, .235], 'steel', 12, 'x'), cyl('shaft', .034, .15, [-.31, 0, .235], 'zinc', 10, 'x'),
    box('terminal', [.15, .12, .080], [.02, 0, .455], 'ivory', .02), cyl('gland', .022, .050, [.02, -.080, .450], 'graphite', 8, 'y'),
  ),
  CIRCUIT: () => join(
    box('board', [.64, .64, .022], [0, 0, .014], 'board', .03), corners((x, y, i) => cyl('hole' + i, .024, .026, [x * .27, y * .27, .014], 'gold', 8)),
    chip('main', [.02, .02, .024], .20, .17), chip('side', [-.20, .10, .024], .11, .08),
    repeat(3, (k) => cyl('cap' + k, .030, .070, [.21, .14 - k * .085, .060], k ? 'zinc' : 'solar', 10)),
    box('plug', [.26, .060, .052], [-.05, .255, .050], 'milk'), repeat(5, (k) => box('trace' + k, [.012, .16 - k * .012, .005], [-.10 + k * .045, -.165, .026], 'gold')),
    repeat(3, (k) => box('chipR' + k, [.044, .022, .016], [-.21, -.05 - k * .050, .032], 'coal')), box('edge', [.40, .040, .026], [-.02, -.300, .014], 'gold'),
  ),
  PROCESSOR: () => join(
    box('substrate', [.52, .52, .030], [0, 0, .031], 'board', .02), corners((x, y, i) => box('pins' + i, [.20, .20, .016], [x * .13, y * .13, .008], 'gold')),
    box('spreader', [.40, .40, .024], [0, 0, .056], 'zinc', .05), box('lid', [.33, .33, .024], [0, 0, .074], 'alu', .03),
    box('print', [.16, .030, .004], [0, .060, .0875], 'graphite'), box('printB', [.10, .020, .004], [-.03, .010, .0875], 'graphite'),
    corners((x, y, i) => i ? '' : cyl('corner', .014, .005, [-.12, -.12, .0875], 'poppy', 6)), ends((s, i) => box('smd' + i, [.050, .024, .018], [s * .10, -.225, .054], 'coal')),
  ),
  SERVO: () => join(
    box('case', [.40, .21, .24], [0, 0, .12], 'graphite'), box('caseTop', [.40, .21, .050], [0, 0, .268], 'steel'), box('tabs', [.53, .19, .026], [0, 0, .205], 'graphite'),
    ends((s, i) => cyl('tabHole' + i, .020, .030, [s * .235, 0, .205], 'zinc', 8)),
    box('label', [.24, .214, .11], [-.02, 0, .105], 'ivory'), cyl('boss', .070, .030, [.10, 0, .305], 'steel', 12), cyl('spline', .032, .030, [.10, 0, .330], 'gold', 8),
    shell('horn', [[.336, .070, .34, .030], [.360, .060, .33, .028]], 'plastic', [.10, 0, 0]), cyl('screw', .018, .012, [.10, 0, .364], 'steel', 6),
    tube('lead', [[-.20, .02, .060], [-.25, .02, .050], [-.265, -.08, .015]], .013, 'poppy', 6),
  ),
  /** An electric linear drive: motor beside the screw tube, the bright rod, a clevis at each end. */
  ACTUATOR: () => join(
    cyl('tube', .078, .44, [-.03, 0, .16], 'alu', 14, 'x'), cyl('gland', .088, .040, [-.255, 0, .16], 'graphite', 14, 'x'), cyl('rod', .036, .16, [-.34, 0, .16], 'zinc', 10, 'x'),
    box('gear', [.11, .20, .22], [.235, .045, .16], 'graphite', .02), cyl('motor', .062, .27, [.050, .130, .16], 'petrol', 12, 'x'), cyl('motorCap', .064, .030, [-.095, .130, .16], 'steel', 12, 'x'),
    ends((s, i) => join(box('eyeA' + i, [.090, .022, .10], [s * .375 - .020, .036, .16], 'steel'), box('eyeB' + i, [.090, .022, .10], [s * .375 - .020, -.036, .16], 'steel'), cyl('pin' + i, .022, .10, [s * .390 - .020, 0, .16], 'zinc', 8, 'y'))),
    box('link', [.070, .070, .080], [.310, 0, .16], 'steel'), cyl('mark', .080, .030, [.13, 0, .16], 'poppy', 14, 'x'),
  ),
  BATTERY: () => join(
    box('case', [.36, .30, .40], [0, 0, .20], 'petrol', .03), box('band', [.366, .306, .070], [0, 0, .28], 'charge', .03), box('lid', [.37, .31, .050], [0, 0, .425], 'graphite', .03),
    ends((s, i) => join(cyl('post' + i, .038, .060, [s * .10, 0, .475], i ? 'copper' : 'zinc', 10), cyl('collar' + i, .054, .018, [s * .10, 0, .455], i ? 'poppy' : 'coal', 10))),
    box('label', [.20, .010, .12], [0, -.152, .14], 'ivory'), ends((s, i) => box('lift' + i, [.024, .16, .030], [s * .186, 0, .36], 'rubber')),
  ),
  /** A fuel assembly: a square lattice of clad rods between end fittings, held by spacer grids. */
  FUEL_CELL: () => join(
    repeat(3, (j) => repeat(3, (i) => cyl('rod' + j + i, .030, .54, [(i - 1) * .082, (j - 1) * .082, .39], (i + j) % 2 ? 'zinc' : 'alu', 6))),
    repeat(3, (k) => box('grid' + k, [.266, .266, .034], [0, 0, .20 + k * .19], 'steel')), box('glow', [.170, .170, .30], [0, 0, .39], 'lamp_green'),
    box('foot', [.27, .27, .060], [0, 0, .110], 'graphite', .03), corners((x, y, i) => box('leg' + i, [.050, .050, .080], [x * .095, y * .095, .040], 'steel')),
    box('head', [.27, .27, .050], [0, 0, .675], 'graphite', .03), ends((s, i) => box('ear' + i, [.030, .040, .070], [s * .075, 0, .730], 'steel')), cyl('bail', .017, .18, [0, 0, .760], 'steel', 6, 'x'),
  ),
  DRONE_CELL: () => join(
    box('pack', [.42, .27, .42], [0, 0, .21], 'graphite', .04), box('wrap', [.426, .276, .16], [0, 0, .15], 'ivory', .04), box('stripe', [.429, .279, .024], [0, 0, .245], 'poppy', .04),
    box('lid', [.38, .23, .040], [0, 0, .435], 'steel', .04), ends((s, i) => box('contact' + i, [.080, .070, .018], [s * .10, .040, .462], 'gold')),
    ends((s, i) => box('arm' + i, [.030, .036, .080], [s * .13, -.055, .485], 'rubber')), box('grip', [.29, .044, .030], [0, -.055, .530], 'rubber'),
    repeat(4, (k) => box('level' + k, [.036, .008, .024], [-.075 + k * .050, -.138, .330], k < 3 ? 'lamp_green' : 'coal')),
  ),
  GUIDANCE_MODULE: () => join(
    box('base', [.52, .52, .036], [0, 0, .018], 'graphite', .06), corners((x, y, i) => cyl('bolt' + i, .020, .020, [x * .215, y * .215, .042], 'zinc', 6)),
    cyl('drum', .165, .050, [-.03, .02, .060], 'alu', 18), cyl('sensor', .120, .024, [-.03, .02, .092], 'steel', 16), ball('eye', .062, [-.03, .02, .100], 'lens', 12, 8),
    box('plug', [.17, .070, .050], [0, -.220, .055], 'gold'), box('port', [.070, .15, .040], [.205, .03, .052], 'petrol'), cyl('patch', .036, .016, [.20, .165, .044], 'plastic', 10), box('mark', [.11, .020, .006], [-.03, -.158, .038], 'poppy'),
  ),
  AI_ACCELERATOR: () => join(
    box('board', [.74, .46, .018], [0, 0, .016], 'board'), box('bracket', [.016, .48, .11], [-.375, 0, .055], 'zinc'), box('shroud', [.68, .42, .050], [.010, 0, .050], 'graphite', .02),
    ends((s, i) => join(cyl('ring' + i, .150, .006, [.010 + s * .165, 0, .075], 'steel', 16), cyl('hub' + i, .046, .018, [.010 + s * .165, 0, .084], 'petrol', 8),
      around(6, (a, k) => solid('blade' + i + k, `box(.088,.038,.006) | rot(22,0,0) | move(.088,0,0) | rot(0,0,${a}) | move(${.010 + s * .165},0,.087)`, 'coal')))),
    box('line', [.60, .006, .012], [.010, -.212, .056], 'charge'), box('contacts', [.34, .030, .020], [.06, -.236, .016], 'gold'),
  ),
  AVIONICS: () => join(
    box('case', [.60, .46, .11], [0, 0, .055], 'graphite', 0), repeat(6, (k) => box('fin' + k, [.022, .42, .034], [-.25 + k * .055, 0, .127], 'steel')),
    box('lid', [.20, .42, .018], [.175, 0, .119], 'ivory'), box('mark', [.20, .030, .020], [.175, -.14, .119], 'poppy'),
    repeat(3, (k) => join(cyl('plug' + k, .036, .040, [-.19 + k * .12, -.245, .060], 'gold', 10, 'y'), cyl('socket' + k, .022, .044, [-.19 + k * .12, -.245, .060], 'coal', 8, 'y'))),
    ends((s, i) => box('lampBox' + i, [.024, .010, .020], [.19 + s * .035, -.233, .075], i ? 'lamp_green' : 'lamp_warm')), ends((s, i) => box('tab' + i, [.050, .12, .018], [s * .320, 0, .009], 'steel')),
  ),
};
