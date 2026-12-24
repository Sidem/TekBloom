// Drone Port Mk1-Mk5 (DRONE_PORT, 3x3x1, game x/z in +-1.5, y in +-.5): a service house with the landing deck for its
// roof. Mk1 a plank stage over a barn, Mk2 a riveted steel pad with a roller shutter, Mk3 charging pads fed by a row of
// transformers, Mk4 an instrument deck with a glazed cab, Mk5 a vertiport whose wind screens fold in over its drones.
// Its ports open in the back and both sides (process/port_mouth.rs: jambs and lintels .40 to .50 out from a cell's middle,
// up to z .14, a lamp on them at .155), so the house keeps to +-1.45 there and the deck starts at .185; the front, -y, is
// free. The engine draws the banded plinth below z -.34. Drones stand on the deck at the places in
// process/hangar_view.rs (BERTHS), whose marks are painted here.
// The live pieces (masts, lamps, screens) are drone-components.mjs.
import {box, cyl, pipe, solid, repeat, join} from '../components.mjs';
import {strut} from '../quarry-components.mjs';
import {loft, plateZ} from '../forester-components.mjs';
import {DECK, live} from '../drone-components.mjs';

export const block = 'DRONE_PORT';
export const label = 'Drone Port';
export const tiers = 5;
export const budgetClass = 'common';

const ends = (fn) => repeat(2, (i) => fn(i ? 1 : -1, i));
const corners = (fn) => repeat(4, (i) => fn(i % 2 ? 1 : -1, i > 1 ? 1 : -1, i));
/** Something at each of the eight places round the deck's middle, the front right one left out when `skip`. */
const berths = (r, fn, skip = false) => [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]]
  .map(([x, y], i) => skip && i === 1 ? null : fn(x * r, y * r, i));
/** How deep a front piece reaches into the wall behind it, by material, so no two hidden backs share a plane. */
const SINK = {timber: .010, timber_light: .014, steel: .018, copper: .022, ivory: .026, petrol: .030, poppy: .034, graphite: .038, tier: .042, glass: .046, lamp_warm: .050, rubber: .054};
const WALL = 1.45;
/** A board `w` by `h` on the front wall, standing `proud` of it. */
const front = (name, [w, h], [x, z], proud, mat, bevel = 0) =>
  box(name, [w, proud + SINK[mat], h], [x, -(WALL + (proud - SINK[mat]) / 2), z], mat, bevel);
/** A round plate on the front wall. */
const dial = (name, r, [x, z], proud, mat, seg = 16) =>
  cyl(name, r, proud + SINK[mat], [x, -(WALL + (proud - SINK[mat]) / 2), z], mat, seg, 'y');
/** The house's walls and corner posts, and the deck's slab. */
const house = (wall, post, slab) => join(
  box('house', [2.90, 2.90, .53], [0, 0, -.0825], wall),
  corners((x, y, i) => box('corner' + i, [.09, .09, .515], [x * 1.435, y * 1.435, -.0815], post)),
  box('slab', [2.96, 2.96, .030], [0, 0, .200], slab),
);
/** The landing ring and its H, painted on a deck whose top is at `z`. */
const mark = (z, ring, letter) => join(
  pipe('ring', .50, .435, .012, [0, 0, z], ring, 20),
  ends((s, i) => box('stem' + i, [.075, .42, .012], [s * .135, 0, z], letter)),
  box('bar', [.20, .075, .012], [0, 0, z], letter),
);
/** Half a disc on the front wall, its flat side down on the sill. */
const half = (name, r, proud, mat, z = -.31) => solid(name, `extrude2d([${repeat(13, (k) => `(${(Math.cos(k * Math.PI / 12) * r).toFixed(4)},${(Math.sin(k * Math.PI / 12) * r).toFixed(4)})`)}],${-SINK[mat]},${proud}) | rot(90,0,0) | move(0,${-WALL},${z})`, mat);
const octagon = (r) => repeat(8, (k) => [Math.cos((k + .5) * Math.PI / 4) * r, Math.sin((k + .5) * Math.PI / 4) * r].map((v) => +v.toFixed(4)));

const bodies = [
  () => join(
    house('timber_dark', 'timber', 'timber_dark'),
    // The deck: planks laid across, held by curbs, straps in the tier's colour at their ends.
    repeat(11, (k) => box('plank' + k, [2.88, .250, .030], [0, -1.30 + k * .26, .2125], k % 2 ? 'timber' : 'timber_light')),
    ends((s, i) => join(
      box('curb' + i, [2.98, .085, .080], [0, s * 1.445, .2305], 'timber'),
      ends((t, k) => box('curbStrap' + i + k, [.07, .095, .084], [t * 1.18, s * 1.445, .2355], 'tier')),
    )),
    mark(.2275, 'ivory', 'ivory'),
    // Rope mats for its four drones.
    corners((x, y, i) => join(
      pipe('mat' + i, .30, .24, .016, [x * .88, y * .88, .2295], 'rope', 12),
      cyl('matEye' + i, .10, .016, [x * .88, y * .88, .2295], 'rope', 10),
    )),
    // The front: a board wall with a barn door, a ladder, a crate and a barrel.
    repeat(4, (k) => front('stud' + k, [.08, .50], [[-1.26, -.62, .62, 1.38][k], -.082], .018, 'timber')),
    ends((s, i) => join(
      front('door' + i, [.46, .44], [s * .245, -.112], .026, 'timber_light'),
      ends((t, k) => front('rail' + i + k, [.44, .055], [s * .245, -.115 + t * .165], .034, 'timber')),
      strut('brace' + i, [s * .06, -1.4655, -.24], [s * .43, -1.4655, .01], [.05, .036], 'timber'),
      front('hinge' + i, [.13, .022], [s * .39, .050], .040, 'steel'),
    )),
    front('doorRail', [1.18, .035], [0, .135], .030, 'steel'),
    ends((s, i) => box('stile' + i, [.032, .032, .64], [-1.03 + s * .10, -1.482, -.03], 'timber')),
    repeat(5, (k) => box('rung' + k, [.20, .024, .026], [-1.03, -1.482, -.27 + k * .12], 'timber')),
    front('crate', [.24, .22], [.84, -.215], .040, 'timber_light'),
    front('crateBand', [.25, .035], [.84, -.215], .046, 'copper'),
    cyl('barrelHalf', .10, .28, [1.14, -1.40, -.190], 'poppy', 12),
    repeat(2, (k) => cyl('barrelHoop' + k, .106, .025, [1.14, -1.40, -.262 + k * .14], 'steel', 12)),
  ),
  () => join(
    house('steel', 'petrol', 'petrol'),
    // The deck: nine riveted plates with gaps, poppy corner angles round every place.
    repeat(9, (k) => box('plate' + k, [.965, .965, .0225], [(k % 3 - 1) * .985, (Math.floor(k / 3) - 1) * .985, .2175], k % 2 ? 'steel' : 'graphite', .03)),
    corners((x, y, i) => corners((u, v, k) => cyl('rivet' + i + k, .022, .010, [x * .985 + u * .42, y * .985 + v * .42, .2325], 'copper', 6))),
    mark(.2275, 'ivory', 'poppy'),
    berths(.95, (x, y, i) => join(
      box('tickX' + i, [.24, .045, .010], [x, y, .2285], 'ivory'),
      box('tickY' + i, [.045, .24, .0125], [x, y, .2285], 'ivory'),
    )),
    // The front: a roller shutter between pilasters, a drum of fuel and its hose.
    ends((s, i) => join(
      front('pilaster' + i, [.12, .51], [s * .74, -.080], .034, 'petrol'),
      front('stripe' + i, [.132, .06], [s * .74, .035], .040, 'tier'),
      front('stripeLow' + i, [.132, .06], [s * .74, -.215], .040, 'tier'),
    )),
    front('shutterBox', [1.36, .085], [0, .122], .043, 'copper'),
    repeat(7, (k) => front('slat' + k, [1.35, .050], [0, .045 - k * .052], k % 2 ? .020 : .012, 'ivory')),
    front('shutterFoot', [1.34, .034], [0, -.316], .028, 'poppy'),
    dial('reelRim', .165, [-1.08, -.08], .026, 'poppy'),
    dial('hose', .135, [-1.08, -.08], .034, 'rubber'),
    dial('reelHub', .055, [-1.08, -.08], .042, 'copper', 10),
    cyl('tank', .115, .56, [1.10, -1.375, -.05], 'ivory', 14, 'x'),
    repeat(2, (k) => cyl('tankBand' + k, .121, .035, [.96 + k * .28, -1.375, -.05], 'petrol', 14, 'x')),
    repeat(2, (k) => box('saddle' + k, [.05, .09, .19], [.96 + k * .28, -1.44, -.245], 'graphite')),
  ),
  () => join(
    house('petrol', 'copper', 'petrol'),
    box('deck', [2.86, 2.86, .0225], [0, 0, .2175], 'graphite', .12),
    // Bus bars from the ring in the middle to a charging pad at each place.
    pipe('hub', .52, .40, .022, [0, 0, .2285], 'copper', 20),
    cyl('hubEye', .33, .014, [0, 0, .2285], 'ivory', 16),
    berths(.95, (x, y, i) => join(
      solid('bus' + i, `box(${(Math.hypot(x, y) - .45).toFixed(4)},.065,.014) | move(${((Math.hypot(x, y) + .45) / 2).toFixed(4)},0,0) | rot(0,0,${(Math.atan2(y, x) * 180 / Math.PI).toFixed(2)}) | move(0,0,.2285)`, 'copper'),
      cyl('pad' + i, .275, .020, [x, y, .2285], 'ivory', 10),
      pipe('padRing' + i, .205, .160, .026, [x, y, .2285], 'charge', 8),
      cyl('padEye' + i, .070, .026, [x, y, .2285], 'copper', 6),
    )),
    // The front: a bank of three transformers behind a guard rail, with a switch panel either side.
    front('bay', [1.62, .46], [0, -.10], .010, 'graphite'),
    repeat(3, (k) => join(
      cyl('core' + k, .095, .42, [-.52 + k * .52, -1.385, -.115], 'ivory', 12),
      repeat(3, (n) => cyl('coil' + k + n, .125, .080, [-.52 + k * .52, -1.360, -.26 + n * .125], 'copper', 10)),
      cyl('bushing' + k, .045, .06, [-.52 + k * .52, -1.400, .115], 'ivory', 8),
    )),
    repeat(2, (k) => cyl('guard' + k, .014, 1.66, [0, -1.490, -.05 - k * .17], 'poppy', 6, 'x')),
    ends((s, i) => join(
      front('panel' + i, [.42, .38], [s * 1.11, -.09], .022, 'ivory'),
      front('panelBand' + i, [.430, .045], [s * 1.11, .035], .028, 'tier'),
      dial('meter' + i, .060, [s * 1.02, -.065], .030, 'petrol', 10),
      dial('meterB' + i, .060, [s * 1.20, -.065], .030, 'petrol', 10),
      front('switch' + i, [.045, .10], [s * 1.11, -.20], .038, 'poppy'),
    )),
  ),
  () => join(
    house('petrol', 'ivory', 'ivory'),
    // The deck: an ivory octagon in petrol, a lift platform in the middle, lit studs to steer by.
    box('deck', [2.88, 2.88, .0225], [0, 0, .2175], 'petrol', .16),
    plateZ('octagon', octagon(1.42), .2225, .020, 'ivory'),
    plateZ('inner', octagon(.66), .2275, .0215, 'petrol'),
    pipe('lift', .48, .44, .022, [0, 0, .2350], 'copper', 24),
    cyl('platform', .445, .022, [0, 0, .2310], 'steel', 24),
    repeat(8, (k) => solid('chevron' + k, `box(.10,.045,.014) | move(.375,0,0) | rot(0,0,${k * 45}) | move(0,0,.2400)`, k % 2 ? 'graphite' : 'poppy')),
    berths(.95, (x, y, i) => join(
      pipe('spot' + i, .25, .215, .012, [x, y, .2305], 'petrol', 12),
      cyl('spotEye' + i, .045, .016, [x, y, .2305], 'copper', 8),
    ), true),
    repeat(8, (k) => cyl('guide' + k, .030, .022, [+(Math.cos(k * Math.PI / 4 + .39) * .57).toFixed(4), +(Math.sin(k * Math.PI / 4 + .39) * .57).toFixed(4), .2330], 'charge', 6)),
    // The control cab in the front right corner, with the scanner's pedestal on its roof.
    box('cabFoot', [.70, .70, .13], [1.06, -1.06, DECK + .065], 'petrol', .10),
    loft('cabGlass', [[DECK + .13, .60, .60, .12], [DECK + .42, .70, .70, .13]], 'glass')
      + ' | move(1.06,-1.06,0)',
    repeat(8, (k) => solid('cabMullion' + k, `box(.030,.030,.305) | rot(-9.3,0,0) | move(0,.334,0) | rot(0,0,${k * 45}) | move(1.06,-1.06,${DECK + .275})`, 'ivory')),
    box('cabSill', [.690, .690, .034], [1.06, -1.06, DECK + .144], 'lamp_warm', .13),
    box('cabRoof', [.78, .78, .05], [1.06, -1.06, DECK + .445], 'ivory', .15),
    box('cabRoofTrim', [.70, .70, .03], [1.06, -1.06, DECK + .484], 'petrol', .13),
    cyl('pedestal', .070, .12, [1.06, -1.06, DECK + .555], 'copper', 12),
    // The front: the control room behind a band of glass.
    front('sill', [2.30, .15], [-.14, -.258], .034, 'ivory'),
    front('room', [2.24, .24], [-.14, -.060], .006, 'lamp_warm'),
    repeat(6, (k) => front('window' + k, [.300, .13], [-1.07 + k * .372, -.095], .014, 'glass')),
    repeat(7, (k) => front('mullion' + k, [.035, .25], [-1.256 + k * .372, -.060], .028, 'ivory')),
    front('brow', [2.34, .055], [-.14, .085], .042, 'copper'),
    front('browBand', [2.32, .028], [-.14, .130], .036, 'tier'),
    repeat(3, (k) => front('vent' + k, [.26, .026], [1.22, -.25 + k * .06], .024, 'copper')),
    front('hatch', [.24, .20], [1.22, .02], .018, 'steel'),
  ),
  () => join(
    house('ivory', 'petrol', 'ivory'),
    // The deck: a dark round of charging plates, a ring of light and the landing mark in its middle.
    cyl('disc', 1.42, .024, [0, 0, .2185], 'petrol', 32),
    pipe('discRim', 1.42, 1.385, .028, [0, 0, .2185], 'steel', 32),
    repeat(6, (k) => { const a = k * Math.PI / 3, [x, y] = [+(.80 * Math.cos(a)).toFixed(4), +(.80 * Math.sin(a)).toFixed(4)]; return join(
      cyl('pad' + k, .29, .012, [x, y, .2290], 'graphite', 10),
      pipe('padRing' + k, .24, .205, .016, [x, y, .2290], 'zinc', 8),
      cyl('padEye' + k, .070, .018, [x, y, .2290], 'charge', 6),
    ); }),
    pipe('halo', .46, .42, .022, [0, 0, .2285], 'charge', 24),
    mark(.2345, 'steel', 'poppy').replace('pipe(0.5,', 'pipe(0.4,').replace('0.435', '0.36'),
    repeat(8, (k) => solid('lug' + k, `box(.86,.06,.050) | move(0,1.336,0) | rot(0,0,${k * 45}) | move(0,0,.245)`, 'steel')),
    // The front: a lit hangar door between two round tanks.
    front('gate', [1.20, .44], [0, -.095], .010, 'lamp_warm'),
    repeat(5, (k) => front('gateBar' + k, [.045, .45], [-.60 + k * .30, -.095], .030, 'petrol')),
    repeat(3, (k) => front('gateRail' + k, [1.22, .030], [0, -.300 + k * .205], .024, 'steel')),
    front('gateBrow', [1.34, .060], [0, .140], .044, 'petrol'),
    front('gateMark', [1.20, .022], [0, .140], .050, 'poppy'),
    ends((s, i) => join(
      cyl('tank' + i, .13, .40, [s * .98, -1.350, -.10], 'zinc', 16),
      repeat(2, (k) => cyl('tankBand' + i + k, .137, .030, [s * .98, -1.350, -.19 + k * .18], 'tier', 16)),
      cyl('tankCap' + i, .100, .03, [s * .98, -1.350, .113], 'petrol', 16),
      front('niche' + i, [.34, .46], [s * .98, -.10], .008, 'petrol'),
    )),
  ),
];
export const body = (t) => bodies[t]();
export const attachments = live;

export {DECK};
