// Conveyor rails: continuous folded straights and mitered corners. The engine retains the moving tread, end stops and Mk studs.
// The five-point cross-section keeps both rails at 48 exported triangles and leaves the .84-wide item path open.
import {join} from '../components.mjs';
import {shell, material, tierTop, side} from '../belt-components.mjs';

export const block = 'BELT';
export const label = 'Conveyor Belt';
export const tiers = 4;
export const budgetClass = 'belt';

export function body(t) {
  // Angled outer folds deepen by Mk without changing the original 1 x .26 x 1 envelope.
  const fold = [.025,.04,.055,.07][t];
  const profile = [[.42,0],[.50,0],[.50,.26-fold],[.48,.26],[.42,.26]];
  const polygon = '[' + profile.map(p=>'('+p.join(',')+')').join(',') + ']';
  return join(
    'right = extrude2d('+polygon+',-.5,.5) | rot(90,0,0) | '+material(shell(t))
      +' | '+tierTop,
    'left = right | mirror(x)',
  );
}

// Left-entry northbound corner. Three mitered segments follow the original tread tangents; the other hand
// is the same symmetric rail rotated 90 degrees. Both ends meet the straight rail at its original width.
function corner(t) {
  const points = r => [0,30,60,90].map((deg,i) => {
    const a=deg*Math.PI/180, radius=i===0||i===3?r:r/Math.cos(Math.PI/12);
    return [-.5+radius*Math.cos(a),.5-radius*Math.sin(a)].map(v=>+v.toFixed(5));
  });
  const polygon='['+points(.92).concat(points(1).reverse()).map(p=>'('+p.join(',')+')').join(',')+']';
  return 'rail = extrude2d('+polygon+',0,.26) | '+material(shell(t))+' | '+tierTop;
}
// One incline works both ways by a half turn. The continuous belt sits on the chassis; its scroll stays procedural.
function ramp(t) {
  const rail=[[-.5,.10],[.5,1.10],[.5,1.26],[-.5,.26]];
  return join(side('chassis',[[-.5,0],[.5,0],[.5,1.10],[-.5,.10]],-.42,.42,'graphite',false),
    side('right',rail,.42,.50,shell(t)), 'left = right | mirror(x)');
}
export const variants = {corner, ramp};
