// Provisional full-detail triangle ceilings per placed asset/tier (all moving part copies included).
// Derived from the 4,600-belt factory's existing box workload, not a GPU timing guarantee. Tighten/validate with
// frame-bench.mjs once the first Sculta belt and belt-item families exist. The 3,000 individual mesh cap also applies.
import assert from 'node:assert/strict';

/** The most triangles one mesh may have, whatever its class. */
const MESH_CAP = 3000;

/** `goods` is one item's model: belts carry many, but near the eye only; the box models it replaces cost more.
 * `product` is a finished machine (a satellite, a rocket's engine): one at a time, never a full belt.
 * `tool` is what one player holds or wears: a few on screen, one of them close to the eye. */
export const budgets = Object.freeze({ belt: 72, item: 48, goods: 480, product: 1000, tool: 1400, common: 2400, rare: 6000 });

export function checkBudgets(assets, families) {
  // Every asset over its limit is listed at once.
  const over = assets.filter((a) => a.indices.length / 3 > MESH_CAP).map((a) => `${a.name}: ${a.indices.length / 3} triangles in one mesh > ${MESH_CAP}`);
  for (const f of families) for (let tier = 0; tier < f.tiers; tier++) {
    const mine = assets.filter(a => a.family === f.name && a.tier === tier);
    const triangles = a => a.indices.length / 3 * (a.motion?.copies ?? 1);
    // Alternative bodies never draw together; moving parts may draw on any variant.
    const total = Math.max(0, ...mine.filter(a => !a.attachmentBudget && (a.variant || a.part === 'body')).map(triangles))
      + mine.filter(a => !a.variant && a.part !== 'body').reduce((n, a) => n + triangles(a), 0);
    if (total > budgets[f.budgetClass]) over.push(`${f.name} Mk${tier + 1}: ${total} triangles > ${budgets[f.budgetClass]} (${f.budgetClass})`);
    console.log(`${f.name} Mk${tier + 1}: ${total}/${budgets[f.budgetClass]} ${f.budgetClass} triangles`);
    for (const a of mine.filter(a=>a.attachmentBudget)) {
      const count=triangles(a), limit=budgets[a.attachmentBudget];
      if (count > limit) over.push(`${a.name}: ${count} triangles > ${limit} (${a.attachmentBudget})`);
      console.log(`${a.name}: ${count}/${limit} ${a.attachmentBudget} attachment triangles`);
    }
  }
  assert(!over.length, 'over budget:\n' + over.join('\n'));
}
