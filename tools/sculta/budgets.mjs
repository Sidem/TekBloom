// Provisional full-detail triangle ceilings per placed asset/tier (all moving part copies included).
// Derived from the 4,600-belt factory's existing box workload, not a GPU timing guarantee. Tighten/validate with
// frame-bench.mjs once the first Sculta belt and belt-item families exist. The 3,000 individual mesh cap also applies.
import assert from 'node:assert/strict';

export const budgets = Object.freeze({ belt: 72, item: 48, common: 2400, rare: 6000 });

export function checkBudgets(assets, families) {
  for (const f of families) for (let tier = 0; tier < f.tiers; tier++) {
    const mine = assets.filter(a => a.family === f.name && a.tier === tier);
    const triangles = a => a.indices.length / 3 * (a.motion?.copies ?? 1);
    // Alternative bodies never draw together; moving parts may draw on any variant.
    const total = Math.max(0, ...mine.filter(a => !a.attachmentBudget && (a.variant || a.part === 'body')).map(triangles))
      + mine.filter(a => !a.variant && a.part !== 'body').reduce((n, a) => n + triangles(a), 0);
    assert(total <= budgets[f.budgetClass], `${f.name} Mk${tier + 1}: ${total} triangles > ${budgets[f.budgetClass]} (${f.budgetClass})`);
    console.log(`${f.name} Mk${tier + 1}: ${total}/${budgets[f.budgetClass]} ${f.budgetClass} triangles`);
    for (const a of mine.filter(a=>a.attachmentBudget)) {
      const count=triangles(a), limit=budgets[a.attachmentBudget];
      assert(count<=limit, `${a.name}: ${count} triangles > ${limit} (${a.attachmentBudget})`);
      console.log(`${a.name}: ${count}/${limit} ${a.attachmentBudget} attachment triangles`);
    }
  }
}
