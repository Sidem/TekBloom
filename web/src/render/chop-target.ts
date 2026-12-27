// The target on a grown tree's bark (TREE-TARGET): a round bullseye that faces out of the trunk where the next swing
// counts double, breathing slowly, bursting outwards when it was just struck. The engine says where (`chop_mark_at`,
// api/felling.rs: x, y, z, the way it faces x, z, and how fresh the last strike is, 1..0); the disc is one quad, its rings
// drawn in the fragment shader. It shows through the trunk, fainter, so a mark on the far side can be found.
// To restyle it: the ring colours in `frag`.

import { createProgram, uniforms, type Uniforms } from './gl';

/** Half the width of the quad, in blocks: the bullseye itself takes 5/8 of it, the rest is room for the burst. */
const HALF = 0.56;
/** How far the disc stands off the bark. */
const OFF_BARK = 0.06;

export class ChopTarget {
  private readonly prog: WebGLProgram;
  private readonly u: Uniforms<'u_viewProj' | 'u_at' | 'u_side' | 'u_time' | 'u_hit' | 'u_alpha'>;
  private readonly vao: WebGLVertexArrayObject;

  constructor(private readonly gl: WebGL2RenderingContext) {
    this.prog = createProgram(gl, vert, frag);
    this.u = uniforms(gl, this.prog, ['u_viewProj', 'u_at', 'u_side', 'u_time', 'u_hit', 'u_alpha'] as const);
    this.vao = gl.createVertexArray()!; // no attributes: the corners come from gl_VertexID
  }

  /** Draws the target relative to `eye`; returns the draw calls. */
  draw(viewProj: Float32Array, mark: ArrayLike<number>, eye: ArrayLike<number>): number {
    if (mark.length !== 6) return 0;
    const gl = this.gl;
    const [x, y, z, nx, nz, hit] = Array.from(mark);
    const at = [x + nx * OFF_BARK - eye[0], y - eye[1], z + nz * OFF_BARK - eye[2]];
    const facing = -(at[0] * nx + at[2] * nz) > 0;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.useProgram(this.prog);
    gl.uniformMatrix4fv(this.u.u_viewProj, false, viewProj);
    gl.uniform3f(this.u.u_at, at[0], at[1], at[2]);
    gl.uniform2f(this.u.u_side, -nz * HALF, nx * HALF);
    gl.uniform1f(this.u.u_time, (performance.now() / 1000) % 1000);
    gl.uniform1f(this.u.u_hit, hit);
    gl.uniform1f(this.u.u_alpha, facing ? 1 : 0.4);
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindVertexArray(null);
    gl.enable(gl.CULL_FACE);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    return 1;
  }
}

const vert = /* glsl */ `#version 300 es
precision highp float;
uniform mat4 u_viewProj;
uniform vec3 u_at;
uniform vec2 u_side;
out vec2 v_uv;
void main() {
  v_uv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  vec3 p = u_at + vec3(u_side.x, 0.0, u_side.y) * v_uv.x + vec3(0.0, ${HALF}, 0.0) * v_uv.y;
  gl_Position = u_viewProj * vec4(p, 1.0);
}`;

const frag = /* glsl */ `#version 300 es
precision highp float;
in vec2 v_uv;
uniform float u_time;
uniform float u_hit;
uniform float u_alpha;
out vec4 o_color;
void main() {
  float r = length(v_uv) * 1.6 / (1.0 + 0.05 * sin(u_time * 4.0));
  float aa = fwidth(r);
  // Rings from the outside in: red, white, red, white, a red middle; a dark rim keeps it readable on pale bark.
  vec3 red = vec3(0.90, 0.13, 0.08), white = vec3(1.0, 0.96, 0.88);
  float ring = r * 5.0;
  vec3 c = mix(white, red, 0.5 + 0.5 * clamp(cos(ring * 3.14159) / max(fwidth(ring) * 3.14159, 0.02), -1.0, 1.0));
  c = mix(c, vec3(0.12, 0.03, 0.02), smoothstep(0.9 - aa, 0.9 + aa, r));
  c = mix(c, vec3(1.0, 0.9, 0.35), u_hit * 0.8);
  float disc = 1.0 - smoothstep(1.0 - aa, 1.0 + aa, r);
  // The burst: a bright ring running outwards while the strike is fresh.
  float burst = u_hit * (1.0 - smoothstep(0.0, 0.12, abs(r - mix(1.55, 0.9, u_hit))));
  o_color = vec4(mix(vec3(1.0, 0.9, 0.35), c, disc), max(disc * 0.95, burst) * u_alpha);
}`;
