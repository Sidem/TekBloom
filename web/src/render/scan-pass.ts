// A scan drawn into the world (SCAN-VIEW; ui/scan-echo.ts says what is lit and how strongly): a wave of light runs out over
// the ground, and each deposit it passes glows through the rock in its ore's colour, with a ring of light on the ground as
// wide as the deposit under it and a beam down to it, so a player sees where to go, where to dig, how far down and how
// big. The advanced scanner's glow is the true shape, and the deposit looked at shows its blocks.
//
// Order: glows (no depth test: they are in the ground), blocks, rings (twice: hidden by hills, then faintly through them),
// beams, the wave. One instanced draw each, nothing at all while no scan is lit. The shaders are in scan-glsl.ts. To draw
// something else at a deposit: a program over the same instance buffer (`ITEM_FLOATS`), drawn in `draw`.

import { cubeVertices } from './geometry';
import { createProgram, uniforms, type Uniforms } from './gl';
import * as G from './scan-glsl';

/** A deposit a scan found (read by ui/scan-echo.ts from the engine's records). */
export interface ScanDeposit {
  id: string;
  name: string;
  ore: number;
  tier: number;
  /** How big it is, 1 to 5, on one scale for every tier. */
  rank: number;
  units: number;
  minutes: number;
  /** Its place in the scan, for `scan_blocks`. */
  nth: number;
  x: number;
  y: number;
  z: number;
  radii: [number, number, number];
  /** The y of the ground over its middle, and round its outline. */
  ground: number;
  rim: Float32Array;
  /** 0xRRGGBB */
  colour: number;
  /** Blocks from where the scan was taken, along the ground. */
  dist: number;
}

export interface ScanFrame {
  items: { deposit: ScanDeposit; glow: number; focus: number; beam: boolean; rise: number }[];
  /** The wave: where it started, how far out it is (0..1 of `range`), and the ground along its spokes. */
  wave: { origin: [number, number, number]; heights: Float32Array; spokes: number; reach: number; range: number } | null;
  /** An advanced scanner's scan. */
  sharp: boolean;
  /** The blocks of one deposit: x, y, z, open sides (`fields` numbers each). */
  blocks: { id: string; cells: Int32Array; fields: number } | null;
  time: number;
}

const RIM = 24;
/** Centre and ground, radii and glow, colour and focus, the rim's heights, the beam's rise. */
const ITEM_FLOATS = 12 + RIM + 1;
const RING_HEIGHT = 1.6;
const WAVE_HEIGHT = 3.5;
/** The wave's colour, as each scanner's screen. */
const WAVE_BASIC = [0.47, 0.92, 0.58];
const WAVE_SHARP = [0.72, 0.56, 1.0];

type Prog<K extends string> = { prog: WebGLProgram; u: Uniforms<K> };

export class ScanPass {
  private readonly glow: Prog<'u_viewProj' | 'u_time' | 'u_eyeY'>[];
  private readonly ring: Prog<'u_viewProj' | 'u_time' | 'u_height' | 'u_strength'>[];
  private readonly beam: Prog<'u_viewProj' | 'u_time'>;
  private readonly block: Prog<'u_viewProj' | 'u_eyeCell' | 'u_eyePart' | 'u_colour' | 'u_glow'>;
  private readonly wave: Prog<'u_viewProj' | 'u_colour'>;
  private readonly items: WebGLBuffer;
  private readonly glowVao: WebGLVertexArrayObject;
  private readonly ringVao: WebGLVertexArrayObject;
  private readonly beamVao: WebGLVertexArrayObject;
  private readonly blockVao: WebGLVertexArrayObject;
  private readonly blockBuffer: WebGLBuffer;
  private readonly waveVao: WebGLVertexArrayObject;
  private readonly waveBuffer: WebGLBuffer;
  private data = new Float32Array(64 * ITEM_FLOATS);
  /** The block list on the GPU and its faces. */
  private uploaded: Int32Array | null = null;
  private faces = 0;

  constructor(private readonly gl: WebGL2RenderingContext, linear: boolean) {
    const lin = linear ? ['LINEAR'] : [];
    const make = <K extends string>(vert: string, frag: string, names: readonly K[], defines: string[] = []): Prog<K> => {
      const prog = createProgram(gl, vert, frag, [...lin, ...defines]);
      return { prog, u: uniforms(gl, prog, names) };
    };
    const both = [[], ['SHARP']];
    this.glow = both.map((d) => make(G.GLOW_VERT, G.GLOW_FRAG, ['u_viewProj', 'u_time', 'u_eyeY'], d));
    this.ring = both.map((d) => make(G.RING_VERT, G.RING_FRAG, ['u_viewProj', 'u_time', 'u_height', 'u_strength'], d));
    this.beam = make(G.BEAM_VERT, G.BEAM_FRAG, ['u_viewProj', 'u_time']);
    this.block = make(G.BLOCK_VERT, G.BLOCK_FRAG, ['u_viewProj', 'u_eyeCell', 'u_eyePart', 'u_colour', 'u_glow']);
    this.wave = make(G.WAVE_VERT, G.WAVE_FRAG, ['u_viewProj', 'u_colour']);

    this.items = gl.createBuffer()!;
    const instanced = (rims: boolean, rise: boolean): WebGLVertexArrayObject => {
      const vao = gl.createVertexArray()!;
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.items);
      const field = (loc: number, size: number, at: number) => {
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, size, gl.FLOAT, false, ITEM_FLOATS * 4, at * 4);
        gl.vertexAttribDivisor(loc, 1);
      };
      for (let i = 0; i < 3; i++) field(1 + i, 4, i * 4);
      if (rims) for (let i = 0; i < RIM / 4; i++) field(4 + i, 4, 12 + i * 4);
      if (rise) field(4, 1, 12 + RIM);
      return vao;
    };
    this.glowVao = instanced(false, false);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()!);
    gl.bufferData(gl.ARRAY_BUFFER, cubeVertices(), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
    this.ringVao = instanced(true, false);
    this.beamVao = instanced(false, true);

    this.blockVao = gl.createVertexArray()!;
    this.blockBuffer = gl.createBuffer()!;
    gl.bindVertexArray(this.blockVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.blockBuffer);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribIPointer(0, 4, gl.INT, 0, 0);
    gl.vertexAttribDivisor(0, 1);

    this.waveVao = gl.createVertexArray()!;
    this.waveBuffer = gl.createBuffer()!;
    gl.bindVertexArray(this.waveVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.waveBuffer);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
  }

  /** Draws the scan over the finished world; returns the draw calls. */
  draw(viewProj: Float32Array, eye: [number, number, number], scan: ScanFrame | null): number {
    if (!scan) return 0;
    const gl = this.gl;
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    gl.depthMask(false);
    gl.disable(gl.DEPTH_TEST);
    let calls = 0;
    const [count, beams] = this.pack(scan, eye);
    const kind = scan.sharp ? 1 : 0;
    if (count > 0) {
      const { prog, u } = this.glow[kind];
      gl.useProgram(prog);
      gl.uniformMatrix4fv(u.u_viewProj, false, viewProj);
      gl.uniform1f(u.u_time, scan.time % 1000);
      gl.uniform1f(u.u_eyeY, eye[1] - Math.floor(eye[1]));
      gl.bindVertexArray(this.glowVao);
      gl.cullFace(gl.FRONT); // the far sides of the box round it, so it still draws from inside
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, count);
      gl.cullFace(gl.BACK);
      calls++;
    }
    calls += this.drawBlocks(viewProj, eye, scan);
    gl.disable(gl.CULL_FACE);
    if (beams > 0) {
      const { prog, u } = this.ring[kind];
      gl.useProgram(prog);
      gl.uniformMatrix4fv(u.u_viewProj, false, viewProj);
      gl.uniform1f(u.u_time, scan.time % 1000);
      gl.uniform1f(u.u_height, RING_HEIGHT);
      gl.bindVertexArray(this.ringVao);
      gl.uniform1f(u.u_strength, 0.22);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (RIM + 1) * 2, beams);
      gl.enable(gl.DEPTH_TEST);
      gl.uniform1f(u.u_strength, 0.9);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (RIM + 1) * 2, beams);
      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(this.beam.prog);
      gl.uniformMatrix4fv(this.beam.u.u_viewProj, false, viewProj);
      gl.uniform1f(this.beam.u.u_time, scan.time % 1000);
      gl.bindVertexArray(this.beamVao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, beams);
      calls += 3;
    }
    gl.enable(gl.DEPTH_TEST);
    if (scan.wave) calls += this.drawWave(viewProj, eye, scan.wave, scan.sharp ? WAVE_SHARP : WAVE_BASIC);
    gl.enable(gl.CULL_FACE);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
    return calls;
  }

  /** Fills the instance buffer, the ones with a ring and beam first; returns how many there are of all and of those. */
  private pack(scan: ScanFrame, eye: [number, number, number]): [number, number] {
    const { items } = scan;
    if (this.data.length < items.length * ITEM_FLOATS) this.data = new Float32Array(items.length * 2 * ITEM_FLOATS);
    let n = 0, beams = 0;
    for (const withBeam of [true, false]) {
      for (const { deposit: d, glow, focus, beam, rise } of items) {
        if (beam !== withBeam) continue;
        const o = n * ITEM_FLOATS;
        const [r, g, b] = lampColour(d.colour);
        this.data.set([d.x - eye[0], d.y - eye[1], d.z - eye[2], d.ground - eye[1], ...d.radii, glow, r, g, b, focus], o);
        for (let i = 0; i < RIM; i++) this.data[o + 12 + i] = d.rim[i] - eye[1];
        this.data[o + 12 + RIM] = rise;
        n++;
      }
      if (withBeam) beams = n;
    }
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.items);
    gl.bufferData(gl.ARRAY_BUFFER, this.data, gl.STREAM_DRAW, 0, n * ITEM_FLOATS);
    return [n, beams];
  }

  private drawBlocks(viewProj: Float32Array, eye: [number, number, number], scan: ScanFrame): number {
    const { blocks } = scan;
    const item = blocks && scan.items.find((i) => i.deposit.id === blocks.id);
    if (!blocks || !item) return 0;
    const gl = this.gl;
    if (this.uploaded !== blocks.cells) {
      this.uploaded = blocks.cells;
      const faces: number[] = [];
      for (let i = 0; i < blocks.cells.length; i += blocks.fields) {
        const [x, y, z, open] = blocks.cells.subarray(i, i + 4);
        for (let side = 0; side < 6; side++) if (open & (1 << side)) faces.push(x, y, z, side);
      }
      this.faces = faces.length / 4;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.blockBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Int32Array(faces), gl.STATIC_DRAW);
    }
    if (this.faces === 0) return 0;
    const { prog, u } = this.block;
    const cell = eye.map(Math.floor);
    gl.useProgram(prog);
    gl.uniformMatrix4fv(u.u_viewProj, false, viewProj);
    gl.uniform3i(u.u_eyeCell, cell[0], cell[1], cell[2]);
    gl.uniform3f(u.u_eyePart, eye[0] - cell[0], eye[1] - cell[1], eye[2] - cell[2]);
    gl.uniform3fv(u.u_colour, lampColour(item.deposit.colour));
    gl.uniform1f(u.u_glow, item.glow);
    gl.bindVertexArray(this.blockVao);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, this.faces);
    return 1;
  }

  /** The wave: a low wall of light on the ground, `reach` of the way out. */
  private drawWave(viewProj: Float32Array, eye: [number, number, number], w: NonNullable<ScanFrame['wave']>, colour: number[]): number {
    const gl = this.gl;
    const steps = w.heights.length / w.spokes - 1;
    const r = w.reach * w.range, at = w.reach * steps, step = Math.min(steps - 1, Math.floor(at));
    const verts = new Float32Array((w.spokes + 1) * 8);
    for (let i = 0; i <= w.spokes; i++) {
      const turn = (i / w.spokes) * Math.PI * 2, s = (i % w.spokes) * (steps + 1) + step;
      const y = w.heights[s] + (w.heights[s + 1] - w.heights[s]) * (at - step) - eye[1];
      const x = w.origin[0] + Math.cos(turn) * r - eye[0], z = w.origin[2] + Math.sin(turn) * r - eye[2];
      // It reaches into the ground, which hides that part: the heights are only sampled.
      verts.set([x, y - 2, z, 0, x, y + WAVE_HEIGHT, z, 1], i * 8);
    }
    gl.useProgram(this.wave.prog);
    gl.uniformMatrix4fv(this.wave.u.u_viewProj, false, viewProj);
    gl.uniform4f(this.wave.u.u_colour, colour[0], colour[1], colour[2], 1 - w.reach ** 3);
    gl.bindVertexArray(this.waveVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.waveBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STREAM_DRAW);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, (w.spokes + 1) * 2);
    return 1;
  }
}

/** An ore's colour as light: a dark one (coal) is lifted, since a black glow shows nothing in the ground. */
export function lampColour(rgb: number): [number, number, number] {
  const c = [(rgb >> 16) & 255, (rgb >> 8) & 255, rgb & 255].map((v) => v / 255);
  const top = Math.max(...c);
  const lift = top < 0.45 ? 0.45 - top : 0;
  return [c[0] + lift, c[1] + lift, c[2] + lift * 1.25];
}
