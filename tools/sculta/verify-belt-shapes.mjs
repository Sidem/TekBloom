// Verify the actual engine mesh/tint records in a reloaded conveyor shape gallery.
import fs from 'node:fs';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import {Game} from '../../web/src/wasm/engine.js';
import {recipes} from './registry.mjs';
import {shapeGallery,Y,shapeSpots,shapeCentre} from './gallery-belt-shapes.mjs';

export function verifyBeltShapes(w){
  const g=Game.load(zlib.gunzipSync(fs.readFileSync(shapeGallery)),4);
  const wanted=recipes.filter(r=>r.family==='lift'||r.family==='underpass'||r.part==='ramp');
  const ids=new Map(wanted.map(r=>[r.id,r]));
  const turns=new Map(),moving=new Map();
  function collect(ptr,count,map){
    const v=new Uint32Array(w.memory.buffer,ptr,count*8);
    for(let i=6;i<v.length;i+=8){
      if(!(v[i]&0x40000000))continue;
      const id=(v[i]>>>20)&1023, r=ids.get(id);
      if(!r)continue;
      const yaw=v[i-2]>>>16;
      let found=map.get(id);
      if(!found)map.set(id,found=new Set());
      found.add(yaw);
    }
  }
  function step(n){
    for(let i=0;i<n;i++){
      g.update(1/60);g.begin_work();while(g.work_step()){}while(g.next_event()){}
      for(let event;(event=g.next_static_box_event());)if(event===1)
        collect(g.static_box_ptr(),g.static_box_count(),turns);
      collect(g.mesh_instance_ptr(),g.mesh_instance_count(),moving);
    }
  }
  g.teleport(...shapeCentre);step(100);
  for(let tier=0;tier<4;tier++){
    g.teleport(tier*40+15.5,Y+5,-50);step(100);
  }
  const want=[0,16384,32768,49152];
  for(const r of wanted){
    const actual=(r.part==='carrier'?moving:turns).get(r.id);
    assert(actual,'Missing '+r.name);
    assert.deepEqual([...actual].sort((a,b)=>a-b),want,'Missing yaw '+r.name);
  }
  const checked=shapeSpots.filter(s=>s.kind.startsWith('Lift'));
  for(const {tier,x,z} of checked)assert(g.machine_name(x,Y,z).includes('Mk'+(tier+1)));
  console.log(wanted.length+' authored conveyor shape meshes (including moving carriers), all Mk and four headings verified');
  g.free();
}
