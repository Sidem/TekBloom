// Reload and verify the actual static/dynamic mesh records emitted by the renderer.
import fs from 'node:fs';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import {initSync,Game} from '../../web/src/wasm/engine.js';
import {recipes} from './registry.mjs';
import {cornerGallery,cornerSpots} from './gallery-corners.mjs';
import {verifyBeltShapes} from './verify-belt-shapes.mjs';
import {verifyRouters} from './verify-routers.mjs';
import {routerFamilies} from './gallery-routers.mjs';
import {verifyStarter} from './verify-starter.mjs';
import {starterFamilies} from './gallery-starter.mjs';
import {verifyStarterPower} from './verify-starter-power.mjs';
import {starterPowerFamilies} from './gallery-starter-power.mjs';
import {verifyCamp} from './verify-camp.mjs';
import {campFamilies} from './gallery-camp.mjs';
import {verifyIndustry} from './verify-industry.mjs';
import {industryFamilies} from './gallery-industry.mjs';
import {verifyWater} from './verify-water.mjs';
import {waterFamilies} from './gallery-water.mjs';
import {verifyEarthworks} from './verify-earthworks.mjs';
import {earthworksFamilies} from './gallery-earthworks.mjs';
import {verifyPower} from './verify-power.mjs';
import {powerFamilies} from './gallery-power.mjs';
import {verifyControl} from './verify-control.mjs';
import {controlFamilies} from './gallery-control.mjs';
import {verifyWorkshop} from './verify-workshop.mjs';
import {workshopFamilies} from './gallery-workshop.mjs';
import {verifyYards} from './verify-yards.mjs';
/** The families in the Research and Gallery worlds; the rest stand in their own worlds, checked below. */
const galleryFamilies=['belt','smelter','assembler','research_center'];
const w=initSync({module:fs.readFileSync('web/src/wasm/engine_bg.wasm')});
for(const name of ['Research','Gallery']){
  const g=Game.load(zlib.gunzipSync(fs.readFileSync('artifacts/sculta/TekBloom-Mk-'+name+'.ocworld')),4);
  const staticIds=new Set(), dynamicIds=new Set(), yaw=new Map();
  function collect(ptr,count,ids,turns=false){
    const v=new Uint32Array(w.memory.buffer,ptr,count*8);
    for(let n=6;n<v.length;n+=8)if(v[n]&0x40000000){
      const id=(v[n]>>>20)&1023;ids.add(id);
      if(turns){let values=yaw.get(id);if(!values)yaw.set(id,values=new Set());values.add(v[n-2]>>>16);}
    }
  }
  for(let t=0;t<5;t++)for(const [x,family] of [[-5,'Smelter'],[0,'Assembler'],[5,'Research Center']])
    assert.equal(g.machine_name(x,141,-6*t),family+' Mk'+(t+1));
  for(let t=0;t<4;t++)for(const x of [12,16,20,24])
    assert.equal(g.machine_name(x,141,-6*t),t===0?'Conveyor Belt Mk1':'Belt Mk'+(t+1));
  for(let i=0;i<120;i++){
    g.update(1/60);g.begin_work();while(g.work_step()){}while(g.next_event()){}
    while(g.next_static_box_event())collect(g.static_box_ptr(),g.static_box_count(),staticIds,true);
    collect(g.mesh_instance_ptr(),g.mesh_instance_count(),dynamicIds,true);
  }
  const stat=recipes.filter(a=>a.part==='body'&&galleryFamilies.includes(a.family));
  const dyn=recipes.filter(a=>a.motion&&(name==='Research'||!a.motion.live)&&galleryFamilies.includes(a.family)); // live parts show at work only
  for(const a of stat)assert(staticIds.has(a.id),'Missing static '+a.name);
  for(const a of dyn)assert(dynamicIds.has(a.id),'Missing dynamic '+a.name);
  for(const a of stat.filter(a=>a.family==='belt'))
    assert.deepEqual([...yaw.get(a.id)].sort((a,b)=>a-b),[0,16384,32768,49152],'Missing rotation '+a.name);
  if(name==='Research')for(const a of recipes.filter(a=>a.family==='research_center'&&a.part==='dome'))assert(yaw.get(a.id).size>1,'Inactive '+a.name);
  console.log(name,staticIds.size+' static mesh IDs',dynamicIds.size+' animated mesh IDs, 15 machine and 16 belt Mk/rotation placements verified');
  if(name==='Gallery'){
    // The real held footprint preview must emit authored geometry into both packed tint streams.
    const item=[...g.creative_items()].find(i=>g.item_name(i)==='Assembler');
    assert(item!==undefined);
    g.give(item,1);g.run_ticks(1);
    const slot=Array.from({length:9},(_,i)=>i).find(i=>g.slot_item(i)===item);
    assert(slot!==undefined);g.select_slot(slot);g.run_ticks(1);
    g.teleport(11.5,142.5,7.5);g.set_look(0,-0.8);
    function step(n){for(let i=0;i<n;i++){
      g.update(1/60);g.begin_work();while(g.work_step()){}while(g.next_event()){}while(g.next_static_box_event()){}
    }}
    const expected=recipes.filter(a=>a.family==='assembler'&&a.tier===0).map(a=>a.id);
    const previewIds=new Set();step(80);
    collect(g.ghost_ptr(),g.ghost_count(),previewIds);
    for(const id of expected)assert(previewIds.has(id),'Missing valid ghost mesh '+id);
    const box=[...g.placement_box()];assert(box.length>=6);
    const concrete=Array.from({length:g.block_count()},(_,i)=>i).find(i=>g.block_name(i)==='Concrete');
    assert(concrete!==undefined);
    g.fill_blocks(box[3],box[1],box[5],box[3],box[1],box[5],concrete);step(5);
    previewIds.clear();collect(g.red_ptr(),g.red_count(),previewIds);
    for(const id of expected)assert(previewIds.has(id),'Missing blocked ghost mesh '+id);
    console.log('Valid and blocked Assembler previews emit both authored mesh IDs');
    // Single belts use line/place outlines, not the held multi-cell ghost stream.
    // Plant an actual drone/blueprint ghost to exercise the belt's ghost geometry.
    const belt=Array.from({length:g.block_count()},(_,i)=>i).find(i=>g.block_name(i)==='Conveyor Belt');
    assert(belt!==undefined);
    g.teleport(27.5,142.5,7.5);g.set_look(0,-0.8);step(80);
    g.ghost_at(27,141,3,belt,0);step(5);
    previewIds.clear();collect(g.ghost_ptr(),g.ghost_count(),previewIds);
    assert(previewIds.has(recipes.find(a=>a.family==='belt'&&a.tier===0).id),'Missing straight belt ghost mesh');
    console.log('Planted conveyor ghost emits authored rails');
  }
  g.free();
}
// Alternative bodies are not item meshes. Verify the real save independently: all 64 corner placements and
// both hands use the expected tier and yaw, and a bent planned placement uses the same rail instead of old boxes.
{
  const g=Game.load(zlib.gunzipSync(fs.readFileSync(cornerGallery)),4);
  g.teleport(21.5,147,-21);
  const chunks=new Map(), ids=new Set(recipes.filter(r=>r.part==='corner'&&r.family==='belt').map(r=>r.id));
  const step=n=>{for(let i=0;i<n;i++){
    g.update(1/60);g.begin_work();while(g.work_step()){}while(g.next_event()){}
    for(let event;(event=g.next_static_box_event());){
      const key=[g.static_box_x(),g.static_box_y(),g.static_box_z()].join(',');
      if(event!==1){chunks.delete(key);continue;}
      const v=new Uint32Array(w.memory.buffer,g.static_box_ptr(),g.static_box_count()*8), records=[];
      for(let j=6;j<v.length;j+=8)if(v[j]&0x40000000){
        const id=(v[j]>>>20)&1023;
        if(ids.has(id))records.push([id,v[j-2]>>>16]);
      }
      chunks.set(key,records);
    }
  }};
  step(120);
  const records=[...chunks.values()].flat();
  for(const tier of [0,1,2,3]){
    const id=recipes.find(r=>r.part==='corner'&&r.family==='belt'&&r.tier===tier).id;
    assert.deepEqual(records.filter(r=>r[0]===id).map(r=>r[1]).sort((a,b)=>a-b),
      [0,16384,32768,49152].flatMap(yaw=>Array(4).fill(yaw)), 'corner tier/rotation count');
  }
  for(const {tier,x,z} of cornerSpots)assert.equal(g.machine_name(x,141,z),tier===0?'Conveyor Belt Mk1':'Belt Mk'+(tier+1));
  const belt=Array.from({length:g.block_count()},(_,i)=>i).find(i=>g.block_name(i)==='Conveyor Belt');
  g.teleport(3.5,142.5,5.5);g.set_look(0,-.8);step(60);
  g.ghost_at(3,141,2,belt,4);step(5);
  const v=new Uint32Array(w.memory.buffer,g.ghost_ptr(),g.ghost_count()*8);
  const corner=recipes.find(r=>r.part==='corner'&&r.family==='belt'&&r.tier===0).id;
  assert(v.some((word,i)=>i%8===6&&(word&0x40000000)&&((word>>>20)&1023)===corner),'Missing bent belt ghost rail');
  console.log('64 placed corner meshes, all four tier/rotation counts, and bent belt ghost verified');
  g.free();
}
verifyBeltShapes(w);
verifyRouters(w);
verifyStarter(w);
verifyStarterPower(w);
verifyCamp(w);
verifyIndustry(w);
verifyWater(w);
verifyEarthworks(w);
verifyPower(w);
verifyControl(w);
verifyWorkshop(w);
verifyYards(w,new Set(['lift','underpass',...galleryFamilies,...routerFamilies,...starterFamilies,...starterPowerFamilies,...campFamilies,...industryFamilies,...waterFamilies,...earthworksFamilies,...powerFamilies,...controlFamilies,...workshopFamilies]));
// The real engine's item ABI, selected-hand stream, dropped entity stream and riding items must preserve mesh IDs.
const g=Game.new_creative(42,4);
const step=n=>{for(let i=0;i<n;i++){
  g.update(1/60);g.begin_work();while(g.work_step()){}while(g.next_event()){}while(g.next_static_box_event()){}
}};
for(let i=0;i<1000&&!g.ready();i++)step(1);
assert(g.ready());
const catalog=[...g.creative_items()];
const named=name=>{const id=catalog.find(i=>g.item_name(i)===name);assert(id!==undefined,name);return id;};
for(const [family,label,count] of [['smelter','Smelter',5],['assembler','Assembler',5],['research_center','Research Center',5],['belt','Conveyor Belt',4],['lift','Belt Lift',4],['underpass','Underpass',4]]){
  for(let tier=0;tier<count;tier++){
    const block=Array.from({length:g.block_count()},(_,i)=>i).find(i=>g.block_name(i)===label);
    assert(block!==undefined,label);
    const item=g.machine_item(block,tier);
    const model=g.item_model(item), stride=g.item_model_floats(), ids=new Set();
    for(let i=10;i<model.length;i+=stride)if(model[i]>5){ids.add(model[i]-5);assert.equal(model[i-2]&7,tier);}
    // An item shows its machine at rest: everything the family always shows, and nothing of another family; posed pieces (`variant`) may join in, also Mk1's.
    const own=recipes.filter(a=>a.family===family&&a.tier===tier);
    for(const a of own.filter(a=>!a.variant&&!a.motion?.live))assert(ids.has(a.id),'Missing in the item model '+a.name);
    for(const id of ids)assert(own.some(a=>a.id===id)||recipes.some(a=>a.id===id&&a.family===family&&a.variant),label+' Mk'+(tier+1)+' shows a foreign mesh '+id);
  }
}
const smelter=named('Smelter'), expected=recipes.filter(a=>a.family==='smelter'&&a.tier===0).map(a=>a.id);
const emitted=()=>{
  const stride=g.instance_floats(), v=new Uint32Array(w.memory.buffer,g.mesh_instance_ptr(),g.mesh_instance_count()*stride), ids=new Set();
  for(let i=6;i<v.length;i+=stride)if(v[i]&0x40000000)ids.add((v[i]>>>20)&1023);
  return ids;
};
assert.equal(emitted().size,0);
g.give(smelter,1);g.run_ticks(1);
const slot=Array.from({length:9},(_,i)=>i).find(i=>g.slot_item(i)===smelter);
assert(slot!==undefined);g.select_slot(slot);g.run_ticks(1);step(5);
for(const id of expected)assert(emitted().has(id),'Missing held mesh '+id);
g.drop_selected();g.run_ticks(1);step(5);assert.equal(g.slot_item(slot),0);
for(const id of expected)assert(emitted().has(id),'Missing dropped mesh '+id);
const block=name=>Array.from({length:g.block_count()},(_,i)=>i).find(i=>g.block_name(i)===name);
g.fill_blocks(-4,140,-6,4,140,6,block('Concrete'));
g.place_at(0,141,2,block('Storage Box'),0);
for(let z=-1;z<=1;z++)g.place_at(0,141,z,block('Conveyor Belt'),0);
g.place_at(0,141,-2,block('Storage Box'),0);g.stock_at(0,141,2,smelter,40);
g.toggle_fly();g.teleport(2.5,143,3.5);g.set_look(-0.2,-0.5);step(180);
for(const id of expected)assert(emitted().has(id),'Missing riding mesh '+id);
console.log('All 27 tier item models, held/dropped Smelter and riding Smelter emit the authored mesh IDs');
g.free();
