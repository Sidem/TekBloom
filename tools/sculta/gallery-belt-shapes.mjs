// Real save: both ramp directions, standalone/stacked lifts and straight/bent underpass pairs.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {initSync,Game} from '../../web/src/wasm/engine.js';

export const shapeGallery='artifacts/sculta/TekBloom-Belt-Shapes.ocworld';
export const Y=141;
const STEP=[[0,-1],[1,0],[0,1],[-1,0]], GAP=10;
const cases=['Ramp up','Ramp down','Lift up','Lift down','Pass straight','Pass left','Pass right'];
export const shapeSpots=[
  ...cases.flatMap((kind,k)=>[true,false].flatMap((working,r)=>
    Array.from({length:16},(_,col)=>({kind,working,tier:Math.floor(col/4),dir:col%4,x:col*GAP,z:-(k*2+r)*GAP})))),
  // A small entrance display makes all three families visible immediately, without flying across the grid.
  {kind:'Ramp up',working:true,tier:0,dir:0,x:0,z:20},
  {kind:'Lift up',working:true,tier:1,dir:0,x:6,z:20},
  {kind:'Pass right',working:true,tier:2,dir:0,x:12,z:20},
];
export const shapeCentre=[75.5,Y+9,-65];
const walk=(p,d,k=1,h=0)=>[p[0]+STEP[d][0]*k,p[1]+h,p[2]+STEP[d][1]*k];

export function writeShapeGallery(){
  initSync({module:readFileSync(new URL('../../web/src/wasm/engine_bg.wasm',import.meta.url))});
  const g=Game.new_creative(42,4);
  const step=n=>{for(let i=0;i<n;i++){
    g.update(1/60);g.begin_work();while(g.work_step()){}while(g.next_event()){}while(g.next_static_box_event()){}
  }};
  for(let i=0;i<10000&&!g.ready();i++)step(1);
  assert(g.ready());
  const block=name=>{const id=Array.from({length:g.block_count()},(_,i)=>i).find(i=>g.block_name(i)===name);assert(id!==undefined,name);return id;};
  const belt=block('Conveyor Belt'),lift=block('Belt Lift'),pass=block('Underpass'),box=block('Storage Box'),concrete=block('Concrete');
  const iron=[...g.creative_items()].find(i=>g.item_name(i)==='Iron Ingot');
  assert(iron!==undefined);
  g.toggle_fly();g.teleport(...shapeCentre);step(100);
  g.fill_blocks(-5,Y,-135,155,Y+4,5,block('Air'));
  g.fill_blocks(-5,Y-1,-135,155,Y-1,5,concrete);
  g.fill_blocks(-5,Y,6,20,Y+4,30,block('Air'));
  g.fill_blocks(-5,Y-1,6,20,Y-1,30,concrete);
  g.skip_time(((.45-g.time_of_day()+1)%1)*g.day_seconds());
  const sources=[],sinks=[];
  const place=(p,bid,tier,dir)=>{
    g.place_item_at(...p,g.machine_item(bid,tier),dir);
    assert.equal(g.block_at(...p),bid,'Placement '+[p,bid,tier,dir]);
  };
  const support=p=>{if(p[1]>Y)g.fill_blocks(p[0],Y,p[2],p[0],p[1]-1,p[2],concrete);};
  const storage=p=>{support(p);g.place_at(...p,box,0);assert.equal(g.block_at(...p),box);};
  const ends=(start,end,working)=>{
    if(!working)return;
    storage(start);storage(end);sources.push(start);sinks.push(end);
  };
  for(const {kind,working,tier,dir,x,z} of shapeSpots){
    const p=[x,Y,z];
    if(kind.startsWith('Ramp')){
      const up=kind==='Ramp up', a=up?0:1,b=up?1:0;
      const feed=walk(p,dir,-1,a), receive=walk(p,dir,1,b);
      support(feed);support(receive);
      place(p,belt,tier,dir);place(feed,belt,tier,dir);place(receive,belt,tier,dir);
      ends(walk(p,dir,-2,a),walk(p,dir,2,b),working);
    }else if(kind.startsWith('Lift')){
      const up=kind==='Lift up', count=working?3:1;
      const a=up?0:count,b=up?count:0;
      const feed=walk(p,dir,-1,a),receive=walk(p,dir,1,b);
      support(feed);support(receive);
      for(let j=0;j<count;j++)place([x,Y+j,z],lift,tier,dir|(up?0:16));
      place(feed,belt,tier,dir);place(receive,belt,tier,dir);
      ends(walk(p,dir,-2,a),walk(p,dir,2,b),working);
    }else{
      const bend=kind==='Pass straight'?0:kind==='Pass left'?1:2;
      const entry=walk(p,dir,-1), exit=walk(entry,dir,3);
      const side=(dir+(bend===1?3:bend===2?1:2))%4;
      const head=(dir+(bend===1?3:bend===2?1:0))%4;
      g.place_pass_at(...entry,g.machine_item(pass,tier),dir|(bend<<2),3,head|(bend<<2));
      assert.equal(g.block_at(...entry),pass,'Pair entry '+entry);
      assert.equal(g.block_at(...exit),pass,'Pair exit '+exit);
      for(let j=1;j<=2;j++){
        const q=walk(entry,dir,j);
        g.fill_blocks(...q,...q,concrete);
      }
      place(walk(entry,side),belt,tier,(side+2)%4);
      place(walk(exit,head),belt,tier,head);
      ends(walk(entry,side,2),walk(exit,head,2),working);
    }
    g.place_at(x+4,Y,z+4,block('Sign'),0);
    g.edit_sign(x+4,Y,z+4,kind+'\nMk'+(tier+1)+' '+ 'NESW'[dir]+'\n'+(working?'Flow':'Idle'),0x17343b,0xf2e6cf);
  }
  for(const p of sources)g.stock_at(...p,iron,1200);
  g.run_ticks(420);
  for(const p of sinks){
    const slots=g.box_slots(...p);
    assert(Array.from(slots).some((v,i)=>i%2===0&&v===iron&&slots[i+1]>0),'No delivery at '+p);
  }
  g.select_slot(1);g.run_ticks(1);
  // Overview of the three working examples; the full matrix lies directly behind them.
  g.teleport(6.5,Y+4.5,28.5);g.set_look(0,-.32);step(10);
  mkdirSync('artifacts/sculta',{recursive:true});
  writeFileSync(shapeGallery,gzipSync(g.save()));
  console.log('Saved',shapeGallery,shapeSpots.length,'stations,',sinks.length,'real deliveries');
  g.free();
}
