// The authored icon rasterizer keeps a pixel's nearest surface, regardless of record order.
import test from 'node:test';
import assert from 'node:assert/strict';
import { IconRaster } from '../src/ui/icon-mesh-raster.ts';

const view = {px: 32, S: 24, cx: 0, cy: 0};
const rgb = (r,g,b) => () => [r,g,b];
const triangle = [[-0.8,0.2,0],[0.8,0.2,0],[0,-0.8,0]];
const nearer = triangle.map(p => p.map(n => n+0.5)); // identical image coordinates, larger depth
const draw = (r, t, colour) => r.triangle(...t, colour, 0);
const at = (r, x, y) => [...r.pixels.subarray((y*r.size+x)*4,(y*r.size+x)*4+4)];

test('near authored triangles occlude farther procedural parts in either order', () => {
  const a = new IconRaster(view), b = new IconRaster(view);
  draw(a, triangle, rgb(255,0,0)); draw(a, nearer, rgb(0,255,0));
  draw(b, nearer, rgb(0,255,0)); draw(b, triangle, rgb(255,0,0));
  assert.deepEqual(a.pixels,b.pixels);
  assert.deepEqual(at(a,32,32),[0,255,0,255]);
  assert.deepEqual(at(a,0,0),[0,0,0,0]);
});

test('procedural companions are textured and lit, and empty pixels remain transparent', () => {
  const r = new IconRaster(view);
  r.triangle(...triangle, (u,v)=>[u*255,v*255,200], 0.5);
  const p = at(r,32,32);
  assert.ok(p[0]>0 && p[0]<128 && p[1]>0 && p[1]<128);
  assert.equal(p[2],100); assert.equal(p[3],255);
  assert.deepEqual(at(r,0,0),[0,0,0,0]);
});
