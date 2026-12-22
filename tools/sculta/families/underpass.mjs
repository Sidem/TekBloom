// Pair end: an open folded arch, with exposed half-length rails or just the arch for a bent end.
import {join, box} from '../components.mjs';
import {shell, material, tierTop, polygon} from '../belt-components.mjs';
export const block = 'UNDERPASS_IN';
export const label = 'Underpass';
export const tiers = 4;
export const budgetClass = 'belt';

function arch(t,bent=false) {
  const fold=[.055,.065,.075,.09][t];
  // A corner approaches the mouth diagonally: recess its gate at the underground
  // edge, widen the opening and raise the lintel to clear the moving item envelope.
  const inside=bent?.44:.35, clearance=bent?.60:.55, front=bent?-.30:0;
  const profile=[[-.48,0],[-.48,.67-fold],[-.48+fold,.67],[.48-fold,.67],[.48,.67-fold],[.48,0],
    [inside,0],[inside,clearance],[-inside,clearance],[-inside,0]];
  return `arch = extrude2d(${polygon(profile)},-.5,${front}) | rot(90,0,0) | ${material(shell(t))} | ${tierTop}`;
}
export const body = t => join(arch(t),box('right',[.08,.5,.26],[.46,-.25,.13],shell(t))+' | '+tierTop,
  'left = right | mirror(x)');
export const variants = {hood:t=>arch(t,true)};
