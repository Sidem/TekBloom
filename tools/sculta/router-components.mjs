// Belt routers as low, open pieces of the belt line: Z up, +Y forward, origin at cell centre.
// Everything lies at belt height: the deck just under the tread the engine draws over it (router_model.rs), the plate in
// its middle just above that, and four corner guides a hand's breadth over the belt's rails (.26 above the floor).
// Items ride across in the open, so nothing may stand in the cross between the guides.
// Each kind has its own guides and plate, told apart from above:
// - splitter: round teal guides, a steel turntable with one blue way in and three orange ways out;
// - merger: brick-red wedges that funnel forward, an arrow-shaped plate with three blue ways in and one orange way out;
// - filter: square copper posts (each outlet's sign stands on one), a dark plate with a lit scanner slot.
import {box,cyl,pipe,join,repeat} from './components.mjs';
import {material,polygon,side} from './belt-components.mjs';

/** Heights above the cell's floor, as offsets from its centre. */
const at=h=>+(h-.5).toFixed(4);
const DECK=.165, PLATE=.186, MARK=.194, GUIDE=.31;

const rotate=(source,angle)=>source+(angle?' | rot(0,0,'+angle+')':'');
const slab=(name,points,from,to,mat)=>`${name} = extrude2d(${polygon(points)},${at(from)},${at(to)}) | ${material(mat)}`;
const deck=()=>box('deck',[.984,.984,DECK],[0,0,at(DECK/2)],'graphite');

/** A corner guide of outline `points` (the front right corner's) on all four corners, down to the floor in the kind's colour
 * so it tells them apart from the side too. */
const guides=(points,mat)=>repeat(4,i=>rotate(slab('guide'+i,points,0,GUIDE,mat),i*90));

/** The way in or out at port i (0 front, 1 left, 2 back, 3 right): a stem, and a head pointing in or out. */
function way(i,input,from=0,reach=.30) {
  const w=.038, h=.095, l=.125, mat=input?'port_in':'port_out';
  const [[y0,y1],head]=input?[[from+l,reach],[[-h,from+l],[0,from],[h,from+l]]]:
    [[from,reach-l],[[-h,reach-l],[h,reach-l],[0,reach]]];
  return [slab('stem'+i,[[-w,y0],[w,y0],[w,y1],[-w,y1]],PLATE-.01,MARK,mat),
    slab('head'+i,head,PLATE-.01,MARK,mat)].map(part=>rotate(part,i*90));
}

/** The rail that closes a side no belt is joined to (drawn by the engine, front side here): a belt's own, between the guides. */
export const railBody=()=>side('rail',[[.42,0],[.50,0],[.50,.235],[.48,.26],[.42,.26]].map(([y,h])=>[y,at(h)]),-.27,.27,'petrol');

export function splitterBody() {
  const r=.25, arc=repeat(7,k=>k*15*Math.PI/180).map(a=>[+(.496-r*Math.cos(a)).toFixed(4),+(.496-r*Math.sin(a)).toFixed(4)]);
  return join(
    deck(),
    guides([[.496,.496],...arc],'tile'),
    cyl('table',.335,PLATE-.10,[0,0,at((PLATE+.10)/2)],'steel',24),
    pipe('rim',.335,.312,MARK-.10,[0,0,at((MARK+.10)/2)],'tile',24),
    [0,1,3].map(i=>way(i,false)),
    way(2,true,.05),
  );
}

export function mergerBody() {
  const leg=.27;
  const plate=[[-.33,-.33],[.33,-.33],[.33,.10],[.12,.36],[-.12,.36],[-.33,.10]];
  return join(
    deck(),
    guides([[.496,.496],[.496-leg,.496],[.496,.496-leg]],'firebrick'),
    slab('plate',plate,.10,PLATE,'brick_dark'),
    [1,2,3].map(i=>way(i,true,.09,.31)),
    slab('out',[[-.055,-.05],[.055,-.05],[.055,.13],[.15,.13],[0,.34],[-.15,.13],[-.055,.13]],PLATE-.01,MARK+.002,'port_out'),
  );
}

/** The filter's sign for "everything else": a lit star lying on the guide's cap, about its own middle. */
export const starBody=()=>join(repeat(3,i=>rotate(box('ray'+i,[.028,.135,.016],[0,0,0],'charge'),i*60)));

export function filterBody() {
  const a=.496, b=a-.225;
  return join(
    deck(),
    guides([[a,a],[b,a],[b,b],[a,b]],'copper'),
    // A dark inlay in each cap: the sign stands on it.
    repeat(4,i=>rotate(slab('inlay'+i,[[a-.03,a-.03],[b+.03,a-.03],[b+.03,b+.03],[a-.03,b+.03]],GUIDE-.01,GUIDE+.004,'graphite'),i*90)),
    slab('plate',[[-.33,-.33],[.33,-.33],[.33,.33],[-.33,.33]],.10,PLATE,'petrol'),
    // The scanner reads each item from below as it crosses the slot.
    box('slotFrame',[.52,.085,.03],[0,-.25,at(MARK-.015)],'copper'),
    box('slot',[.47,.045,.03],[0,-.25,at(MARK-.011)],'charge'),
    [0,1,3].map(i=>way(i,false)),
  );
}
