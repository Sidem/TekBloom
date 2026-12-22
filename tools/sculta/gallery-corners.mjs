// Real conveyor corner review save: four tiers, both bend hands, all headings, stocked and empty lanes.
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {initSync, Game} from '../../web/src/wasm/engine.js';

const Y = 141, GAP = 6, STEP = [[0,-1],[1,0],[0,1],[-1,0]];
export const cornerGallery = 'artifacts/sculta/TekBloom-Belt-Corners.ocworld';
export const cornerSpots = Array.from({length: 4}, (_, tier) =>
  [true, false].flatMap(working => [1,2].flatMap(bend => STEP.map((_, dir) => ({
    tier, working, bend, dir, x: (dir + (bend-1)*4)*GAP, z: -(tier*2 + Number(!working))*GAP,
  }))))).flat();

export function writeCornerGallery() {
  initSync({module: readFileSync(new URL('../../web/src/wasm/engine_bg.wasm', import.meta.url))});
  const g = Game.new_creative(42,4);
  const step = n => { for(let i=0;i<n;i++) {
    g.update(1/60);g.begin_work();while(g.work_step()){}while(g.next_event()){}while(g.next_static_box_event()){}
  }};
  for(let i=0;i<10000&&!g.ready();i++)step(1);
  assert(g.ready());
  const block = name => Array.from({length:g.block_count()}, (_,i)=>i).find(i=>g.block_name(i)===name);
  const item = name => [...g.creative_items()].find(i=>g.item_name(i)===name);
  const belt = block('Conveyor Belt'), box = block('Storage Box'), iron = item('Iron Ingot');
  assert(belt!==undefined && box!==undefined && iron!==undefined);
  g.toggle_fly();g.teleport(21.5,Y+6,-21);step(60);
  g.fill_blocks(-4,Y,-46,46,Y+3,4,block('Air'));
  g.fill_blocks(-4,Y-1,-46,46,Y-1,4,block('Concrete'));
  g.skip_time(((.45-g.time_of_day()+1)%1)*g.day_seconds());
  const sources = [], sinks = [];
  for(const {tier,working,bend,dir,x,z} of cornerSpots) {
    const side=(dir+(bend===1?3:1))%4, [sx,sz]=STEP[side], [dx,dz]=STEP[dir];
    const id=g.machine_item(belt,tier);
    g.place_item_at(x,Y,z,id,dir | (bend<<2));
    g.place_item_at(x+sx,Y,z+sz,id,(side+2)%4);
    g.place_item_at(x+dx,Y,z+dz,id,dir);
    assert.equal(g.block_at(x,Y,z),belt);
    if(working) {
      g.place_at(x+sx*2,Y,z+sz*2,box,0);
      g.place_at(x+dx*2,Y,z+dz*2,box,0);
      sources.push([x+sx*2,z+sz*2]);sinks.push([x+dx*2,z+dz*2]);
    }
    // Signs sit above the empty inner corner rather than on the item path.
    const lx=x+sx+dx, lz=z+sz+dz;
    g.place_at(lx,Y,lz,block('Sign'),0);
    g.edit_sign(lx,Y,lz,`Mk${tier+1} ${working?'Flow':'Idle'}\n${bend===1?'Left':'Right'} ${'NESW'[dir]}`,0x17343b,0xf2e6cf);
  }
  for(const [x,z] of sources)g.stock_at(x,Y,z,iron,1000);
  g.run_ticks(360);
  for(const [x,z] of sinks) {
    const slots=g.box_slots(x,Y,z);
    assert(Array.from(slots).some((v,i)=>i%2===0&&v===iron&&slots[i+1]>0),`No item passed corner at ${x},${z}`);
  }
  g.select_slot(1);g.run_ticks(1); // empty hand for the overview
  g.teleport(21.5,Y+9,7.5);g.set_look(0,-.55);step(4);
  mkdirSync('artifacts/sculta',{recursive:true});
  writeFileSync(cornerGallery,gzipSync(g.save()));
  console.log('Gallery saved',cornerGallery,cornerSpots.length,'corners;',sinks.length,'stocked lanes delivered iron');
  g.free();
}
