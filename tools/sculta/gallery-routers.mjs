// Real routing gallery: three live flows, a sorter with three distinct feeds, and an ejector
// in every heading, beside their idle counterparts. No fake items or animation state.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {initSync,Game} from '../../web/src/wasm/engine.js';

export const routerGallery='artifacts/sculta/TekBloom-Routers.ocworld';
export const routerFamilies=['splitter','merger','filter','belt_ejector'];
export const routerLabels=['Splitter','Merger','Filter','Belt Ejector'];
export const Y=141;
const STEP=[[0,-1],[1,0],[0,1],[-1,0]], GAP=12;
export const routerSpots=[
  ...routerLabels.flatMap((kind,k)=>[true,false].flatMap((working,r)=>
    Array.from({length:4},(_,dir)=>({kind,working,dir,x:dir*GAP,z:-(k*2+r)*GAP})))),
  // Put the filter directly beside the splitter for a readable side-by-side review.
  ...['Splitter','Filter','Merger','Belt Ejector'].map((kind,k)=>({kind,working:true,dir:0,x:3+k*8,z:14})),
];
export const routerCentre=[18.5,Y+8,-35];
const walk=(p,d,k=1)=>[p[0]+STEP[d][0]*k,p[1],p[2]+STEP[d][1]*k];
const opposite=d=>(d+2)%4;

export function writeRouterGallery(){
  initSync({module:readFileSync(new URL('../../web/src/wasm/engine_bg.wasm',import.meta.url))});
  const g=Game.new_creative(42,4);
  const step=n=>{for(let i=0;i<n;i++){
    g.update(1/60);g.begin_work();while(g.work_step()){}while(g.next_event()){}while(g.next_static_box_event()){}
  }};
  for(let i=0;i<10000&&!g.ready();i++)step(1);
  assert(g.ready());
  const block=name=>{const id=Array.from({length:g.block_count()},(_,i)=>i).find(i=>g.block_name(i)===name);assert(id!==undefined,name);return id;};
  const item=name=>{const id=[...g.creative_items()].find(i=>g.item_name(i)===name);assert(id!==undefined,name);return id;};
  const belt=block('Conveyor Belt'),box=block('Storage Box'),concrete=block('Concrete'),merger=block('Merger');
  const iron=item('Iron Ingot'), copper=item('Copper Ingot'), steel=item('Steel Ingot');
  g.toggle_fly();g.teleport(...routerCentre);step(100);
  g.fill_blocks(-7,Y,-91,43,Y+4,23,block('Air'));
  g.fill_blocks(-7,Y-1,-91,43,Y-1,23,concrete);
  g.skip_time(((.45-g.time_of_day()+1)%1)*g.day_seconds());
  const sources=[],sinks=[],ejectors=[];
  const place=(p,bid,dir=0)=>{g.place_at(...p,bid,dir);assert.equal(g.block_at(...p),bid,'Placement '+[p,bid,dir]);};
  const input=(p,side,kind,working)=>{
    place(walk(p,side),belt,opposite(side));
    if(working){const at=walk(p,side,2);place(at,box);sources.push({at,item:kind});}
  };
  const output=(p,side,kinds,working)=>{
    place(walk(p,side),belt,side);
    if(working){const at=walk(p,side,2);place(at,box);sinks.push({at,kinds});}
  };
  for(const {kind,working,dir,x,z} of routerSpots){
    const p=[x,Y,z], back=opposite(dir),left=(dir+3)%4,right=(dir+1)%4;
    place(p,block(kind),dir);
    if(kind==='Merger'){
      input(p,back,iron,working);input(p,left,copper,working);input(p,right,steel,working);
      output(p,dir,[iron,copper,steel],working);
    }else if(kind==='Filter'){
      // The upstream merger alternates all three feeds, so picks and the wildcard stay visible in motion.
      if(working){
        const feed=walk(p,back,3);place(feed,merger,dir);
        place(walk(p,back),belt,dir);place(walk(p,back,2),belt,dir);
        input(feed,back,steel,true);input(feed,left,iron,true);input(feed,right,copper,true);
      }else input(p,back,steel,false);
      g.filter_pick(...p,iron,1);g.filter_pick(...p,copper,2);
      output(p,dir,[steel],working);output(p,left,[iron],working);output(p,right,[copper],working);
    }else if(kind==='Splitter'){
      input(p,back,iron,working);
      // The idle ones lead straight on only, so their unused sides show the rail.
      for(const side of working?[dir,left,right]:[dir])output(p,side,[iron],working);
    }else{
      input(p,back,iron,working);
      if(working)ejectors.push(walk(p,back,2));
    }
    const tag=[x+4,Y,z+4];place(tag,block('Sign'));
    g.edit_sign(...tag,kind+'\n'+'NESW'[dir]+' '+(working?'Flow':'Idle'),0x17343b,0xf2e6cf);
  }
  for(const {at,item} of sources)assert(g.stock_at(...at,item,1200)>0,'Empty source '+at);
  const count=(at,item)=>{const a=g.box_slots(...at);return [...a].reduce((n,v,i)=>n+(i%2===0&&v===item?a[i+1]:0),0);};
  const before=ejectors.map(at=>count(at,iron));
  g.run_ticks(1200);
  for(const {at,kinds} of sinks){
    for(const id of kinds)assert(count(at,id)>0,'No '+g.item_name(id)+' at '+at);
    const slots=g.box_slots(...at);
    for(let i=0;i<slots.length;i+=2)if(slots[i+1])assert(kinds.includes(slots[i]),'Unexpected item at '+at);
  }
  ejectors.forEach((at,i)=>assert(count(at,iron)<before[i],'Ejector source did not drain '+at));
  g.select_slot(1);g.run_ticks(1);
  g.teleport(7.5,Y+5,23.1);g.set_look(0,-.31);step(10);
  mkdirSync('artifacts/sculta',{recursive:true});
  writeFileSync(routerGallery,gzipSync(g.save()));
  console.log('Saved',routerGallery,routerSpots.length,'stations,',sinks.length,'verified deliveries,',ejectors.length,'active ejectors');
  g.free();
}
