// Chemical Plant (CHEMICAL_PLANT, 3x2x3, x +-1.5, y +-1, z +-1.5): a pilot plant in glass and steel: a packed glass column in its
// frame, a round flask over a burner and an open vat whose stirrer hangs from a bridge, with three dosing tanks in front.
// Ports open in the base below z -.86. The product display stands on the column.
import {box, cyl, solid, repeat, join} from '../components.mjs';
import {ends, corners, around, ball, tube, rod, cone, still} from '../shapes.mjs';
import {lamp} from '../props.mjs';
import {skid, flame, motor, rising} from '../plant.mjs';

export const block = 'CHEMICAL_PLANT';
export const label = 'Chemical Plant';
export const tiers = 1;
export const budgetClass = 'rare';

const DECK = -.77, COL = [-.88, .24], FLASK = [.04, -.32], VAT = [.86, .24];

export const body = () => join(
  skid(3, 2, -1.5, {deck: 'cement'}),
  // The column: a steel kettle, two lengths of glass between flanges, the condenser on top.
  cyl('kettleFoot', .40, .08, [...COL, DECK + .04], 'graphite', 20),
  cyl('kettle', .36, .36, [...COL, DECK + .26], 'zinc', 20),
  cone('kettleTop', .36, .25, .10, [...COL, DECK + .49], 'zinc', 20),
  cyl('glass', .215, .82, [...COL, .16], 'glass_light', 18),
  repeat(3, (k) => cyl('flange' + k, .262, .050, [...COL, -.22 + k * .385], 'steel', 18)),
  cyl('condenser', .235, .16, [...COL, .65], 'ivory', 18),
  cyl('stand', .20, .040, [...COL, .745], 'steel', 16),
  corners((x, y, i) => box('post' + i, [.050, .050, 1.36], [COL[0] + x * .44, COL[1] + y * .44, DECK + .68], 'petrol')),
  repeat(2, (k) => join(
    ends((s, i) => box('tieX' + k + i, [.93, .040, .050], [COL[0], COL[1] + s * .44, -.10 + k * .66], 'petrol')),
    ends((s, i) => box('tieY' + k + i, [.040, .93, .050], [COL[0] + s * .44, COL[1], -.10 + k * .66], 'petrol')),
  )),
  tube('vapour', [[COL[0] + .22, COL[1], .65], [-.24, COL[1], .65], [FLASK[0], FLASK[1], .52], [FLASK[0], FLASK[1], .32]], .034, 'zinc', 8),
  // Under the flask, its burner.
  cyl('burnerFoot', .13, .040, [...FLASK, DECK + .02], 'graphite', 14),
  cyl('burner', .050, .13, [...FLASK, DECK + .10], 'steel', 10),
  tube('side', [[FLASK[0] + .06, FLASK[1], .24], [.40, -.20, .24], [.52, .04, -.02]], .028, 'zinc', 8),
  // The vat and the bridge its stirrer hangs from.
  cyl('vat', .50, .64, [...VAT, DECK + .33], 'ivory', 24),
  cyl('vatFoot', .53, .08, [...VAT, DECK + .04], 'graphite', 24),
  cyl('vatMark', .508, .060, [...VAT, DECK + .46], 'poppy', 24),
  cyl('mix', .455, .024, [...VAT, -.110], 'leaf', 24),
  solid('vatLip', `pipe(.530,.455,.050,segs=24) | move(${VAT},-.105)`, 'steel'),
  ends((s, i) => box('bridgePost' + i, [.060, .060, 1.26], [VAT[0], VAT[1] + s * .585, DECK + .63], 'petrol')),
  box('bridge', [.11, 1.25, .070], [...VAT, .50], 'petrol'),
  motor('drive', [...VAT, .70], .10, .26, 'z', 'ivory'),
  // Three dosing tanks on one stand.
  box('rack', [.80, .26, .080], [.92, -.70, DECK + .04], 'graphite'),
  repeat(3, (k) => join(
    cyl('dose' + k, .098, .28, [.67 + k * .25, -.70, DECK + .22], ['zinc', 'ivory', 'petrol'][k], 14),
    cone('doseTop' + k, .098, .035, .050, [.67 + k * .25, -.70, DECK + .385], 'steel', 14),
    cyl('doseBand' + k, .102, .024, [.67 + k * .25, -.70, DECK + .30], 'steel', 14),
  )),
);

export const parts = {
  /** The flask in its ring on three legs, a mesh of its own. */
  flask: {mesh: () => join(
    ball('flask', .27, [...FLASK, -.08], 'glass_light', 18, 12),
    cyl('neck', .085, .16, [...FLASK, .22], 'glass_light', 12),
    cyl('neckFlange', .125, .036, [...FLASK, .31], 'steel', 14),
    solid('ring', `pipe(.300,.255,.040,segs=18) | move(${FLASK},-.16)`, 'steel'),
    around(3, (a, k) => { const t = (a * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t); return rod('leg' + k, [FLASK[0] + .28 * c, FLASK[1] + .28 * s, -.16], [FLASK[0] + .33 * c, FLASK[1] + .33 * s, DECK], .020, 'steel', 6); }, 30),
  ), motion: still([0, 0, 0])},
  burner: flame([...FLASK, -.595], .046),
  bubbles: rising([...COL, -.12], 4, .11, (k, z) => ends((s, i) => ball('bubble' + k + i, .036, [s * .10, (i + k) % 2 ? -.196 : .196, z], 'glass_light', 7, 5)), 1.2),
  stirrer: {
    mesh: () => join(
      cyl('stem', .024, .52, [0, 0, .25], 'zinc', 8),
      repeat(2, (k) => solid('blade' + k, `box(.76,.090,.018) | rot(22,0,0) | rot(0,0,${k * 90}) | move(0,0,${.012 + k * .004})`, 'steel')),
      cyl('hub', .055, .070, [0, 0, .020], 'steel', 10),
      ends((s, i) => ball('foam' + i, .045, [s * .30, s * .20, -.045], 'leaf', 8, 5)),
    ),
    motion: () => ({kind: 'spin', pivot: [...VAT, -.050], rate: 3.0}),
  },
  lamp: lamp([-1.28, -.80, DECK + .012], 'z', .046),
};
export const anchors = () => [{kind: 'display', at: [...COL, .765], size: 1}];
