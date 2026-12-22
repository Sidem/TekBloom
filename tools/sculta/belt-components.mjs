// Shared conveyor casing colours and extruded side profiles (Sculta Z up, positive Y forward).
import {preview} from './components.mjs';
export const shell = t => t < 2 ? 'petrol' : 'ivory';
export const material = key => 'mat("' + key + '",color=(' + preview(key).join(',') + '))';
export const tierTop = material('tier').replace(/\)$/,',faces=top)');
export const polygon = points => '[' + points.map(p=>'('+p.join(',')+')').join(',') + ']';
// Profile in (forward, height) extruded across the width, then brought into the game's authoring frame.
export function side(name, points, from, to, mat, accent=true) {
  return `${name} = extrude2d(${polygon(points)},${from},${to}) | rot(90,0,0) | rot(0,0,90) | ${material(mat)}`
    +(accent?' | '+tierTop:'');
}
