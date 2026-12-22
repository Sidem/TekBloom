// Torch (TORCH): frontier-TekBloom sconce torch shared by handheld, floor and wall placements.
// Shaft/brazier spans Sculta z = -0.437..+0.25 (hand grip at z = -0.195), leaving z = +0.25..+0.34
// for the two live glowing TORCH_EMBER crown parts that anchor moving flames in hand and world.
import {box, cyl, pipe, join, repeat} from '../components.mjs';

export const block = 'TORCH';
export const label = 'Torch';
export const tiers = 1;
export const budgetClass = 'common';

export function body() {
  return join(
    // Copper pommel cap & lower tapered dark hardwood shaft (6 mm radial step clears shaftLo).
    cyl('pommel', .052, .044, [0, 0, -.415], 'copper', 10),
    cyl('shaftLo', .046, .11, [0, 0, -.345], 'firebrick', 10),
    // Grip sleeve (centered at z = -0.195 for avatars/tool_hold.rs) bounded by copper rings (6 mm step clears shaftHi).
    cyl('ringLo', .062, .022, [0, 0, -.295], 'copper', 10),
    cyl('grip', .055, .190, [0, 0, -.195], 'petrol', 10),
    cyl('ringHi', .062, .022, [0, 0, -.095], 'copper', 10),
    // Upper hardwood shaft flaring into iron drip guard & blackened fire-cup.
    cyl('shaftHi', .056, .22, [0, 0, .022], 'firebrick', 10),
    cyl('dripGuard', .092, .034, [0, 0, .142], 'graphite', 10),
    pipe('fireCup', .095, .062, .072, [0, 0, .192], 'petrol', 10),
    // Four wrought-iron brazier cage ribs cradling the live glowing ember crown.
    repeat(4, i => {
      const a = i * Math.PI / 2;
      return box('rib' + i, [.020, .020, .108], [Math.cos(a) * .086, Math.sin(a) * .086, .242], 'graphite', .003);
    }),
  );
}

// Floor pedestal socket resting flush on cell bottom (z = 0..0.042).
function floorSocket() {
  return join(
    cyl('base', .078, .028, [0, 0, .014], 'graphite', 10),
    pipe('collar', .066, .044, .024, [0, 0, .034], 'copper', 10),
  );
}

// Wall-mount sconce bracket (wall sits at game +Z = Sculta -Y, centered at canonical WALL_PIVOT).
function sconce() {
  return join(
    box('plate', [.13, .044, .28], [0, -.478, -.06], 'petrol', .012),
    box('studHi', [.036, .022, .036], [0, -.452, .03], 'copper', .004),
    box('studLo', [.036, .022, .036], [0, -.452, -.15], 'copper', .004),
    box('arm', [.044, .145, .044], [0, -.395, -.06], 'graphite', .006),
    'ring = pipe(.068,.048,.056,segs=10) | rot(25.2,0,0) | move(0,-.315,-.05) | mat("graphite",color=(0.16078,0.2,0.2))',
  );
}

export const variants = {floor_socket: floorSocket, sconce};
