// Modular elevator frame, shared by rising and descending columns. The scrolling spine and end treads remain
// procedural; a carried item's own swing scales the authored tray, never a free-running idle animation.
import {join, box} from '../components.mjs';
import {shell, side, polygon, material} from '../belt-components.mjs';
export const block = 'LIFT';
export const label = 'Belt Lift';
export const tiers = 4;
export const budgetClass = 'belt';

function frame(t, foot, head) {
  // The posts join the two terminal rails without an overlapping series of boxes. Middle pieces stack seamlessly.
  // Folded, tapered terminal arms keep the silhouette and port clearance at a low triangle count.
  const profile = foot ? [[-.5,0],[.20,0],[-.38,.26]] : [[-.46,0],[-.38,0]];
  if(head) profile.push([-.38,.92],[.5,1.26],[-.46,1]);
  else profile.push([-.38,1],[-.46,1]);
  return join(box('spine',[.92,.20,1],[0,.34,.5],shell(t)),
    side('right',profile,.42,.50,shell(t)), 'left = right | mirror(x)');
}
export const body = t => frame(t,true,true);
export const variants = {foot:t=>frame(t,true,false), head:t=>frame(t,false,true), middle:t=>frame(t,false,false)};

// Tray origin is the item path's floor at the climbing belt face; positive game Z extends toward the item.
function carrier(t) {
  const channel=[[-.25,-.03],[.25,-.03],[.25,.08],[.23,0],[-.23,0],[-.25,.08]];
  return join(`tray = extrude2d(${polygon(channel)},0,.4) | rot(90,0,0) | ${material(shell(t))}`,
    // Fit the lip between the cheeks, sitting on the floor. No overlapping exterior
    // coplanar faces at its ends (the old full-width lip fought the tray's sides).
    box('lip',[.46,.03,.08],[0,-.385,.04],'tier'));
}
export const attachments = {carrier:{mesh:carrier,budgetClass:'item'}};
