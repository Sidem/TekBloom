// Dairy (DAIRY, 2x2x2, every axis +-1): two steel milk tanks on legs, a plate heat exchanger between them, and an open vat in
// front with an agitator turning in the milk. Ports open in the base's walls up to z -.36.
// The product display stands on the walkway between the tanks.
import {box, cyl, pipe, repeat, join} from '../components.mjs';
import {ends, corners, tube, cone} from '../shapes.mjs';
import {lamp, gauge} from '../props.mjs';
import {skid} from '../plant.mjs';

export const block = 'DAIRY';
export const label = 'Dairy';
export const tiers = 1;
export const budgetClass = 'common';

const VAT = [0, -.48];

export const body = () => join(
  skid(2, 2, -1, {deck: 'cement'}),
  ends((s, i) => join(
    // A tank: legs, cone, shell with an insulated belt, head, manhole.
    corners((x, y, k) => box('leg' + i + k, [.044, .044, .22], [s * .54 + x * .24, .42 + y * .24, -.16], 'steel')),
    cone('cone' + i, .10, .38, .14, [s * .54, .42, -.06], 'zinc', 18),
    cyl('tank' + i, .38, .62, [s * .54, .42, .32], 'zinc', 18),
    cyl('jacket' + i, .394, .40, [s * .54, .42, .30], 'ivory', 18),
    cone('head' + i, .38, .20, .13, [s * .54, .42, .695], 'zinc', 18),
    cyl('manhole' + i, .11, .060, [s * .54, .42, .78], 'steel', 12),
    cyl('drain' + i, .036, .16, [s * .54, .42, -.19], 'steel', 8),
    gauge('dial' + i, [s * .54, .030, .34], .070, s * 40),
  )),
  // The heat exchanger between them, its plates pressed in a frame.
  box('pressFrame', [.050, .50, .52], [-.10, .42, .02], 'petrol'),
  repeat(6, (k) => box('plate' + k, [.018, .40, .42], [-.055 + k * .030, .42, .03], k % 2 ? 'steel' : 'zinc')),
  box('pressHead', [.044, .50, .52], [.122, .42, .02], 'poppy'),
  // The walkway, which carries the display.
  box('bridge', [.80, .40, .040], [0, .40, .830], 'steel'),
  ends((s, i) => box('bridgeRail' + i, [.80, .024, .060], [0, .40 + s * .20, .845], 'graphite')),
  ends((s, i) => box('bridgePost' + i, [.040, .040, 1.09], [s * .125, .70, .28], 'steel')),
  // The milk line and the vat.
  tube('line', [[-.54, .10, -.14], [-.54, -.12, -.14], [-.30, -.24, -.14], [-.30, -.44, -.14]], .032, 'steel', 8),
  tube('feed', [[.80, .20, .60], [.80, -.48, .60], [.30, -.48, .60], [.30, -.48, .10]], .030, 'steel', 8),
  pipe('vat', .43, .39, .27, [...VAT, -.115], 'zinc', 24),
  cyl('milk', .392, .020, [...VAT, -.010], 'ivory', 20),
  pipe('rim', .45, .39, .030, [...VAT, .030], 'steel', 24),
  box('bar', [.96, .070, .050], [...VAT, .300], 'steel'),
  ends((s, i) => box('barPost' + i, [.050, .060, .56], [s * .455, VAT[1], .015], 'steel')),
  box('gear', [.18, .16, .13], [...VAT, .385], 'petrol'),
  cyl('drive', .070, .15, [...VAT, .52], 'petrol', 12),
);

export const parts = {
  paddle: {
    mesh: () => join(
      cyl('stem', .018, .34, [0, 0, .12], 'steel', 8),
      box('blade', [.62, .024, .070], [0, 0, 0], 'zinc'),
      box('blade2', [.024, .52, .066], [0, 0, .004], 'zinc'),
    ),
    motion: () => ({kind: 'spin', pivot: [...VAT, .036], rate: 2.4}),
  },
  lamp: lamp([.82, -.82, -.258], 'z', .042),
};

export const anchors = () => [{kind: 'display', at: [0, .40, .853], size: 1}];
