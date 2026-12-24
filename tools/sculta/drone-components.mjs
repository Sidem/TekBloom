// The drone port's live pieces, per Mk: `rig` (what stands on the deck and carries the status lamps) and `head` (what moves):
// Mk1 a windsock, Mk2 a wind gauge's cups, Mk3 a radar dish, Mk4 a scanner bar, Mk5 one wind screen.
// `factory/process/hangar_view.rs` poses them; its HEADS and SCREENS constants match the points named here.
// Frame (Z up): `rig` has the port's own origin, `head` turns about z at its own origin (the screen hinges about x there,
// standing up along +z with its inner face towards -y).
import {box, cyl, pipe, solid, repeat, join} from './components.mjs';

/** The deck's top on every Mk, and the corner the mast of Mk1 to Mk3 stands in. */
export const DECK = .23;
export const MAST = 1.37;

const pick = (list) => (t) => list[t]();
const corners = (fn) => repeat(4, (i) => fn(i % 2 ? 1 : -1, i > 1 ? 1 : -1, i));

const rig = pick([
  // A timber mast and three lanterns on posts.
  () => join(
    cyl('mast', .040, 1.07, [MAST, MAST, DECK + .535], 'timber', 8),
    cyl('mastFoot', .075, .08, [MAST, MAST, DECK + .035], 'steel', 8),
    repeat(3, (k) => cyl('lash' + k, .048, .035, [MAST, MAST, .52 + k * .25], 'rope', 8)),
    corners((x, y, i) => i === 3 ? null : join(
      box('post' + i, [.06, .06, .22], [x * MAST, y * MAST, DECK + .11], 'timber_dark'),
      cyl('tray' + i, .058, .02, [x * MAST, y * MAST, DECK + .23], 'steel', 8),
      cyl('flame' + i, .036, .08, [x * MAST, y * MAST, DECK + .28], 'status_lamp', 8),
      solid('hood' + i, `cone(.066,.02,.05,segs=8) | move(${x * MAST},${y * MAST},${DECK + .345})`, 'steel'),
      pipe('grip' + i, .022, .012, .014, [x * MAST, y * MAST, DECK + .375], 'steel', 6),
    )),
  ),
  // A steel mast in a collar and three bent lamp posts.
  () => join(
    cyl('mast', .032, 1.00, [MAST, MAST, DECK + .50], 'steel', 10),
    cyl('sleeve', .050, .34, [MAST, MAST, DECK + .165], 'petrol', 10),
    cyl('collar', .062, .04, [MAST, MAST, DECK + .35], 'copper', 10),
    box('box', [.12, .09, .16], [MAST - .06, MAST, DECK + .60], 'poppy', .015),
    corners((x, y, i) => i === 3 ? null : join(
      cyl('stem' + i, .024, .26, [x * MAST, y * MAST, DECK + .13], 'petrol', 8),
      cyl('stemRing' + i, .040, .03, [x * MAST, y * MAST, DECK + .02], 'copper', 8),
      box('arm' + i, [.13, .13, .026], [x * (MAST - .045), y * (MAST - .045), DECK + .273], 'petrol', .02),
      cyl('lamp' + i, .048, .035, [x * (MAST - .07), y * (MAST - .07), DECK + .2425], 'status_lamp', 10),
    )),
  ),
  // A tapered pylon with insulators for the dish, and three glowing coils.
  () => join(
    solid('mast', `cone(.075,.040,.78,segs=8) | move(${MAST},${MAST},${DECK + .39})`, 'petrol'),
    repeat(3, (k) => cyl('shed' + k, .088 - k * .008, .028, [MAST, MAST, DECK + .30 + k * .085], 'ivory', 12)),
    cyl('table', .075, .04, [MAST, MAST, DECK + .80], 'copper', 12),
    corners((x, y, i) => i === 3 ? null : join(
      cyl('core' + i, .034, .30, [x * MAST, y * MAST, DECK + .15], 'ivory', 8),
      repeat(4, (k) => cyl('coil' + i + k, .056, .026, [x * MAST, y * MAST, DECK + .045 + k * .052], 'copper', 10)),
      solid('ball' + i, `sphere(.060,segs=10) | move(${x * MAST},${y * MAST},${DECK + .325})`, 'status_lamp'),
    )),
  ),
  // Three slim beacons; the fourth corner has the cab, which is part of the body.
  () => join(
    corners((x, y, i) => i === 1 ? null : join(
      cyl('stem' + i, .030, .34, [x * MAST, y * MAST, DECK + .17], 'ivory', 8),
      cyl('stemRing' + i, .046, .03, [x * MAST, y * MAST, DECK + .010], 'copper', 8),
      cyl('lamp' + i, .040, .09, [x * MAST, y * MAST, DECK + .385], 'status_lamp', 8),
      cyl('lampCap' + i, .046, .018, [x * MAST, y * MAST, DECK + .439], 'copper', 8),
    )),
  ),
  // Four buds on curved copper stems.
  () => join(
    corners((x, y, i) => join(
      cyl('stem' + i, .024, .30, [x * MAST, y * MAST, DECK + .15], 'copper', 8),
      ...repeat(2, (k) => solid('leaf' + i + k, `cone(.012,.060,.12,segs=4) | rot(${k ? 52 : -52},0,0) | move(0,${k ? -.055 : .055},0) | rot(0,0,${x * y * 45}) | move(${x * MAST},${y * MAST},${DECK + .13})`, 'petrol')),
      solid('cup' + i, `cone(.026,.066,.07,segs=8) | move(${x * MAST},${y * MAST},${DECK + .325})`, 'ivory'),
      solid('bud' + i, `sphere(.058,segs=10) | move(${x * MAST},${y * MAST},${DECK + .375})`, 'status_lamp'),
    )),
  ),
]);

const head = pick([
  // The windsock, filled along +x from its hoop, sagging a little.
  () => join(
    cyl('swivel', .026, .10, [0, 0, 0], 'steel', 8),
    solid('hoop', 'pipe(.112,.094,.022,segs=12) | rot(0,90,0) | move(.085,0,0)', 'copper'),
    repeat(2, (k) => box('stay' + k, [.085, .012, .012], [.043, 0, k ? .040 : -.040], 'steel')),
    repeat(4, (k) => solid('sock' + k, `cone(${(.100 - k * .014).toFixed(3)},${(.084 - k * .014).toFixed(3)},.136,segs=10) | rot(0,${90 + 4 + k * 4},0) | move(${(.165 + k * .138).toFixed(3)},0,${(-.004 - k * k * .010 - k * .008).toFixed(4)})`, k % 2 ? 'ivory' : 'poppy')),
  ),
  // Three cups on arms.
  () => join(
    cyl('hub', .034, .08, [0, 0, 0], 'copper', 10),
    solid('cap', 'cone(.034,.008,.04,segs=10) | move(0,0,.06)', 'copper'),
    repeat(3, (k) => join(
      solid('arm' + k, `box(.19,.014,.014) | move(.115,0,0) | rot(0,0,${k * 120})`, 'steel'),
      solid('cup' + k, `cone(.066,.020,.066,segs=10) | rot(90,0,0) | move(.235,.02,0) | rot(0,0,${k * 120})`, 'poppy'),
    )),
  ),
  // A dish on its yoke, looking along -y and a little up.
  () => join(
    cyl('turntable', .070, .035, [0, 0, .018], 'petrol', 12),
    repeat(2, (k) => box('yoke' + k, [.024, .060, .17], [k ? .085 : -.085, 0, .110], 'copper')),
    solid('dish', 'cone(.090,.255,.080,segs=16) | rot(68,0,0) | move(0,-.050,.215)', 'ivory'),
    solid('dishRim', 'pipe(.268,.244,.022,segs=16) | rot(68,0,0) | move(0,-.088,.230)', 'copper'),
    solid('back', 'cyl(.070,.09,segs=10) | rot(68,0,0) | move(0,.020,.187)', 'petrol'),
    solid('feed', 'cyl(.012,.20,segs=6) | rot(68,0,0) | move(0,-.155,.257)', 'steel'),
    solid('horn', 'cyl(.032,.045,segs=8) | rot(68,0,0) | move(0,-.245,.293)', 'poppy'),
  ),
  // A scanner bar on a turning column.
  () => join(
    cyl('column', .040, .12, [0, 0, .06], 'petrol', 10),
    box('bar', [.66, .070, .115], [0, 0, .175], 'ivory', .03),
    box('barFace', [.60, .016, .070], [0, -.034, .175], 'graphite'),
    repeat(5, (k) => box('slot' + k, [.075, .014, .030], [-.23 + k * .115, -.0385, .175], k === 2 ? 'poppy' : 'copper')),
    repeat(2, (k) => box('fin' + k, [.018, .10, .150], [k ? .335 : -.335, .005, .175], 'copper', .01)),
  ),
  // One wind screen: a framed panel with a glazed upper half and a ribbed foot on its hinge.
  () => join(
    solid('panel', 'extrude2d([(-.44,.02),(.44,.02),(.33,.72),(-.33,.72)],-.012,.012) | rot(90,0,0)', 'ivory'),
    solid('pane', 'extrude2d([(-.345,.30),(.345,.30),(.29,.65),(-.29,.65)],-.016,.016) | rot(90,0,0)', 'glass'),
    repeat(2, (k) => solid('stile' + k, `box(.030,.040,.70) | rot(0,${k ? -8.9 : 8.9},0) | move(${k ? .378 : -.378},0,.37)`, 'steel')),
    box('head', [.66, .040, .030], [0, 0, .712], 'steel'),
    box('mid', [.76, .040, .030], [0, 0, .275], 'steel'),
    box('mark', [.70, .030, .050], [0, 0, .20], 'poppy'),
    box('foot', [.86, .040, .040], [0, 0, .035], 'steel'),
    cyl('hinge', .030, .74, [0, 0, 0], 'petrol', 8, 'x'),
  ),
]);

export const live = {rig: {mesh: rig, budgetClass: 'common'}, head: {mesh: head, budgetClass: 'common'}};
