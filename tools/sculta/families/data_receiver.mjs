// Data Receiver (DATA_RECEIVER, 1x1x1, every axis +-.5): a small dish on a cabinet: the bowl with its feed on three struts looks out of the
// front, and marks of light climb the cabinet's window while it reads.
import {box, cyl, solid, repeat, join} from '../components.mjs';
import {corners, around, rod} from '../shapes.mjs';
import {rising} from '../plant.mjs';
import {lamp} from '../props.mjs';

export const block = 'DATA_RECEIVER';
export const label = 'Data Receiver';
export const tiers = 1;
export const budgetClass = 'common';

/** Turns a piece that looks up +z to look out of the front and a little up, its middle at the mount. */
const facing = (text) => text.replaceAll(' | mat(', ' | rot(72,0,0) | move(0,.02,.150) | mat(');

export const body = () => join(
  box('foot', [.92, .92, .080], [0, 0, -.460], 'petrol', .04),
  box('plate', [.84, .84, .024], [0, 0, -.410], 'steel', .03),
  corners((x, y, i) => cyl('bolt' + i, .030, .030, [x * .36, y * .36, -.385], 'zinc', 6)),
  // The cabinet with its window, the mount on top.
  box('cabinet', [.36, .32, .34], [0, .12, -.230], 'ivory', .02),
  box('window', [.18, .012, .27], [0, -.044, -.235], 'graphite'),
  box('cabinetTop', [.40, .36, .030], [0, .12, -.045], 'petrol', .02),
  cyl('post', .050, .17, [0, .15, .050], 'steel', 12),
  box('mount', [.12, .12, .12], [0, .120, .150], 'petrol'),
  facing(join(
    solid('bowl', 'cone(.10,.330,.13,segs=26) | cut(cone(.075,.305,.13,segs=26) | move(0,0,.022)) | move(0,0,.085)', 'ivory'),
    solid('rim', 'pipe(.340,.308,.020,segs=26) | move(0,0,.150)', 'poppy'),
    cyl('boss', .055, .050, [0, 0, .050], 'steel', 14),
    around(3, (a, k) => { const t = (a * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t); return rod('strut' + k, [.29 * c, .29 * s, .140], [.024 * c, .024 * s, .300], .008, 'steel', 5); }, 90),
    cyl('feed', .042, .070, [0, 0, .310], 'graphite', 12),
    cyl('eye', .028, .012, [0, 0, .272], 'charge', 10),
  )),
);

export const parts = {
  bits: rising([0, -.050, -.325], 3, .080, (k, z) => box('bit' + k, [.13 - k * .020, .014, .032], [0, 0, z], 'charge_flow'), 1.6),
  lamp: lamp([.22, -.36, -.386], 'z', .034),
};
