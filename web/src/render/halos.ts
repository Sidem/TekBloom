// Halos round the blocks that give light (engine `halos.rs`: lamps, panel lights, torches): one camera-facing quad
// each, drawn after the world with additive blending, a soft round glow in the light's colour. Strong at night, faint
// by day (`sky.day`), faded by the fog.
// No depth test: a flat quad cut by the floor or wall its lamp is set in shows straight, hard edges. Each pixel reads the
// scene's depth instead and fades by how far in front of the glow's middle its surface lies (`FRONT`), so the glow runs
// smoothly over floors, edges and corners, and is gone on the far side of a wall one block thick.
// Instance layout (`game.halo_floats()`): camera-relative centre xyz, radius, colour rgb, strength.

import { createProgram, uniforms } from './gl';
import type { Sky } from './sky';

/** Blocks in front of the light where a surface hides its glow entirely. A lamp's own face is 0.5 in front and the far side
 *  of a one-block wall 1.5, so this lies between: the lamp keeps its glow, and none comes through the wall. */
const FRONT = 1.2;
const DEPTH_UNIT = 8;

const vert = /* glsl */ `#version 300 es
precision highp float;
layout(location = 0) in vec2 a_corner;  // -1..1
layout(location = 1) in vec4 a_i0;      // centre (camera-relative), radius
layout(location = 2) in vec4 a_i1;      // colour, strength
uniform mat4 u_view;
uniform mat4 u_proj;
out vec2 v_corner;
out vec4 v_colour;
out float v_dist;
out vec3 v_at;           // this point of the quad, in view space
flat out vec3 v_centre;  // the light, in view space
void main() {
  vec4 at = u_view * vec4(a_i0.xyz, 1.0);
  float dist = length(at.xyz);
  v_centre = at.xyz;
  // Towards the camera by most of a block, never past it: a close lamp's glow looks a little wider.
  float pull = min(0.9, max(dist - 0.3, 0.0));
  at.xyz *= (dist - pull) / max(dist, 1e-4);
  at.xy += a_corner * a_i0.w;
  v_corner = a_corner;
  v_colour = a_i1;
  v_dist = dist;
  v_at = at.xyz;
  gl_Position = u_proj * at;
}`;

const frag = /* glsl */ `#version 300 es
precision highp float;
in vec2 v_corner;
in vec4 v_colour;
in float v_dist;
in vec3 v_at;
flat in vec3 v_centre;
uniform mat4 u_proj;
uniform highp sampler2D u_depth; // the opaque scene's depth
uniform float u_level;  // how strong halos are now (night 1, day low)
uniform vec2 u_fog;     // fog start, end
out vec4 o_color;
void main() {
  float r2 = dot(v_corner, v_corner);
  if (r2 > 1.0) discard;
  // Along this pixel's ray: how far past the point nearest the light the surface lies (negative: in front of it).
  float z = u_proj[3][2] / (texelFetch(u_depth, ivec2(gl_FragCoord.xy), 0).r * 2.0 - 1.0 + u_proj[2][2]);
  float len = length(v_at);
  float past = z * len / -v_at.z - dot(v_centre, v_at) / len;
  float open = smoothstep(-${FRONT.toFixed(2)}, 0.0, past);
  // A bright middle that falls off softly to nothing at the rim.
  float glow = exp(-r2 * 4.5) * (1.0 - r2) + exp(-r2 * 26.0) * 0.6;
  float fade = 1.0 - smoothstep(u_fog.x, u_fog.y, v_dist);
  o_color = vec4(v_colour.rgb * glow * v_colour.a * u_level * fade * open, 1.0);
}`;

const fragFast = /* glsl */ `#version 300 es
precision highp float;
in vec2 v_corner;
in vec4 v_colour;
in float v_dist;
uniform float u_level;
uniform vec2 u_fog;
out vec4 o_color;
void main() {
  float r2 = dot(v_corner, v_corner);
  if (r2 > 1.0) discard;
  float glow = exp(-r2 * 4.5) * (1.0 - r2) + exp(-r2 * 26.0) * 0.6;
  float fade = 1.0 - smoothstep(u_fog.x, u_fog.y, v_dist);
  o_color = vec4(v_colour.rgb * glow * v_colour.a * u_level * fade, 1.0);
}`;

/** How strong halos are by day and at night. */
const DAY_LEVEL = 0.22;
const NIGHT_LEVEL = 0.85;

export class HaloPipeline {
  private readonly prog: WebGLProgram;
  private readonly u;
  private readonly fastProg: WebGLProgram;
  private readonly fastU;
  private readonly vao: WebGLVertexArrayObject;
  private readonly instances: WebGLBuffer;
  private strideFloats = 0;

  constructor(private readonly gl: WebGL2RenderingContext) {
    this.prog = createProgram(gl, vert, frag);
    this.u = uniforms(gl, this.prog, ['u_view', 'u_proj', 'u_depth', 'u_level', 'u_fog'] as const);
    this.fastProg = createProgram(gl, vert, fragFast);
    this.fastU = uniforms(gl, this.fastProg, ['u_view', 'u_proj', 'u_level', 'u_fog'] as const);
    this.vao = gl.createVertexArray()!;
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()!);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
    this.instances = gl.createBuffer()!;
    for (const loc of [1, 2]) {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribDivisor(loc, 1);
    }
    gl.bindVertexArray(null);
  }

  /** Draws `count` halos of `floats` floats each from `halos`. When `depthTex` is provided, uses soft depth-fade
   *  occlusion; when null (no depth resolve needed), uses hardware depth test so lamps don't force an MSAA depth blit. */
  draw(depthTex: WebGLTexture | null, view: Float32Array, proj: Float32Array, sky: Sky, fog: [number, number], halos: Float32Array, count: number, floats: number): number {
    if (count === 0) return 0;
    const gl = this.gl;
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instances);
    gl.bufferData(gl.ARRAY_BUFFER, halos, gl.STREAM_DRAW, 0, count * floats);
    if (floats !== this.strideFloats) {
      this.strideFloats = floats;
      gl.vertexAttribPointer(1, 4, gl.FLOAT, false, floats * 4, 0);
      gl.vertexAttribPointer(2, 4, gl.FLOAT, false, floats * 4, 16);
    }
    const level = DAY_LEVEL + (NIGHT_LEVEL - DAY_LEVEL) * (1 - sky.day);
    if (depthTex) {
      gl.useProgram(this.prog);
      gl.uniformMatrix4fv(this.u.u_view, false, view);
      gl.uniformMatrix4fv(this.u.u_proj, false, proj);
      gl.activeTexture(gl.TEXTURE0 + DEPTH_UNIT);
      gl.bindTexture(gl.TEXTURE_2D, depthTex);
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(this.u.u_depth, DEPTH_UNIT);
      gl.uniform1f(this.u.u_level, level);
      gl.uniform2f(this.u.u_fog, fog[0], fog[1]);
      gl.disable(gl.DEPTH_TEST);
    } else {
      gl.useProgram(this.fastProg);
      gl.uniformMatrix4fv(this.fastU.u_view, false, view);
      gl.uniformMatrix4fv(this.fastU.u_proj, false, proj);
      gl.uniform1f(this.fastU.u_level, level);
      gl.uniform2f(this.fastU.u_fog, fog[0], fog[1]);
      gl.enable(gl.DEPTH_TEST);
    }
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE); // alpha says what blooms (post-glsl.ts): keep it
    gl.disable(gl.CULL_FACE);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
    gl.bindVertexArray(null);
    gl.depthMask(true);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    return 1;
  }
}
