// Containers: the steel drum in every fluid's colour, the science packs (a sealed sample flask in a carrier) and the
// upgrade kits (a hard case), both in their tier's colour.
import {box, cyl, pipe, solid, repeat, join} from '../components.mjs';
import {ends, corners, cone, rod} from '../shapes.mjs';

export const items = {
  EMPTY_BARREL: {dye: 'grey', mesh: () => join(
    cyl('body', .228, .53, [0, 0, .285], 'dye', 18),
    repeat(2, (k) => cyl('chime' + k, .240, .026, [0, 0, k ? .557 : .013], 'steel', 18)),
    repeat(2, (k) => cyl('hoop' + k, .239, .024, [0, 0, .20 + k * .17], 'dye', 18)),
    cyl('lid', .212, .010, [0, 0, .572], 'dye', 16),
    cyl('bung', .044, .024, [.115, -.075, .584], 'zinc', 8), cyl('vent', .024, .020, [-.13, .07, .582], 'zinc', 6),
    box('label', [.17, .020, .13], [0, -.224, .285], 'ivory'),
  )},
  RED_PACK: () => join(
    // The carrier: a foot, two posts and a cap that clamp the flask.
    box('foot', [.36, .36, .050], [0, 0, .025], 'graphite', .06),
    corners((x, y, i) => cyl('post' + i, .014, .46, [x * .135, y * .135, .28], 'zinc', 6)),
    cyl('glass', .125, .33, [0, 0, .235], 'glass_light', 16), cyl('sample', .128, .20, [0, 0, .165], 'tier_lamp', 16),
    cyl('ring', .134, .022, [0, 0, .275], 'zinc', 16),
    box('cap', [.36, .36, .040], [0, 0, .425], 'tier', .06), cyl('neck', .070, .060, [0, 0, .475], 'graphite', 12),
    pipe('grip', .080, .054, .030, [0, 0, .520], 'steel', 12),
  ),
  GREEN_KIT: {tier: 1, mesh: () => join(
    box('shellLow', [.70, .42, .17], [0, 0, .105], 'tier', .05), box('shellTop', [.70, .42, .13], [0, 0, .270], 'tier', .05),
    box('seal', [.685, .405, .018], [0, 0, .198], 'graphite', .05),
    corners((x, y, i) => box('bumper' + i, [.080, .080, .33], [x * .325, y * .185, .165], 'graphite', .02)),
    ends((s, i) => box('latch' + i, [.070, .030, .10], [s * .20, -.216, .200], 'steel')),
    box('plate', [.18, .012, .080], [0, -.213, .285], 'ivory'),
    ends((s, i) => box('arm' + i, [.030, .036, .070], [s * .13, 0, .365], 'steel')), box('grip', [.30, .050, .036], [0, 0, .410], 'rubber'),
  )},
};
const fluids = {CRUDE: 'crude', NAPHTHA: 'naphtha', DIESEL: 'diesel', HEAVY_OIL: 'heavy_oil', ACID: 'acid', LUBRICANT: 'lubricant', HYDROGEN: 'hydrogen', OXYGEN: 'oxygen',
  PURE_WATER: 'pure_water', ROCKET_FUEL: 'rocket_fuel', RAW_GAS: 'raw_gas', METHANE: 'methane', ETHANE: 'ethane', LPG: 'lpg', ETHYLENE: 'ethylene', LYE: 'lye'};
export const aliases = {
  ...Object.fromEntries(Object.entries(fluids).map(([name, dye]) => [name + '_BARREL', ['EMPTY_BARREL', dye]])),
  GREEN_PACK: ['RED_PACK', 1], BLUE_PACK: ['RED_PACK', 2], VIOLET_PACK: ['RED_PACK', 3], GOLD_PACK: ['RED_PACK', 4],
  BLUE_KIT: ['GREEN_KIT', 2], VIOLET_KIT: ['GREEN_KIT', 3], GOLD_KIT: ['GREEN_KIT', 4],
};
