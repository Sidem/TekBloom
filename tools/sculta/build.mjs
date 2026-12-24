/** Offline Sculta -> rigid game meshes. No modelling runtime ships to the browser. */
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
process.chdir(root);
import {recipes, families, goods, aliases, assignIds} from './registry.mjs';
import {loadAuthoringTool} from './runtime.mjs';
import {packMeshes, VERSION} from './pack.mjs';
import {palette} from './components.mjs';
import {checkBudgets} from './budgets.mjs';
import {assertNoCoplanarOverlaps, underPart} from './coplanar.mjs';
import {separate} from './separate.mjs';
import {contactSheet} from './sheet.mjs';
// Vertices carry a material index into this list; the pack stores the names, the game colours them (mesh-palette.json).
const materials=Object.keys(palette);
const check = process.argv.includes('--check');
assignIds(!check);
const dir = 'artifacts/sculta';
fs.mkdirSync(dir,{recursive:true});
// A recipe is unchanged when its source, motion, anchors, palette and compiler stamp match and the glb and png
// are still there. `--check` never skips: it recompiles and requires the pack and the Rust lookup to match.
const stamp = VERSION + '\n' + fs.readFileSync('web/src/art/mesh-palette.json', 'utf8') + '\n'
  + fs.readFileSync('tools/sculta/version.json', 'utf8');
const hashOf = (recipe) => {
  const family = [...families, ...goods].find((f) => f.name === recipe.family);
  const body = JSON.stringify({source: recipe.source, motion: recipe.motion ?? null, anchors: family.anchors[recipe.tier], stamp});
  return createHash('sha256').update(body).digest('hex');
};
const hashFile = dir + '/recipe-hashes.json';
const saved = !check && fs.existsSync(hashFile) ? JSON.parse(fs.readFileSync(hashFile, 'utf8')) : {};
const cached = (recipe) => saved[recipe.name] === hashOf(recipe)
  && fs.existsSync(dir + '/' + recipe.name + '.glb') && fs.existsSync(dir + '/' + recipe.name + '.png');
const pending = recipes.filter((recipe) => check || !cached(recipe));
let engine;
if (pending.length) {
  const {loadSculta} = await loadAuthoringTool();
  engine = await loadSculta();
}
assert.equal(new Set(recipes.map(a=>a.id)).size, recipes.length);
// Sculta keeps only the last part of a name, so a repeated one would silently drop the earlier part.
for (const {name, source} of recipes) {
  const parts = [...source.matchAll(/^\s*([A-Za-z_]\w*)\s*=/gm)].map((m) => m[1]);
  const twice = parts.filter((part, i) => parts.indexOf(part) !== i);
  assert.equal(twice.length, 0, name + ' names two parts alike: ' + twice.join(', '));
}
const rounded = n => +n.toFixed(6);
const rust = n => Number.isInteger(rounded(n)) ? rounded(n).toFixed(1) : String(rounded(n));
// Sculta can export repeated, rotated parts as shared geometry with a rigid GLTF quaternion.
// Bake the node transform into both positions and normals before normalizing the game mesh.
function rotate(v,q) {
  if(!q)return v;
  const [x,y,z,w]=q, [a,b,c]=v;
  const t=[2*(y*c-z*b),2*(z*a-x*c),2*(x*b-y*a)];
  return [a+w*t[0]+y*t[2]-z*t[1],b+w*t[1]+z*t[0]-x*t[2],c+w*t[2]+x*t[1]-y*t[0]];
}
function compile(bytes, fixed) {
  const b = Buffer.from(bytes);
  assert.equal(b.readUInt32LE(0),0x46546c67);
  const end = 20+b.readUInt32LE(12);
  const j = JSON.parse(b.subarray(20,end));
  const bin = b.subarray(end+8);
  function accessor(id) {
    const a=j.accessors[id], v=j.bufferViews[a.bufferView];
    const arity=a.type==='VEC3'?3:1;
    const size={5126:4,5125:4,5123:2,5121:1}[a.componentType];
    assert(size && !a.sparse && !a.normalized);
    return i=>Array.from({length:arity},(_,k)=>{
      const o=(v.byteOffset??0)+(a.byteOffset??0)+i*(v.byteStride??size*arity)+size*k;
      return a.componentType===5126?bin.readFloatLE(o):size===4?bin.readUInt32LE(o):size===2?bin.readUInt16LE(o):bin.readUInt8(o);
    });
  }
  const vertices=[], solids=[];
  for (const n of j.scenes[j.scene??0].nodes) {
    const node=j.nodes[n];
    assert(!node.matrix && !node.children,'Expected rigid Sculta scene');
    assert(node.extras?.sculta?.watertight,'Sculta part must be watertight');
    for (const p of j.meshes[node.mesh].primitives) {
      assert.equal(p.mode??4,4);
      const pos=accessor(p.attributes.POSITION), normal=accessor(p.attributes.NORMAL), index=accessor(p.indices);
      const material=materials.indexOf(j.materials[p.material].name);
      assert(material>=0,'Material '+j.materials[p.material].name+' is not in web/src/art/mesh-palette.json');
      assert.equal(j.materials[p.material].pbrMetallicRoughness.baseColorFactor[3],1);
      const count=j.accessors[p.indices].count;
      assert.equal(count%3,0);
      for(let k=0;k<count;k++){
        const [i]=index(k);
        const xyz=rotate(pos(i).map((v,a)=>v*(node.scale?.[a]??1)),node.rotation).map((v,a)=>v+(node.translation?.[a]??0));
        const norm=rotate(normal(i).map((v,a)=>v/(node.scale?.[a]??1)),node.rotation);
        vertices.push([xyz,norm,material]);
        if(k%3===0) solids.push(n);
      }
    }
  }
  assert(vertices.length>0,'empty mesh');
  separate(vertices, solids, fixed);
  const lo=[0,1,2].map(a=>vertices.reduce((m,[p])=>Math.min(m,p[a]),Infinity)), hi=[0,1,2].map(a=>vertices.reduce((m,[p])=>Math.max(m,p[a]),-Infinity));
  const size=hi.map((v,i)=>v-lo[i]), center=hi.map((v,i)=>(v+lo[i])/2);
  assert(size.every(v=>Number.isFinite(v)&&v>0));
  const data=vertices.flatMap(([p,n,c])=>[...p.map((v,i)=>(v-center[i])/size[i]),0,...n.map((v,i)=>v*size[i]),c]).map(rounded);
  assert(data.every(Number.isFinite));
  const unique=[], indices=[], keys=new Map();
  for(let i=0;i<data.length;i+=8){
    const v=data.slice(i,i+8), key=v.join(',');
    if(!keys.has(key)){keys.set(key,unique.length/8);unique.push(...v);}
    indices.push(keys.get(key));
  }
  assert(unique.length/8<65536);
  return {center,size,data:unique,indices};
}
const assets=[];
const rebuilt=new Set();
for (const recipe of recipes){
  const {name,source}=recipe;
  const keep=!check && cached(recipe);
  let glb;
  if(keep) glb=fs.readFileSync(dir+'/'+name+'.glb');
  else {
    const session=engine.createSession();
    session.eval(source,{strict:true});
    glb=Buffer.from(session.exportSceneBytes('glb'));
    if(!check){
      fs.writeFileSync(dir+'/'+name+'.sculta',source);
      fs.writeFileSync(dir+'/'+name+'.glb',glb);
      fs.writeFileSync(dir+'/'+name+'.png',session.exportViewPngBytes({scene:true,size:640,view:'iso',labels:false}));
      rebuilt.add(recipe.family);
    }
  }
  // A part gives way to the body it rests on; bodies come first in the list.
  const body=recipe.motion && assets.find(a=>a.family===recipe.family&&a.tier===recipe.tier&&a.part==='body');
  const asset={...recipe,...compile(glb, body?underPart(body,recipe.motion):[])};
  assets.push(asset);
  console.log(name,keep?'unchanged':'',asset.indices.length/3,'triangles',asset.size.map(rounded));
}
if(!check){
  const next={};
  for (const recipe of recipes) next[recipe.name]=hashOf(recipe);
  for (const family of families){
    const sheet=dir+'/'+family.name+'-sheet.png';
    const mine=recipes.filter((r)=>r.family===family.name);
    if(!rebuilt.has(family.name) && fs.existsSync(sheet)) continue;
    const png=contactSheet(mine.map((r)=>({part:r.part,tier:r.tier,png:fs.readFileSync(dir+'/'+r.name+'.png')})));
    fs.writeFileSync(sheet,png);
    console.log('sheet',family.name,mine.length,'views');
  }
  fs.writeFileSync(hashFile,JSON.stringify(next,null,2)+'\n');
  console.log(pending.length?('rebuilt '+pending.length+', kept '+(recipes.length-pending.length)):'every recipe unchanged');
}
checkBudgets(assets, [...families, ...goods]);
assertClear(assets, families);
assertNoCoplanarOverlaps(assets, materials);
/** What is left of the polygon `points` inside the box `[lo, hi]`. */
function cut(points, [lo, hi]) {
  for (let k = 0; k < 3; k++) for (const [side, at] of [[1, lo[k]], [-1, hi[k]]]) {
    const depth = (p) => side * (p[k] - at) - 1e-3;
    points = points.flatMap((p, i) => {
      const q = points[(i + 1) % points.length], [a, b] = [depth(p), depth(q)], kept = a > 0 ? [p] : [];
      return (a > 0) === (b > 0) ? kept : [...kept, p.map((v, n) => v + ((q[n] - v) * a) / (a - b))];
    });
  }
  return points;
}
/** No triangle may reach into a family's `clear` box (the space a train needs). */
function assertClear(all, list) {
  for (const f of list.filter((g) => g.clear)) for (const a of all.filter((m) => m.family === f.name && !m.attachmentBudget)) {
    const pivot = a.motion?.pivot ?? [0, 0, 0], corner = (i, k) => a.data[i * 8 + k] * a.size[k] + a.center[k];
    for (let t = 0; t < a.indices.length; t += 3) {
      const xyz = [0, 1, 2].map((n) => { const [x, y, z] = [0, 1, 2].map((k) => corner(a.indices[t + n], k)); return [x + pivot[0], -z + pivot[1], y + pivot[2]]; });
      assert(!cut(xyz, f.clear).length, `${a.name} reaches into its clear space at ${JSON.stringify(xyz.map((p) => p.map(rounded)))}`);
    }
  }
}
function output(file,data) {
  if(check) assert(Buffer.isBuffer(data)?fs.readFileSync(file).equals(data):fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n')===data,'Stale generated asset: '+file);
  else fs.writeFileSync(file,data);
}
output('web/src/art/hybrid-meshes.bin',packMeshes(assets,materials));
// A list of tiers is one line, so the file grows with the parts and not with the tiers.
// Per block: its body per tier, its animated parts (mesh and motion per tier) and its anchors per tier, all in the
// game's Y-up frame. Motion and anchor numbers are printed exactly, so Rust reads the doubles the recipe computed.
const game = ([x,y,z])=>[x,z,-y];
const exact = n=>{const v=n+0; if(Math.abs(v-Math.PI)<1e-12)return 'std::f64::consts::PI'; if(Math.abs(v+Math.PI)<1e-12)return '-std::f64::consts::PI'; return Number.isInteger(v)?v.toFixed(1):String(v);};
const vec = (v,f=exact)=>'['+v.map(f).join(', ')+']';
const pascal = s=>s[0].toUpperCase()+s.slice(1);
const mesh = a=>'mesh('+a.id+', '+vec(a.center,rust)+', '+vec(a.size,rust)+')';
const motion = m=>'Motion { kind: Kind::'+pascal(m.kind)+', pivot: '+vec(game(m.pivot))+', axis: '+vec(game(m.axis))
  +', rate: '+exact(m.rate)+', amp: '+exact(m.amp)+', base: '+exact(m.base)+', rest: '+exact(m.rest)
  +', copies: '+m.copies+', stagger: '+exact(m.stagger)+', live: '+m.live+' }';
const anchor = a=>'Anchor { kind: AnchorKind::'+pascal(a.kind)+', at: '+vec(game(a.at))+', size: '+exact(a.size)+' }';
const blocks = [...new Set(assets.filter(a=>a.block).map(a=>a.block))];
const of = (block,part)=>assets.filter(a=>a.block===block&&a.part===part);
const row = (block,items)=>'        block::'+block+' => const { &['+items.join(', ')+'] },';
const partsOf = b=>[...new Set(assets.filter(a=>a.block===b&&a.motion).map(a=>a.part))];
const variantsOf = b=>[...new Set(assets.filter(a=>a.block===b&&a.variant).map(a=>a.part))];
const anchorsOf = b=>families.find(f=>f.block===b).anchors;
const itemRow = (g,name=g.item,tint=g.tint)=>{
  const mine = assets.filter(a=>a.family===g.name), piece = a=>'Piece { name: "'+a.part+'", mesh: '+mesh(a)+', seats: &['+g.seats[a.part].map(s=>vec(game(s))).join(', ')+'] }';
  return '        item::'+name+' => const { &ItemModel { tint: '+tint+', body: '+mesh(mine[0])+', pieces: &['+mine.slice(1).map(piece).join(', ')+'] } },';
};
output('crates/engine/src/factory/sculta/item_meshes.rs',`//! Generated by tools/sculta/build.mjs from tools/sculta/items; do not edit.

use super::{ItemModel, Mesh, Piece};
use crate::item::{self, ItemId};

const fn mesh(id: u32, centre: [f64; 3], size: [f32; 3]) -> Mesh {
    Mesh { id, centre, size }
}

/// The model of an item that is no block, or \`None\` when it is not authored in Sculta.
#[rustfmt::skip]
pub(super) fn model(id: ItemId) -> Option<&'static ItemModel> {
    Some(match id {
${[...goods.map(g=>itemRow(g)), ...aliases.map(([item,of,tint])=>itemRow(goods.find(g=>g.item===of),item,tint))].join('\n')}
        _ => return None,
    })
}
`);
output('crates/engine/src/factory/sculta/meshes.rs',`//! Generated by tools/sculta/build.mjs from tools/sculta/families; do not edit.

// Measures that happen to come near a famous constant.
#![allow(clippy::approx_constant)]

use super::{Anchor, AnchorKind, Kind, Mesh, Motion, Moving};
use crate::block::{self, BlockId};

const fn mesh(id: u32, centre: [f64; 3], size: [f32; 3]) -> Mesh {
    Mesh { id, centre, size }
}

/// Every authored tier of a block's static body, lowest first; empty when it is not a Sculta mesh.
#[rustfmt::skip]
pub(super) fn bodies(id: BlockId) -> &'static [Mesh] {
    match id {
${blocks.map(b=>row(b,of(b,'body').map(mesh))).join('\n')}
        _ => &[],
    }
}

/// Alternative static bodies by name, each with every authored tier lowest first.
#[rustfmt::skip]
pub(super) fn variants(id: BlockId) -> &'static [(&'static str, &'static [Mesh])] {
    match id {
${blocks.filter(b=>variantsOf(b).length).map(b=>row(b,variantsOf(b).map(p=>'("'+p+'", &['+of(b,p).map(mesh).join(', ')+'])'))).join('\n')}
        _ => &[],
    }
}

/// A block's animated parts, each with every authored tier lowest first.
#[rustfmt::skip]
pub(super) fn parts(id: BlockId) -> &'static [&'static [Moving]] {
    match id {
${blocks.filter(b=>partsOf(b).length).map(b=>row(b,partsOf(b).map(p=>'&['+of(b,p).map(a=>'Moving { mesh: '+mesh(a)+', motion: '+motion(a.motion)+' }').join(', ')+']'))).join('\n')}
        _ => &[],
    }
}

/// A block's anchors at every authored tier, lowest first.
#[rustfmt::skip]
pub(super) fn anchors(id: BlockId) -> &'static [&'static [Anchor]] {
    match id {
${blocks.filter(b=>anchorsOf(b).some(t=>t.length)).map(b=>row(b,anchorsOf(b).map(t=>'&['+t.map(anchor).join(', ')+']'))).join('\n')}
        _ => &[],
    }
}

/// Every block with Sculta meshes, for tests.
#[cfg(test)]
#[rustfmt::skip]
pub(super) const ALL: &[BlockId] = &[${blocks.map(b=>'block::'+b).join(', ')}];
`);
