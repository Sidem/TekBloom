// Cross-chunk Sculta batches: one GPU instance buffer per visible mesh (or its far shape, mesh-lod.ts) and view. Static views
// retain GPU data while their visible chunk/LOD membership is unchanged; dynamic draws reuse their packed scratch
// storage and rotate GPU slots. Chunk centres are rebased before upload, preserving precision far from the origin.
import { boxInFrustum } from './mat4.ts';
import { authoredId, farMeshBounds, MeshRecords, MESH_LOD_SQUARED, RecordReader } from './hybrid-records.ts';
import {
  GPU_VERTEX, linearColour, MESH_DYES, MESH_MATERIALS, meshMaterials, readMeshPack, STATUS_STATES, type MeshMaterial,
} from './mesh-pack.ts';
import { farShape } from './mesh-lod.ts';
import palette from '../art/mesh-palette.json' with { type: 'json' };

import { fetchMeshPack } from './mesh-pack-fetch.ts';
const dyeTable = new Float32Array(Object.values(palette.dyes).slice(0, MESH_DYES).flatMap(linearColour));
const statusTable = new Float32Array(
  STATUS_STATES.flatMap((s) => [...linearColour(palette.status[s]), s === 'off' ? 0 : 1]),
);
let tierTable = new Float32Array(8 * 3);
let tierVersion = 0;

/** Tier colours follow the player's palette setting (render/tier-wire.ts). */
export function setMeshTierColours(colours: readonly number[]): void {
  tierTable = new Float32Array(8 * 3);
  colours.slice(0, 8).forEach((c, i) => tierTable.set(linearColour('#' + c.toString(16).padStart(6, '0')), i * 3));
  tierVersion++;
}

type Location = WebGLUniformLocation | null;
interface MaterialUniforms { mat: Location; tier: Location; status: Location; dye: Location; sent: number }
type Uniforms = { u_mesh: Location; u_round: Location; u_offset: Location };
type Vec3 = readonly [number, number, number];
interface Batch { vao: WebGLVertexArrayObject; instances: WebGLBuffer; cap: number }
/** `source` waits for the first far view of a complex mesh, which turns it into `far`. */
interface Geometry {
  buffer: WebGLBuffer; index: WebGLBuffer; verts: number;
  source?: { vertices: ArrayBuffer; indices: Uint16Array }; far?: Geometry;
}
interface Chunk { origin: Vec3; bounds: number[]; words: Uint32Array }
interface Group { mesh: Geometry; records: MeshRecords; slots: Batch[]; next: number }

/** A set of batches for one view: a scene or shadow's static cache, or the dynamic ring used by all translucent/solid passes. */
class Groups {
  readonly active: Group[] = [];
  private readonly all = new Map<Geometry, Group>();

  private readonly stride: number;
  constructor(stride: number) { this.stride = stride; }

  clear(): void {
    for (const g of this.active) g.records.clear();
    this.active.length = 0;
  }

  append(mesh: Geometry, source: Uint32Array, at: number, x = 0, y = 0, z = 0): void {
    let g = this.all.get(mesh);
    if (!g) {
      g = { mesh, records: new MeshRecords(this.stride), slots: [], next: 0 };
      this.all.set(mesh, g);
    }
    if (!g.records.length) this.active.push(g);
    g.records.append(source, at, x, y, z);
  }
}

class StaticView {
  readonly groups: Groups;
  readonly visible: Chunk[] = [];
  readonly far: boolean[] = [];
  anchor: Vec3 = [0, 0, 0];
  constructor(stride: number) { this.groups = new Groups(stride); }
}

export class HybridMeshes {
  private readonly models = new Map<number, Geometry>();
  private readonly chunks = new Map<number, Chunk>();
  private readonly views: StaticView[];
  private readonly dynamic: Groups;
  private readonly reader = new RecordReader();
  private loaded = false;
  private materials: Float32Array = new Float32Array(0);
  private readonly programs = new Map<WebGLProgram, MaterialUniforms>();
  private readonly gl: WebGL2RenderingContext;
  private readonly stride: number;

  constructor(gl: WebGL2RenderingContext, stride: number, pack = fetchMeshPack()) {
    this.gl = gl;
    this.stride = stride;
    this.views = Array.from({ length: 4 }, () => new StaticView(stride)); // scene + three sun cascades
    this.dynamic = new Groups(stride);
    pack
      .then((buffer) => this.load(buffer))
      .catch((error) => console.error('Sculta mesh pack failed to load', error));
  }

  /** A change from fallback/no mesh to loaded meshes also invalidates cached shadows. */
  get ready(): boolean { return this.loaded; }

  private geometry(vertices: ArrayBuffer, indices: Uint16Array): Geometry {
    const gl = this.gl, buffer = gl.createBuffer()!, index = gl.createBuffer()!;
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    return { buffer, index, verts: indices.length };
  }

  private load(buffer: ArrayBuffer): void {
    const pack = readMeshPack(buffer);
    if (pack.materials.length > MESH_MATERIALS) {
      console.error(`mesh pack: ${pack.materials.length} materials, the shader holds ${MESH_MATERIALS}`);
    }
    const named = palette.materials as Record<string, MeshMaterial>;
    this.materials = meshMaterials(pack.materials.slice(0, MESH_MATERIALS), named);
    for (const mesh of pack.meshes) {
      const model = this.geometry(mesh.vertices, mesh.indices);
      // A small mesh is its own far shape: merging its few vertices could close a belt's open tread.
      if (mesh.indices.length > 72 * 3) model.source = mesh;
      this.models.set(mesh.id, model);
    }
    this.loaded = true;
  }

  /** What to draw of `model` past the LOD distance, made the first time it is needed. */
  private farOf(model: Geometry): Geometry {
    if (model.source) {
      const { vertices, indices } = farShape(model.source.vertices, model.source.indices);
      model.source = undefined;
      model.far = this.geometry(vertices, indices);
    }
    return model.far ?? model;
  }

  private bindMaterials(prog: WebGLProgram): void {
    const gl = this.gl;
    let u = this.programs.get(prog);
    if (!u) {
      const at = (name: string) => gl.getUniformLocation(prog, name);
      u = { mat: at('u_meshMat'), tier: at('u_meshTier'), status: at('u_meshStatus'), dye: at('u_meshDye'), sent: -1 };
      this.programs.set(prog, u);
    }
    if (u.sent === tierVersion) return;
    gl.uniform4fv(u.mat, this.materials);
    gl.uniform3fv(u.tier, tierTable);
    gl.uniform4fv(u.status, statusTable);
    gl.uniform3fv(u.dye, dyeTable);
    u.sent = tierVersion;
  }

  private batch(mesh: Geometry): Batch {
    const gl = this.gl;
    const vao = gl.createVertexArray()!, instances = gl.createBuffer()!;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.index);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.SHORT, true, GPU_VERTEX, 0);
    gl.enableVertexAttribArray(4);
    gl.vertexAttribPointer(4, 3, gl.SHORT, true, GPU_VERTEX, 8);
    gl.enableVertexAttribArray(5);
    gl.vertexAttribPointer(5, 1, gl.UNSIGNED_BYTE, false, GPU_VERTEX, 14);
    gl.bindBuffer(gl.ARRAY_BUFFER, instances);
    const stride = this.stride * 4;
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 0);
    gl.vertexAttribIPointer(2, 4, gl.UNSIGNED_INT, stride, 12);
    gl.vertexAttribIPointer(3, 1, gl.UNSIGNED_INT, stride, 28);
    for (const loc of [1, 2, 3]) {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribDivisor(loc, 1);
    }
    gl.bindVertexArray(null);
    return { vao, instances, cap: 0 };
  }

  private upload(batch: Batch, records: MeshRecords, usage: number): void {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, batch.instances);
    if (usage === gl.STATIC_DRAW && records.length <= batch.cap) {
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, records.words, 0, records.length);
    } else {
      gl.bufferData(gl.ARRAY_BUFFER, records.words, usage, 0, records.length);
      batch.cap = records.length;
    }
  }

  upsert(key: number, origin: Vec3, bounds: ArrayLike<number>, records: Float32Array, count: number): void {
    const words = this.reader.view(records), start = records.byteOffset / 4, end = start + count * this.stride;
    let copy: MeshRecords | undefined;
    for (let i = start; i < end; i += this.stride) {
      if (authoredId(words[i + 6])) (copy ??= new MeshRecords(this.stride)).append(words, i);
    }
    if (copy) this.chunks.set(key, { origin, bounds: Array.from(bounds), words: copy.words.slice(0, copy.length) });
    else this.remove(key);
  }

  remove(key: number): void { this.chunks.delete(key); }

  /** Select chunks for this view without allocating. Membership/LOD changes alone invalidate its instance buffers. */
  private select(view: StaticView, planes: Float32Array, eye: Vec3): boolean {
    let n = 0, changed = false;
    for (const c of this.chunks.values()) {
      const b = c.bounds, x = c.origin[0] - eye[0], y = c.origin[1] - eye[1], z = c.origin[2] - eye[2];
      if (!boxInFrustum(planes, x+b[0], y+b[1], z+b[2], x+b[3], y+b[4], z+b[5])) continue;
      const far = farMeshBounds(x, y, z, b);
      if (view.visible[n] !== c || view.far[n] !== far) changed = true;
      view.visible[n] = c;
      view.far[n++] = far;
    }
    if (view.visible.length !== n) changed = true;
    view.visible.length = view.far.length = n;
    return changed;
  }

  private rebuild(view: StaticView): void {
    view.groups.clear();
    if (!view.visible.length) return;
    view.anchor = view.visible[0].origin;
    const [ax, ay, az] = view.anchor;
    for (let k = 0; k < view.visible.length; k++) {
      const c = view.visible[k], x = c.origin[0] - ax, y = c.origin[1] - ay, z = c.origin[2] - az;
      for (let i = 0; i < c.words.length; i += this.stride) {
        const model = this.models.get(authoredId(c.words[i + 6]));
        if (model) view.groups.append(view.far[k] ? this.farOf(model) : model, c.words, i, x, y, z);
      }
    }
    for (const g of view.groups.active) {
      const slot = g.slots[0] ?? (g.slots[0] = this.batch(g.mesh));
      this.upload(slot, g.records, this.gl.STATIC_DRAW);
    }
  }

  private begin(u: Uniforms, prog: WebGLProgram, x: number, y: number, z: number): void {
    const gl = this.gl;
    gl.uniform1i(u.u_mesh, 1);
    gl.uniform1i(u.u_round, 0);
    gl.uniform3f(u.u_offset, x, y, z);
    this.bindMaterials(prog);
  }

  private end(u: Uniforms): void {
    this.gl.uniform1i(u.u_mesh, 0);
    this.gl.bindVertexArray(null);
  }

  drawStatic(planes: Float32Array, eye: Vec3, u: Uniforms, prog: WebGLProgram, viewIndex = 0): number {
    if (!this.loaded) return 0;
    const view = this.views[viewIndex];
    if (this.select(view, planes, eye)) this.rebuild(view);
    const active = view.groups.active;
    if (!active.length) return 0;
    const gl = this.gl, [x, y, z] = view.anchor;
    this.begin(u, prog, x-eye[0], y-eye[1], z-eye[2]);
    for (const g of active) {
      gl.bindVertexArray(g.slots[0].vao);
      gl.drawElementsInstanced(gl.TRIANGLES, g.mesh.verts, gl.UNSIGNED_SHORT, 0, g.records.length / this.stride);
    }
    this.end(u);
    return active.length;
  }

  drawDynamic(records: Float32Array, count: number, u: Uniforms, prog: WebGLProgram, fullDetail: boolean): number {
    if (!this.loaded || !count) return 0;
    const groups = this.dynamic;
    groups.clear();
    const words = this.reader.view(records), start = records.byteOffset / 4;
    for (let i = 0; i < count; i++) {
      const at = i * this.stride;
      const id = authoredId(words[start + at + 6]);
      if (!id) continue;
      const model = this.models.get(id);
      if (!model) continue;
      const x = records[at], y = records[at+1], z = records[at+2];
      const mesh = !fullDetail && x*x + y*y + z*z > MESH_LOD_SQUARED ? this.farOf(model) : model;
      groups.append(mesh, words, start + at);
    }
    if (!groups.active.length) return 0;
    const gl = this.gl;
    this.begin(u, prog, 0, 0, 0);
    for (const g of groups.active) {
      const slot = g.slots[g.next] ?? (g.slots[g.next] = this.batch(g.mesh));
      g.next = (g.next + 1) % 4;
      this.upload(slot, g.records, gl.STREAM_DRAW);
      gl.bindVertexArray(slot.vao);
      gl.drawElementsInstanced(gl.TRIANGLES, g.mesh.verts, gl.UNSIGNED_SHORT, 0, g.records.length / this.stride);
    }
    this.end(u);
    return groups.active.length;
  }
}
