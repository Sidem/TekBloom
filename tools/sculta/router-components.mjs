// Shared four-way routing gate: Z up, +Y forward, origin at cell centre.
// Floor .14 above cell bottom and header clearance .58 preserve the held item's space.
import {box,cyl,pipe,join,repeat} from './components.mjs';
import {material,polygon,side} from './belt-components.mjs';

const rotate=(source,angle)=>source+(angle?' | rot(0,0,'+angle+')':'');

function header(i,input,filter) {
  // An intake flares down and out, while an outlet is a flat sign-bearing lintel.
  const profile=input?[[.32,.08],[.46,.08],[.40,.33],[.32,.36]]:
    [[.34,.08],[.44,.08],[.44,.28],[.39,.36],[.34,.36]];
  return rotate(side('header'+i,profile,-.35,.35,input&&filter?'copper':'petrol',false),i*90);
}

function arrow(i,input,height=.42) {
  // Recessed, non-animated direction legend; the live last-served chevron sits above it.
  const points=[[-.12,.19],[0,.32],[.12,.19],[.12,.25],[0,.38],[-.12,.25]];
  const p=input?points.map(([x,y])=>[x,.56-y]).reverse():points;
  const span=height===.42?'.419,.424':`${height-.001},${height+.004}`;
  return rotate(`arrow${i} = extrude2d(${polygon(p)},${span}) | ${material(input?'port_in':'port_out')}`,i*90);
}

export function routingBody(kind) {
  const filter=kind==='filter', merger=kind==='merger';
  return join(
    box('deck',[.90,.90,.126],[0,0,-.437],'petrol',.035),
    box('transfer',[.69,.69,.018],[0,0,-.369],'steel',.035),
    repeat(4,i=>box('post'+i,[.12,.12,.72],[(i&1?1:-1)*.40,(i&2?1:-1)*.40,.005],'petrol',.018)),
    repeat(4,i=>header(i,i===2||(merger&&i!==0),filter)),
    box('lid',[.94,.94,.06],[0,0,.39],'ivory',.065),
    // The central plate distinguishes the functions at a glance while leaving room for all four arrows.
    filter?box('scanner',[.24,.24,.055],[0,0,.405],'glass',.035):
      box('hub',[.19,.19,.035],[0,0,.415],merger?'steel':'petrol',.025),
    repeat(4,i=>arrow(i,i===2||(merger&&i!==0)))
  );
}

// Optical sorter rather than a junction box: the exposed cross-shaped scanner assembly,
// ivory outlet housings and dark display panels distinguish it even without active picks.
// The deck and .70-wide, .58-high openings still match the mechanical routing family.
export function filterBody(){
  const cross=[[-.28,-.47],[.28,-.47],[.28,-.28],[.47,-.28],[.47,.28],[.28,.28],
    [.28,.47],[-.28,.47],[-.28,.28],[-.47,.28],[-.47,-.28],[-.28,-.28]];
  return join(
    box('deck',[.90,.90,.126],[0,0,-.437],'petrol',.035),
    box('transfer',[.69,.69,.018],[0,0,-.369],'steel',.035),
    repeat(4,i=>box('post'+i,[.12,.12,.67],[(i&1?1:-1)*.40,(i&2?1:-1)*.40,-.025],'ivory',.02)),
    repeat(4,i=>{
      const input=i===2;
      const profile=input?[[.25,.086],[.46,.086],[.43,.27],[.32,.314],[.25,.314]]:
        [[.26,.08],[.46,.08],[.46,.27],[.40,.32],[.26,.32]];
      return rotate(side('header'+i,profile,-.35,.35,input?'copper':'ivory',false),i*90);
    }),
    // Three permanent recessed item-display faces, with the live item and wildcard drawn above them.
    repeat(4,i=>i===2?'':rotate(box('screen'+i,[.44,.020,.18],[0,.459,.196],'graphite',.008),i*90)),
    `canopy = extrude2d(${polygon(cross)},.30,.36) | ${material('petrol')}`,
    cyl('scannerBase',.175,.07,[0,0,.354],'steel',12),
    pipe('scannerCollar',.172,.125,.055,[0,0,.3925],'copper',12),
    cyl('scannerLens',.123,.042,[0,0,.394],'glass',12),
    repeat(4,i=>arrow(i,i===2,.36))
  );
}
