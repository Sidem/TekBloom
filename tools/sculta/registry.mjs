// Sculta asset registry. Every module in families/ is one family and needs no other registration:
//   export const block = 'SMELTER';        // the block's const name in crates/engine/src/block (checked by rustc)
//   export const label = 'Smelter';        // the block's display name, so the gallery can place it
//   export const tiers = 5;                // any count; the engine uses the last one for higher tiers
//   export const budgetClass = 'common';   // belt, item, common or rare (budgets.mjs)
//   export function body(tier) {...}       // DSL source of the static model for that zero-based tier
//   export const variants = {corner: bodyFn}; // optional alternative static bodies, mutually exclusive with body
//   export const attachments = {carrier: {mesh: bodyFn, budgetClass: 'item'}}; // separately instanced geometry posed by the engine; `tiers: 1` when every tier shares it
//   export const parts = {dial: {mesh(tier) {...}, motion(tier) {...}}};  // optional animated parts, see MOTION
//   export const clear = [lo, hi];         // optional box (two corners) no triangle of the body or parts may reach into
//   export function anchors(tier) {...}    // optional points the engine uses, see ANCHOR
// Things that are items and no blocks (goods, tools, vehicles) live in items/: every module there is a group,
//   export const items = {
//     IRON_INGOT: () => dsl,              // the item's const name in crates/engine/src/item, and its model
//     DRONE: {mesh: () => dsl, budgetClass: 'common', pieces: {   // or with pieces the engine poses itself
//       rotor: {mesh: () => dsl, seats: [[x, y, z], ...]}}},      // where they sit in the icon and loose model
//     GREEN_KIT: {tier: 1, mesh: () => dsl}, // its `tier` parts wear that tier's colour (Mk1's, white, unless it says so)
//   };
//   export const aliases = {PERSONAL_DRONE_MK2: ['PERSONAL_DRONE', 1]}; // the same model, its `tier` parts in that colour,
//   export const aliases = {PIGMENT_BLUE: ['PIGMENT_RED', 'blue']};           // or its `dye` parts in that dye (mesh-palette.json)
// An item's model is as big as you like: loose, on a belt and in its icon it is shrunk to fit a block, never grown,
// and stands on the item's floor. Its front faces -y, like a machine's.
// Coordinates are Sculta's (Z up, the machine's footprint centre at the origin); the build turns them into the
// game's Y-up frame. Mesh ids are stable: ids.json maps each mesh name to its id. `art:build` appends new names with
// the next free id; `art:check` fails when a name has none. Ids of removed meshes stay reserved, never reused.
import {join, dyes} from './components.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { budgets } from './budgets.mjs';

const dir = new URL('./families/', import.meta.url);
const itemDir = new URL('./items/', import.meta.url);
const idsFile = new URL('./ids.json', import.meta.url);

// MOTION: how an animated part moves, driven by the machine's clock while it works (factory/process/hybrid.rs).
//   kind     'spin' turns it about the vertical axis through its pivot, `rate` radians a second;
//            'slide' moves it along `axis` by `amp` * sin(phase); 'hinge' tilts it about the X axis through its pivot
//            to `base` + `amp` * sin(phase) radians. phase = clock * `rate` + copy * `stagger`.
//            'sway' turns it about the vertical to `base` + `amp` * sin(phase) radians, a vane or a sprinkler's arm;
//            'turn' turns it about `axis` (a unit vector) through its pivot, `rate` radians a second, and 'rock' to
//            `base` + `amp` * sin(phase) radians about it: a wheel on a level shaft, a beam, a crank;
//            'run' carries it `amp` along `axis` over and over, `rate` times a second: author it as pieces `amp` / n
//            apart and nothing jumps (a stream, a belt's cleats, bubbles);
//            'level' stands `amp` * how full the machine's output is along `axis`, working or not (a gauge).
//   pivot    where the part's own origin sits on the machine; author the part around its origin.
//   live     drawn only while the machine works (a flame, sparks, a pour).
//   rest     slide offset or hinge or sway or rock angle while the machine doesn't work (a spinning part stops at 0).
//   copies   1, 2 or 4: the part repeated by quarter turns about the machine's vertical centre axis.
const MOTION = {
  kind: ['spin', 'sway', 'slide', 'hinge', 'turn', 'rock', 'run', 'level'],
  defaults: { amp: 0, base: 0, rest: 0, axis: [1, 0, 0], copies: 1, stagger: 0, live: false },
};
// ANCHOR: a named point. kind 'smoke' is a chimney mouth that smokes while the machine works; `size` scales the puffs.
// 'display' is where the product display's plate rests (its floor); without one it floats just above the body's top.
const ANCHOR = ['smoke', 'display'];

const vec = (v) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
function motion(m, where) {
  const out = { ...MOTION.defaults, ...m };
  assert(MOTION.kind.includes(out.kind), where + ': motion kind ' + out.kind);
  assert(vec(out.pivot) && vec(out.axis), where + ': pivot and axis are [x, y, z]');
  assert(typeof out.live === 'boolean', where + ': live is true or false');
  assert(!['turn', 'rock'].includes(out.kind) || Math.abs(Math.hypot(...out.axis) - 1) < 1e-6, where + ': axis is a unit vector');
  for (const k of ['rate', 'amp', 'base', 'rest', 'stagger']) assert(Number.isFinite(out[k]), where + ': ' + k);
  assert([1, 2, 4].includes(out.copies), where + ': copies is 1, 2 or 4');
  const known = ['kind', 'pivot', 'rate', ...Object.keys(MOTION.defaults)];
  for (const k of Object.keys(m)) assert(known.includes(k), where + ': unknown motion field ' + k);
  return out;
}
function anchors(list, where) {
  assert(Array.isArray(list), where + ': anchors(tier) returns a list');
  for (const a of list) {
    assert(ANCHOR.includes(a.kind) && vec(a.at) && Number.isFinite(a.size) && a.size > 0, where + ': anchor ' + JSON.stringify(a));
  }
  return list;
}

const files = fs.readdirSync(dir).filter((f) => f.endsWith('.mjs')).sort();
export const families = [];
for (const f of files) {
  const m = await import(new URL(f, dir));
  const name = f.slice(0, -4);
  assert.match(name, /^[a-z][a-z0-9_]*$/, 'family file name: ' + f);
  assert.match(m.block ?? '', /^[A-Z][A-Z0-9_]*$/, f + ': export const block = the block const name');
  assert(Number.isInteger(m.tiers) && m.tiers >= 1, f + ': export const tiers >= 1');
  assert(Object.hasOwn(budgets, m.budgetClass), f + ': export const budgetClass = belt, item, common or rare');
  assert.equal(typeof m.body, 'function', f + ': export function body(tier)');
  assert.equal(typeof m.label, 'string', f + ': export const label, the block\'s display name');
  assert(m.label.length > 0, f + ': label is empty');
  for (const [variant, make] of Object.entries(m.variants ?? {})) {
    assert.match(variant, /^[a-z][a-z0-9_]*$/, f + ': variant ' + variant);
    assert(variant !== 'body' && !m.parts?.[variant] && typeof make === 'function', f + ': invalid variant ' + variant);
  }
  for (const [name, attachment] of Object.entries(m.attachments ?? {})) {
    assert.match(name, /^[a-z][a-z0-9_]*$/, f + ': attachment ' + name);
    assert(name !== 'body' && !m.parts?.[name] && !m.variants?.[name], f + ': duplicate attachment ' + name);
    assert(typeof attachment.mesh === 'function' && Object.hasOwn(budgets,attachment.budgetClass), f + ': invalid attachment ' + name);
  }
  for (const [part, p] of Object.entries(m.parts ?? {})) {
    assert.match(part, /^[a-z][a-z0-9_]*$/, f + ': part ' + part);
    assert(typeof p.mesh === 'function' && typeof p.motion === 'function', f + ': part ' + part + ' needs mesh(tier) and motion(tier)');
  }
  assert(!m.parts?.body, f + ': "body" is not a part name');
  assert(!families.some((o) => o.block === m.block), f + ': another family already targets ' + m.block);
  const tiers = Array.from({ length: m.tiers }, (_, t) => t);
  families.push({
    name, clear: m.clear, block: m.block, label: m.label, tiers: m.tiers, budgetClass: m.budgetClass,
    makers: [['body', m.body, null, false], ...Object.entries(m.variants ?? {}).map(([name, make]) => [name, make, null, true]),
      ...Object.entries(m.parts ?? {}).map(([part, p]) => [part, p.mesh, p.motion, false]),
      ...Object.entries(m.attachments ?? {}).map(([name, a])=>[name,a.mesh,null,true,a.budgetClass,a.tiers])],
    anchors: tiers.map((t) => anchors(m.anchors?.(t) ?? [], f + ' tier ' + t)),
  });
}

/** The items' models, shaped like families of one tier (`item` in place of `block`). */
export const goods = [];
/** Items that share another's model: [item, the item it is modelled as, the tier colour it wears]. */
export const aliases = [];
for (const f of fs.readdirSync(itemDir).filter((n) => n.endsWith('.mjs')).sort()) {
  const m = await import(new URL(f, itemDir));
  assert(m.items && Object.keys(m.items).length, f + ': export const items = {ITEM_CONST: mesh}');
  for (const [item, [of, tint]] of Object.entries(m.aliases ?? {})) aliases.push([item, of, tintOf(tint, item)]);
  for (const [item, entry] of Object.entries(m.items)) {
    const { mesh, budgetClass = 'goods', pieces = {}, dye, tier = 0 } = typeof entry === 'function' ? { mesh: entry } : entry;
    assert.match(item, /^[A-Z][A-Z0-9_]*$/, f + ': item ' + item);
    assert(typeof mesh === 'function' && Object.hasOwn(budgets, budgetClass), f + ': ' + item + ' needs mesh() and a budgetClass');
    assert(!goods.some((o) => o.item === item), f + ': another group already models ' + item);
    for (const [name, p] of Object.entries(pieces)) {
      assert.match(name, /^[a-z][a-z0-9_]*$/, f + ': piece ' + name);
      assert(name !== 'body' && typeof p.mesh === 'function' && (p.seats ?? []).every(vec), f + ': ' + item + ' piece ' + name);
    }
    goods.push({
      name: 'item_' + item.toLowerCase(), tint: dye ? tintOf(dye, item) : tier, group: f.slice(0, -4), item, tiers: 1, budgetClass, anchors: [[]],
      seats: Object.fromEntries(Object.entries(pieces).map(([name, p]) => [name, p.seats ?? []])),
      makers: [['body', mesh, null, false], ...Object.entries(pieces).map(([name, p]) => [name, p.mesh, null, true, p.budgetClass ?? budgetClass, 1])],
    });
  }
}
for (const [item, of] of aliases) assert(goods.some((g) => g.item === of) && !goods.some((g) => g.item === item), 'alias ' + item + ' of ' + of);

/** The tint a model is drawn with (factory/render.rs): a tier's colour, or a dye's by its name. */
function tintOf(tint, where) {
  if (typeof tint === 'number') return tint;
  assert(dyes.indexOf(tint) >= 0 && dyes.length <= 32, where + ': dye ' + tint);
  return dyes.indexOf(tint) << 5;
}

const ids = JSON.parse(fs.readFileSync(idsFile, 'utf8'));
export const recipes = [...families, ...goods].flatMap((f) =>
  f.makers.flatMap(([part, make, move, variant, attachmentBudget, count]) =>
    Array.from({ length: count ?? f.tiers }, (_, tier) => {
      const name = f.name + (part === 'body' ? '' : '-' + part) + '-mk' + (tier + 1);
      const motion_ = move && motion(move(tier), name);
      return { name, family: f.name, block: f.block, item: f.item, part, tier, id: ids[name], source: join(make(tier)), motion: motion_, variant, attachmentBudget };
    }),
  ),
);

/** Give new meshes the next free id (`write`), or fail listing them (check mode). */
export function assignIds(write) {
  const missing = recipes.filter((r) => r.id === undefined);
  if (!missing.length) return;
  assert(write, 'No mesh id for ' + missing.map((r) => r.name).join(', ') + ': run npm run art:build');
  let next = Math.max(0, ...Object.values(ids)) + 1;
  for (const r of missing) ids[r.name] = r.id = next++;
  fs.writeFileSync(idsFile, JSON.stringify(ids, null, 2) + '\n');
}
