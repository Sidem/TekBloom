// Laser Mirror (LASER_MIRROR, 1x1x1, every axis +-.5): a round mirror in an optical mount: a bolted base plate, a graduated turntable and
// a fork that holds the glass, silvered on both sides, at 45 degrees, so that a beam meeting it at the cell's middle goes
// off at a right angle.
import {box, cyl, solid, repeat, join} from '../components.mjs';
import {ends, corners, around, moved} from '../shapes.mjs';

export const block = 'LASER_MIRROR';
export const label = 'Laser Mirror';
export const tiers = 1;
export const budgetClass = 'common';

/** Pieces turned with the glass: authored facing -y, their middle at the cell's. */
const put = (text) => moved('rot(0,0,-45)', text);

export const body = () => join(
  box('foot', [.88, .88, .080], [0, 0, -.460], 'petrol', .04),
  box('plate', [.80, .80, .024], [0, 0, -.410], 'steel', .03),
  corners((x, y, i) => cyl('bolt' + i, .030, .030, [x * .34, y * .34, -.385], 'zinc', 6)),
  // The turntable with its scale.
  cyl('table', .29, .050, [0, 0, -.375], 'ivory', 24),
  cyl('tableEdge', .30, .018, [0, 0, -.385], 'graphite', 24),
  around(12, (a, k) => solid('mark' + k, `box(.050,.012,.006) | move(.255,0,-.349) | rot(0,0,${a})`, k ? 'graphite' : 'poppy')),
  // The fork and its clamps.
  put(join(
    box('yoke', [.80, .11, .060], [0, 0, -.330], 'petrol'),
    ends((s, i) => join(
      box('arm' + i, [.055, .10, .42], [s * .372, 0, -.110], 'petrol'),
      cyl('pin' + i, .046, .080, [s * .365, 0, 0], 'steel', 12, 'x'),
      cyl('knob' + i, .034, .050, [s * .425, 0, 0], 'graphite', 10, 'x'),
    )),
  )),
  // The rim and the glass.
  put(solid('rim', 'pipe(.325,.275,.060,segs=28) | rot(90,0,0)', 'steel')),
  put(solid('glass', 'cyl(.282,.024,segs=28) | rot(90,0,0)', 'zinc')),
  put(ends((s, i) => repeat(2, (k) => solid('shine' + i + k, `box(${.30 - k * .16},.004,.026) | rot(0,-40,0) | move(${-.05 + k * .09},${s * .0135},${.05 - k * .06})`, 'ivory')))),
);
