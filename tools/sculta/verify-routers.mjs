// Actual renderer records from the reloaded routing gallery, including all four facings.
import fs from 'node:fs';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import {Game} from '../../web/src/wasm/engine.js';
import {recipes} from './registry.mjs';
import {routerGallery,routerFamilies,routerCentre,routerSpots,Y} from './gallery-routers.mjs';
import {readMeshPack,GPU_VERTEX} from '../../web/src/render/mesh-pack.ts';
import {IconRaster} from '../../web/src/ui/icon-mesh-raster.ts';
import {boxAxes} from '../../web/src/ui/icon-geometry.ts';

// Render the actual packed mesh triangles, instead of treating a large hollow mesh as a cube.
// Procedural companion box outlines also contribute to the silhouette.
function verifySilhouettes(g,catalog){
  const b=fs.readFileSync('web/src/art/hybrid-meshes.bin');
  const pack=readMeshPack(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));
  const meshes=new Map(pack.meshes.map(m=>[m.id,m]));
  const palette=JSON.parse(fs.readFileSync('web/src/art/mesh-palette.json','utf8')).materials;
  const colours=pack.materials.map(name=>{
    const hex=palette[name]?.colour??'#FFFFFF';
    return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  });
  const cube={vertices:new ArrayBuffer(8*GPU_VERTEX),indices:[]}, corners=new DataView(cube.vertices);
  for(let i=0;i<8;i++)for(let a=0;a<3;a++)corners.setInt16(i*GPU_VERTEX+a*2,i>>a&1?16384:-16384,true);
  for(let a=0;a<3;a++)for(const s of [0,1]){
    const u=1<<(a+1)%3, w=1<<(a+2)%3, o=s<<a, q=o|u, r=o|u|w, t=o|w;
    cube.indices.push(...(s?[o,q,r,o,r,t]:[o,r,q,o,t,r])); // wound outward on both sides
  }
  const stride=g.item_model_floats();
  const render=name=>{
    const item=catalog.find(i=>g.item_name(i)===name);assert(item!==undefined,name);
    const info=g.item_icon(item), model=g.item_model(item), px=64;
    const raster=new IconRaster({px,S:px*info[6],cx:info[7],cy:info[8]});
    for(let i=0;i<model.length;i+=stride){
      const p=model.slice(i,i+stride), mesh=p[10]>5?meshes.get(p[10]-5):cube;
      assert(mesh,'Missing item mesh '+name);
      const axes=boxAxes(p[6],p[10]===4||p[10]>5?p[11]:0), data=new DataView(mesh.vertices);
      const pos=j=>[0,1,2].map(k=>p[k]+axes.reduce((sum,axis,a)=>sum+axis[k]*p[3+a]*data.getInt16(j*GPU_VERTEX+a*2,true)/32767,0));
      for(let j=0;j<mesh.indices.length;j+=3){
        const colour=p[10]>5?colours[data.getUint8(mesh.indices[j]*GPU_VERTEX+14)]:[255,255,255];
        raster.triangle(...[0,1,2].map(k=>pos(mesh.indices[j+k])),()=>colour,0);
      }
    }
    return raster.pixels;
  };
  const silhouette=name=>render(name).filter((_,i)=>i%4===3);
  const eject= silhouette('Belt Ejector');
  for(const name of ['Belt Lift','Underpass']){
    const other=silhouette(name);let both=0,either=0;
    for(let i=0;i<eject.length;i++){both+=Number(eject[i]>0&&other[i]>0);either+=Number(eject[i]>0||other[i]>0);}
    assert(both/either<.8,'Ejector and '+name+' silhouettes overlap '+(both/either).toFixed(2));
  }
  console.log('Ejector icon silhouette differs from lift and underpass using real packed triangles');
  // Filter and splitter must read differently even with no configured items or active route.
  // Compare the actual projected authored meshes and their material colours, not the legacy AABBs.
  const a=render('Filter'), bIcon=render('Splitter');let distinct=0,visible=0;
  for(let i=0;i<a.length;i+=4){
    if(!a[i+3]&&!bIcon[i+3])continue;
    visible++;
    if(a[i+3]!==bIcon[i+3]||Math.hypot(...[0,1,2].map(k=>a[i+k]-bIcon[i+k]))>90)distinct++;
  }
  assert(distinct/visible>.48,'Filter and splitter appearance too similar: '+(distinct/visible).toFixed(2));
  console.log('Filter/splitter real icon appearance differs across '+Math.round(distinct/visible*100)+'% of visible pixels');
}

export function verifyRouters(w){
  const g=Game.load(zlib.gunzipSync(fs.readFileSync(routerGallery)),4);
  const wanted=recipes.filter(r=>routerFamilies.includes(r.family));
  const ids=new Map(wanted.map(r=>[r.id,r])), turns=new Map();
  const collect=(ptr,count)=>{
    const v=new Uint32Array(w.memory.buffer,ptr,count*8);
    for(let j=6;j<v.length;j+=8)if(v[j]&0x40000000){
      const id=(v[j]>>>20)&1023;
      if(!ids.has(id))continue;
      let set=turns.get(id);if(!set)turns.set(id,set=new Set());
      set.add(v[j-2]>>>16);
    }
  };
  const step=n=>{for(let i=0;i<n;i++){
    g.update(1/60);g.begin_work();while(g.work_step()){}while(g.next_event()){}
    for(let event;(event=g.next_static_box_event());)if(event===1)collect(g.static_box_ptr(),g.static_box_count());
    collect(g.mesh_instance_ptr(),g.mesh_instance_count());
  }};
  g.teleport(...routerCentre);step(100);
  g.teleport(18.5,Y+6,-78);step(100);
  g.teleport(18.5,Y+6,10);step(100);
  // A filter's signs are drawn only from close by.
  for(const {x,z} of routerSpots.filter(s=>s.kind==='Filter')){g.teleport(x+.5,Y+3,z+3);g.set_look(0,-.9);step(3);}
  for(const r of wanted){
    assert(turns.has(r.id),'Missing '+r.name);
    assert.deepEqual([...turns.get(r.id)].sort((a,b)=>a-b),[0,16384,32768,49152],'Missing yaw '+r.name);
  }
  for(const {kind,x,z} of routerSpots){
    assert(g.machine_name(x,Y,z).includes(kind),'Missing '+kind+' at '+[x,z]);
  }
  const catalog=[...g.creative_items()];
  verifySilhouettes(g,catalog);
  for(const r of wanted.filter(r=>r.part==='body')){
    const label=routerSpots.find(s=>s.kind.toLowerCase().replaceAll(' ','_')===r.family).kind;
    const item=catalog.find(i=>g.item_name(i)===label);assert(item!==undefined,label);
    const model=g.item_model(item), stride=g.item_model_floats(), meshIds=[];
    for(let i=10;i<model.length;i+=stride)if(model[i]>5)meshIds.push(model[i]-5);
    // A new filter's sign, the star, is part of its icon.
    const star=wanted.find(o=>o.family===r.family&&o.part==='star');
    assert.deepEqual(meshIds.toSorted(),[r.id,...(star?[star.id]:[])].toSorted(),label+' icon uses the placed body');
  }
  console.log(wanted.length+' authored routing meshes, all four headings and the actual item models verified');
  g.free();
}
