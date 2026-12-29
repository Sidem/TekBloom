// The scan pass's GLSL (scan-pass.ts draws it): the glow of a deposit in the ground, the ring of light on the ground over
// it, the beam between the two, the blocks of the one looked at, and the wave that wakes them. `SHARP` is the advanced
// scanner's glow: a true outline with a line at every block of depth, where the basic one's is a soft cloud. Colours are
// display colours, each edged with a thin dark line so a pale ore still shows on snow; `LINEAR` converts them (GFX-LINEAR). Alpha stays the scene's (it says what blooms: post-glsl.ts).

const OUT = /* glsl */ `
out vec4 o_color;
const vec3 DARK = vec3(0.06, 0.07, 0.10);
void put(vec3 c, float a) {
#ifdef LINEAR
  c = pow(c, vec3(2.2));
#endif
  o_color = vec4(c, clamp(a, 0.0, 1.0));
}`;

/** The instance record of a deposit (`ITEM_FLOATS` in scan-pass.ts). Positions are relative to the camera. */
const ITEM = /* glsl */ `
layout(location = 1) in vec4 a_centre; // xyz, the ground's y over it
layout(location = 2) in vec4 a_radii;  // xyz, glow
layout(location = 3) in vec4 a_colour; // rgb, focus
`;

export const GLOW_VERT = /* glsl */ `#version 300 es
precision highp float;
layout(location = 0) in vec3 a_pos; // -0.5..0.5
${ITEM}
uniform mat4 u_viewProj;
out vec3 v_at;
flat out vec3 v_centre;
flat out vec4 v_radii;
flat out vec4 v_colour;
void main() {
  v_centre = a_centre.xyz;
  v_radii = a_radii;
  v_colour = a_colour;
  v_at = a_centre.xyz + a_pos * 2.0 * a_radii.xyz * 1.5;
  gl_Position = u_viewProj * vec4(v_at, 1.0);
}`;

export const GLOW_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec3 v_at;
flat in vec3 v_centre;
flat in vec4 v_radii;
flat in vec4 v_colour;
uniform float u_time;
uniform float u_eyeY;
${OUT}
void main() {
  // The ray through this pixel in the space where the deposit is a unit ball: q is how near its middle it passes.
  vec3 dir = normalize(v_at);
  vec3 o = -v_centre / v_radii.xyz, e = dir / v_radii.xyz;
  float a = dot(e, e), b = dot(o, e);
  float t = max(-b / a, 0.0);
  vec3 p = o + e * t;
  float q = dot(p, p);
  float focus = v_colour.a;
  vec3 pale = mix(v_colour.rgb, vec3(1.0), 0.55);
#ifdef SHARP
  if (q > 1.0) discard;
  float near = t - sqrt((1.0 - q) / a); // where the ray enters
  float depth = fract(dir.y * max(near, 0.0) + u_eyeY);
  float line = near > 0.0 ? smoothstep(0.38, 0.5, abs(depth - 0.5)) : 0.0;
  float rim = smoothstep(0.70, 0.90, q), edge = smoothstep(0.93, 0.97, q);
  float body = 0.34 * (1.0 - 0.75 * focus); // looked at, its blocks show instead
  put(mix(mix(v_colour.rgb, pale, max(rim, line * 0.5)), DARK, edge * 0.8), (body + rim * 0.5 + line * 0.16 * (1.0 - focus)) * v_radii.a);
#else
  // A cloud with a restless edge: about here, about this big.
  float wobble = sin(p.x * 4.1 + u_time * 0.9) * sin(p.y * 3.7 - u_time * 0.7) * sin(p.z * 4.6 + u_time * 1.1);
  float s = 1.0 - smoothstep(0.05, 1.55, q + wobble * 0.35);
  if (s <= 0.0) discard;
  float pulse = 0.9 + 0.1 * sin(u_time * 2.4);
  float skin = smoothstep(0.12, 0.4, s) * (1.0 - smoothstep(0.4, 0.75, s)); // a brighter edge, so it reads on any ground
  float edge = smoothstep(0.03, 0.12, s) * (1.0 - smoothstep(0.12, 0.26, s));
  vec3 c = mix(mix(v_colour.rgb, pale, max(skin * 0.8, s * s * 0.4 * focus)), DARK, edge * 0.85);
  put(c, max((smoothstep(0.0, 0.7, s) * 0.72 + skin * 0.18) * pulse, edge * 0.42) * v_radii.a);
#endif
}`;

export const RING_VERT = /* glsl */ `#version 300 es
precision highp float;
${ITEM}
layout(location = 4) in vec4 a_r0;
layout(location = 5) in vec4 a_r1;
layout(location = 6) in vec4 a_r2;
layout(location = 7) in vec4 a_r3;
layout(location = 8) in vec4 a_r4;
layout(location = 9) in vec4 a_r5;
uniform mat4 u_viewProj;
uniform float u_height;
flat out vec4 v_colour;
flat out float v_glow;
out vec2 v_uv; // round the ring in points, up 0..1
void main() {
  vec4 rim[6] = vec4[6](a_r0, a_r1, a_r2, a_r3, a_r4, a_r5);
  int i = gl_VertexID / 2, k = i % 24;
  float up = float(gl_VertexID & 1), turn = float(i) / 24.0 * 6.2831853;
  float y = rim[k / 4][k % 4] + up * u_height - (1.0 - up) * 0.25;
  vec3 at = vec3(a_centre.x + cos(turn) * a_radii.x, y, a_centre.z + sin(turn) * a_radii.z);
  v_uv = vec2(float(i), up);
  v_colour = a_colour;
  v_glow = a_radii.a;
  gl_Position = u_viewProj * vec4(at, 1.0);
}`;

export const RING_FRAG = /* glsl */ `#version 300 es
precision highp float;
flat in vec4 v_colour;
flat in float v_glow;
in vec2 v_uv;
uniform float u_strength;
uniform float u_time;
${OUT}
void main() {
  float up = 1.0 - v_uv.y;
  float a = up * up * 0.55 + smoothstep(0.80, 0.92, up) * 0.45;
#ifndef SHARP
  a *= 0.35 + 0.65 * smoothstep(0.2, 0.45, abs(fract(v_uv.x * 0.5 + u_time * 0.12) - 0.5)); // broken: about here
#endif
  float edge = smoothstep(0.70, 0.74, up) * (1.0 - smoothstep(0.78, 0.82, up));
  put(mix(mix(v_colour.rgb, vec3(1.0), 0.12 + 0.2 * v_colour.a), DARK, edge * 0.7), a * u_strength * v_glow);
}`;

export const BEAM_VERT = /* glsl */ `#version 300 es
precision highp float;
${ITEM}
layout(location = 4) in float a_rise; // how far over the ground it ends
uniform mat4 u_viewProj;
flat out vec4 v_colour;
flat out vec3 v_span; // the ground, the top, glow
out vec2 v_at;        // across -1..1, y
void main() {
  float x = float(gl_VertexID & 1) * 2.0 - 1.0, up = float(gl_VertexID >> 1);
  float dist = length(a_centre.xz);
  vec2 side = dist > 0.01 ? vec2(-a_centre.z, a_centre.x) / dist : vec2(1.0, 0.0);
  float wide = 1.5 * (0.05 + dist * 0.0035) * (1.0 + 0.6 * a_colour.a);
  float top = a_centre.w + a_rise;
  float y = mix(a_centre.y, top, up);
  v_at = vec2(x, y);
  v_colour = a_colour;
  v_span = vec3(a_centre.w, top, a_radii.a);
  gl_Position = u_viewProj * vec4(a_centre.x + side.x * x * wide, y, a_centre.z + side.y * x * wide, 1.0);
}`;

export const BEAM_FRAG = /* glsl */ `#version 300 es
precision highp float;
flat in vec4 v_colour;
flat in vec3 v_span;
in vec2 v_at;
uniform float u_time;
${OUT}
void main() {
  float side = abs(v_at.x), core = max(0.0, 1.0 - side * side * 2.2), edge = smoothstep(0.55, 0.7, side);
  float a;
  if (v_at.y > v_span.x) a = 0.9; // over the ground: a steady light
  else a = 0.75 * smoothstep(0.25, 0.4, abs(fract(v_at.y * 0.4 + u_time * 0.7) - 0.5)); // under it: dashes running down
  put(mix(mix(v_colour.rgb, vec3(1.0), 0.15 + 0.3 * core), DARK, edge), mix(0.5 + 0.5 * core, 0.45 * (1.0 - smoothstep(0.8, 1.0, side)), edge) * a * v_span.z);
}`;

export const BLOCK_VERT = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
layout(location = 0) in ivec4 a_face; // the block, which side
uniform mat4 u_viewProj;
uniform ivec3 u_eyeCell;
uniform vec3 u_eyePart;
out vec2 v_uv;
flat out float v_shade;
void main() {
  int axis = a_face.w >> 1, back = a_face.w & 1;
  int i = int[6](0, 1, 2, 0, 2, 3)[gl_VertexID];
  vec2 uv = vec2(i == 1 || i == 2 ? 1.0 : 0.0, i >= 2 ? 1.0 : 0.0);
  v_uv = uv;
  if (back == 1) uv = uv.yx; // so both ways wind outward
  vec3 p = axis == 0 ? vec3(1.0, uv.x, uv.y) : axis == 1 ? vec3(uv.y, 1.0, uv.x) : vec3(uv.x, uv.y, 1.0);
  if (back == 1) p[axis] = 0.0;
  v_shade = axis == 1 ? 1.0 : axis == 0 ? 0.72 : 0.86;
  gl_Position = u_viewProj * vec4(vec3(a_face.xyz - u_eyeCell) - u_eyePart + p, 1.0);
}`;

export const BLOCK_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 v_uv;
flat in float v_shade;
uniform vec3 u_colour;
uniform float u_glow;
${OUT}
void main() {
  vec2 d = abs(v_uv - 0.5) * 2.0;
  float edge = smoothstep(0.84, 0.94, max(d.x, d.y));
  put(mix(u_colour * v_shade, mix(u_colour, vec3(1.0), 0.6), edge), mix(0.28, 0.6, edge) * u_glow);
}`;

export const WAVE_VERT = /* glsl */ `#version 300 es
precision highp float;
layout(location = 0) in vec4 a_at; // relative to the camera, up 0..1
uniform mat4 u_viewProj;
out float v_up;
void main() {
  v_up = a_at.w;
  gl_Position = u_viewProj * vec4(a_at.xyz, 1.0);
}`;

export const WAVE_FRAG = /* glsl */ `#version 300 es
precision highp float;
in float v_up;
uniform vec4 u_colour;
${OUT}
void main() {
  float up = 1.0 - v_up;
  put(mix(u_colour.rgb, vec3(1.0), smoothstep(0.4, 0.7, up) * 0.55), (up * up * 0.6 + smoothstep(0.3, 0.45, up) * 0.4) * u_colour.a);
}`;
