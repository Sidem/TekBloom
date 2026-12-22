// Shared rotary borehole drill rig parts for Burner Miner (COAL_MINER) and Electric Miner Mk1-Mk5 (MINER).
// Sculta coordinates: Z up (away from ore), Z = -0.5 is the ore face, Z = +0.5 is the motor roof.
// Game frame when drilling down (-Y): x = u, y = -v, z = w (so Sculta y = -w).
// Keeps the central shaft open for the scrolling helical auger, conical bit and rising ore chunks,
// and keeps [0.29, -0.29] open for the 360-degree status beacon and [-0.26, +0.26] for the coal chimney.
import {box, cyl, pipe, join, repeat} from './components.mjs';

export function derrickBase(postMat, metalMat, reinforced = false) {
  const corners = [[-.38, -.38], [.38, -.38], [-.38, .38], [.38, .38]];
  return join(
    corners.map(([x, y], i) => join(
      box('foot' + i, [.22, .22, .08], [x, y, -.46], 'graphite', .02),
      box('post' + i, [.10, .10, .56], [x, y, -.14], postMat, .015),
      reinforced ? box('brace' + i, [.06, .06, .34], [x * 1.04, y * 1.04, -.14], metalMat, .01) : '',
    )),
    // Perimeter tie beams framing the open borehole collar.
    repeat(2, i => {
      const s = i ? .39 : -.39;
      return join(
        box('tieX' + i, [.54, .12, .06], [0, s, -.465], 'graphite', .012),
        box('tieY' + i, [.12, .54, .06], [s, 0, -.465], 'graphite', .012),
      );
    }),
    // Hollow circular borehole casing ring around the procedural dark shaft throat (r = 0.175).
    pipe('boreCollar', .245, .175, .07, [0, 0, -.465], 'steel', 12),
    // Twin hydraulic feed cylinder housings on +/-X flanks.
    repeat(2, i => {
      const x = i ? .34 : -.34;
      return join(
        cyl('hydCyl' + i, .056, .30, [x, 0, -.02], 'graphite', 10),
        cyl('hydGland' + i, .068, .042, [x, 0, .12], metalMat, 10),
      );
    }),
    // Overhead cooling rotor shroud and status beacon socket collar at [0.29, -0.29].
    pipe('fanShroud', .235, .195, .034, [0, 0, .475], 'graphite', 12),
    cyl('beaconBase', .066, .032, [.29, -.29, .476], 'graphite', 10),
  );
}

// Reciprocating crosshead carriage and rotary chuck; authored at its rest pivot [0, 0, -0.06].
export function yokeMesh(metalMat) {
  return join(
    box('beam', [.72, .14, .07], [0, 0, 0], 'petrol', .015),
    repeat(2, i => cyl('sleeve' + i, .066, .082, [i ? .34 : -.34, 0, 0], 'graphite', 10)),
    // Poppy motion accent strips flanking the chuck on the reciprocating crosshead (D-080: moving parts only).
    box('trimF', [.48, .020, .028], [0, .072, 0], 'poppy', .004),
    box('trimB', [.48, .020, .028], [0, -.072, 0], 'poppy', .004),
    cyl('chuck', .12, .11, [0, 0, -.01], metalMat, 12),
  );
}

// Spinning 4-blade overhead cooling rotor; authored at its pivot [0, 0, 0.494].
export function rotorMesh(hubMat) {
  return join(
    box('bladeX', [.37, .054, .016], [0, 0, 0], 'steel', .004),
    box('bladeY', [.054, .37, .016], [0, 0, .006], 'steel', .004),
    repeat(2, i => box('tipX' + i, [.052, .064, .024], [i ? .166 : -.166, 0, 0], 'poppy', .003)),
    repeat(2, i => box('tipY' + i, [.064, .052, .024], [0, i ? .166 : -.166, .006], 'poppy', .003)),
    cyl('hub', .055, .048, [0, 0, .008], hubMat, 10),
  );
}

export const minerParts = (metalFn, hubFn) => ({
  yoke: {
    mesh: t => yokeMesh(metalFn(t)),
    motion: () => ({kind: 'slide', pivot: [0, 0, -.06], axis: [0, 0, -1], rate: 9.1, amp: .12, rest: 0}),
  },
  rotor: {
    mesh: t => rotorMesh(hubFn(t)),
    motion: () => ({kind: 'spin', pivot: [0, 0, .494], rate: 24}),
  },
});
