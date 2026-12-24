// Research Center Mk1-Mk5 (RESEARCH_CENTER, 2x2x2, every axis +-1): an observatory on a laboratory: windows all round a white lab, on its
// roof a dome that turns with its telescope while it researches; each Mk sets another instrument on the roof's corners.
// Ports open in all four walls below z -.36.
import {box, cyl, solid, repeat, join} from '../components.mjs';
import {ends, corners, cone, plateX, still, r4} from '../shapes.mjs';
import {bolts, skid} from '../plant.mjs';
import {lamp} from '../props.mjs';

export const block = 'RESEARCH_CENTER';
export const label = 'Research Center';
export const tiers = 5;
export const budgetClass = 'rare';

const DECK = -.27, ROOF = .235, W = 1.66, SPRING = .36;
/** The dome's profile from its foot up, [radius, height over it]. */
const DOME = [[.640, 0], [.625, .16], [.565, .32], [.460, .455], [.310, .550], [.150, .600], [.010, .615]];

export const body = (t) => join(
  skid(2, 2, -1, {deck: 'cement'}),
  // The laboratory: a white house, posts between its windows, a flat roof with a parapet.
  box('lab', [W, W, ROOF - DECK - .04], [0, 0, (ROOF + DECK) / 2 - .02], 'ivory'),
  box('labFoot', [W + .05, W + .05, .070], [0, 0, DECK + .035], 'graphite'),
  ends((s, i) => join(
    repeat(4, (k) => box('postX' + i + k, [.070, .040, .43], [r4(-W / 2 + .035 + k * (W - .07) / 3), s * (W / 2 + .014), DECK + .275], 'petrol')),
    repeat(4, (k) => box('postY' + i + k, [.040, .070, .43], [s * (W / 2 + .014), r4(-W / 2 + .035 + k * (W - .07) / 3), DECK + .275], 'petrol')),
  )),
  box('roof', [W + .14, W + .14, .060], [0, 0, ROOF - .030], 'petrol', .05),
  box('roofMark', [W + .152, W + .152, .022], [0, 0, ROOF - .030], 'tier', .055),
  box('roofDeck', [W + .04, W + .04, .012], [0, 0, ROOF + .003], 'zinc', .04),
  // The drum the dome turns on.
  cyl('drum', .640, SPRING - ROOF - .020, [0, 0, (SPRING + ROOF) / 2 - .010], 'ivory', 28),
  cyl('drumRail', .690, .030, [0, 0, SPRING - .026], 'steel', 28),
  bolts('drumBolt', 12, .665, [0, 0, ROOF + .014], .018),
  // The front right corner has the lamp; the others fill up Mk by Mk.
  t >= 1 && join(
    cyl('mast', .022, .70, [-.76, .76, ROOF + .35], 'steel', 8),
    ends((s, i) => box('boom' + i, [.24, .018, .018], [-.76, .76, ROOF + .50 + i * .12], 'steel')),
    ends((s, i) => cone('cup' + i, .034, .020, .040, [-.76 + s * .110, .76, ROOF + .655], 'zinc', 8)),
    box('vane', [.018, .13, .070], [-.76, .80, ROOF + .555], 'poppy'),
  ),
  t >= 2 && join(
    cyl('dishPost', .030, .18, [.74, .74, ROOF + .09], 'steel', 8),
    solid('dish', `cone(.045,.190,.085,segs=18) | cut(cone(.030,.172,.085,segs=18) | move(0,0,.014)) | rot(48,0,-45) | move(.74,.74,${r4(ROOF + .24)})`, 'ivory'),
    solid('dishFeed', `cyl(.012,.17,segs=6) | move(0,0,.10) | rot(48,0,-45) | move(.74,.74,${r4(ROOF + .24)})`, 'steel'),
  ),
  t >= 3 && join(
    box('chiller', [.27, .30, .22], [-.72, -.72, ROOF + .115], 'ivory', .02),
    cyl('chillerFan', .095, .024, [-.72, -.72, ROOF + .232], 'graphite', 14),
    repeat(3, (k) => box('louvre' + k, [.276, .22, .020], [-.72, -.72, ROOF + .055 + k * .050], 'graphite')),
  ),
  t >= 4 && ends((s, i) => box('halo' + i, [i ? .034 : 1.30, i ? 1.30 : .034, .018], [i ? .845 : 0, i ? 0 : .845, ROOF + .016], 'charge')),
);

const arc = (dr) => [...DOME.slice(0, 6).map(([r, z]) => [-(r + dr), z + dr * z]), ...DOME.slice(0, 6).reverse().map(([r, z]) => [-(r - .020), z - .020 * z - .004])];
export const parts = {
  /** The dome with its open slit and the telescope that looks out of it, turning together. */
  dome: {
    mesh: (t) => join(
      solid('shell', `revolve([${[...DOME, ...DOME.slice().reverse().map(([r, z]) => [r * .95, z * .95]), DOME[0]].map(([r, z]) => `(${r4(r)},${r4(z)})`)}],segs=28) | cut(box(.30,.80,.70) | move(0,-.44,.36))`, 'ivory'),
      ends((s, i) => plateX('slit' + i, arc(.022), s * .165, .034, 'steel')),
      cyl('ring', .652, .030, [0, 0, .015], 'petrol', 28),
      // The telescope: a tube with a dew cap, its counterweight behind, on a fork.
      solid('tube', 'cyl(.105,.56,segs=16) | rot(48,0,0) | move(0,-.300,.280)', 'zinc'),
      solid('cap', 'pipe(.122,.100,.10,segs=16) | rot(48,0,0) | move(0,-.500,.460)', t >= 2 ? 'poppy' : 'petrol'),
      solid('lens', 'cyl(.098,.010,segs=16) | rot(48,0,0) | move(0,-.492,.453)', 'glass'),
      solid('finder', 'cyl(.026,.30,segs=8) | rot(48,0,0) | move(0,-.255,.420)', 'graphite'),
      box('fork', [.30, .16, .16], [0, -.12, .080], 'petrol'),
    ),
    motion: (t) => ({kind: 'sway', pivot: [0, 0, SPRING], rate: .30 + t * .05, amp: 1.1, base: 0, rest: .5}),
  },
  /** Its windows, lit while it works, and dark glass when it does not. */
  windows: {mesh: () => box('glass', [W + .016, W + .016, .19], [0, 0, 0], 'glass'), motion: still([0, 0, DECK + .315])},
  lights: {mesh: () => box('light', [W + .022, W + .022, .13], [0, 0, 0], 'lamp_warm'), motion: still([0, 0, DECK + .315], true)},
  lamp: lamp([.76, -.76, ROOF + .021], 'z', .050),
};
