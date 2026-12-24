// Weather Station (WEATHER_STATION, 1x1 and 3 high, z in +-1.5): an instrument mast as weather services build them: a louvred screen for the
// thermometer, a dial box, a cross arm with the rain gauge and the sunshine recorder's glass ball, spinning cups and a
// vane that turns into the wind. All of it moves by registry motions.
import {box, cyl, solid, repeat, join} from '../components.mjs';
import {ends, corners, around, cone, ball, plateY, rod, still} from '../shapes.mjs';

export const block = 'WEATHER_STATION';
export const label = 'Weather Station';
export const tiers = 1;
export const budgetClass = 'common';

export const body = () => join(
  box('pad', [.92, .92, .090], [0, 0, -1.455], 'cement', .04),
  box('padPlate', [.42, .42, .030], [0, 0, -1.396], 'steel', .02),
  corners((x, y, i) => cyl('bolt' + i, .026, .030, [x * .165, y * .165, -1.368], 'zinc', 6)),
  // The mast with its three struts.
  cyl('mast', .042, 2.32, [0, 0, -.22], 'zinc', 12),
  around(3, (a, k) => { const t = (a * Math.PI) / 180; return rod('strut' + k, [.33 * Math.cos(t), .33 * Math.sin(t), -1.41], [.03 * Math.cos(t), .03 * Math.sin(t), -.80], .018, 'steel', 6); }, 30),
  cyl('collar', .070, .050, [0, 0, -.800], 'steel', 12),
  // The logger box on the mast.
  box('logger', [.26, .15, .30], [0, -.105, -1.06], 'ivory', .02),
  box('loggerDoor', [.21, .012, .24], [0, -.184, -1.06], 'petrol'),
  // The screen: double louvres in a white box under a sloping roof.
  box('screenCore', [.36, .36, .40], [0, 0, -.42], 'graphite'),
  corners((x, y, i) => box('screenPost' + i, [.050, .050, .46], [x * .200, y * .200, -.42], 'ivory')),
  repeat(6, (k) => solid('slat' + k, `loft([(0,[(-.215,-.215),(.215,-.215),(.215,.215),(-.215,.215)]),(.044,[(-.186,-.186),(.186,-.186),(.186,.186),(-.186,.186)])]) | move(0,0,${(-.615 + k * .066).toFixed(3)})`, 'ivory')),
  box('screenFloor', [.47, .47, .030], [0, 0, -.655], 'ivory'),
  box('screenRoof', [.52, .52, .036], [0, 0, -.172], 'ivory', .03),
  box('screenCap', [.44, .44, .030], [0, 0, -.140], 'zinc', .03),
  // The dial box, facing the front.
  box('case', [.31, .19, .31], [0, -.030, .260], 'petrol', .02),
  solid('bezel', 'pipe(.135,.106,.030,segs=22) | rot(90,0,0) | move(0,-.135,.260)', 'steel'),
  cyl('dial', .110, .024, [0, -.125, .260], 'ivory', 22, 'y'),
  solid('needle', 'box(.014,.012,.085) | move(0,0,.032) | rot(0,38,0) | move(0,-.142,.260)', 'poppy'),
  cyl('pin', .016, .020, [0, -.144, .260], 'steel', 8, 'y'),
  // The cross arm: the rain gauge on the right, the glass ball in its bowl on the left.
  box('arm', [.80, .040, .040], [0, 0, .560], 'steel'),
  ends((s, i) => rod('armStay' + i, [s * .030, 0, .47], [s * .22, 0, .545], .012, 'steel', 5)),
  cyl('rain', .075, .20, [.355, 0, .680], 'zinc', 14),
  solid('rainRim', 'pipe(.088,.066,.030,segs=14) | move(.355,0,.790)', 'steel'),
  cyl('rainMark', .078, .030, [.355, 0, .700], 'poppy', 14),
  cone('sunBowl', .040, .088, .050, [-.355, 0, .610], 'steel', 14),
  ball('sunBall', .078, [-.355, 0, .690], 'glass_light', 12, 8),
  // The bearings of the cups and the vane.
  cyl('bearing', .052, .070, [0, 0, .930], 'steel', 12),
  cyl('spindle', .013, .42, [0, 0, 1.16], 'steel', 8),
);

export const parts = {
  cups: {
    mesh: () => join(
      cyl('hub', .040, .070, [0, 0, 0], 'petrol', 12),
      around(3, (a, k) => join(
        solid('arm' + k, `cyl(.009,.25,segs=6) | rot(0,90,0) | move(.150,0,0) | rot(0,0,${a})`, 'steel'),
        solid('cup' + k, `cone(.026,.076,.080,segs=12) | rot(90,0,0) | move(.300,0,0) | rot(0,0,${a})`, k ? 'ivory' : 'poppy'),
      )),
    ),
    motion: () => ({kind: 'spin', pivot: [0, 0, 1.03], rate: 3.1}),
  },
  vane: {
    mesh: () => join(
      cyl('sleeve', .026, .13, [0, 0, 0], 'petrol', 10),
      cyl('shaft', .011, .66, [.030, 0, .020], 'steel', 6, 'x'),
      solid('nose', 'cone(.038,.006,.11,segs=10) | rot(0,90,0) | move(.385,0,.020)', 'graphite'),
      plateY('tail', [[-.16, .034], [-.24, .150], [-.44, .150], [-.40, .034], [-.40, .006], [-.44, -.110], [-.24, -.110], [-.16, .006]], 0, .016, 'ivory'),
    ),
    motion: () => ({kind: 'sway', pivot: [0, 0, 1.30], rate: .55, amp: .65, base: .9, rest: .9}),
  },
  lamp: {
    mesh: () => join(cyl('foot', .036, .020, [0, 0, 0], 'steel', 10), cone('light', .028, .016, .046, [0, 0, .032], 'status_lamp', 10)),
    motion: still([.09, -.050, .424]),
  },
};
