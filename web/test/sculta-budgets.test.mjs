import assert from 'node:assert/strict';
import { test } from 'node:test';
import { budgets, checkBudgets } from '../../tools/sculta/budgets.mjs';

test('Sculta tier budgets include all repeated parts, not just individual meshes', () => {
  const f = { name: 'test', tiers: 1, budgetClass: 'belt' };
  const asset = (triangles, copies = 1) => ({ family: 'test', tier: 0, indices: Array(triangles * 3), motion: { copies } });
  assert.doesNotThrow(() => checkBudgets([asset(36), asset(9, 4)], [f]));
  assert.throws(() => checkBudgets([asset(36), asset(10, 4)], [f]), /76 triangles > 72/);
  assert.ok(budgets.item < budgets.belt && budgets.belt < budgets.common && budgets.common < budgets.rare);
});

test('alternative static bodies use the largest budget, not the sum of mutually exclusive geometry', () => {
  const f = { name: 'belt', tiers: 1, budgetClass: 'belt' };
  const body = { family: f.name, part: 'body', tier: 0, indices: Array(48 * 3) };
  const corner = { ...body, part: 'corner', variant: true, indices: Array(28 * 3) };
  assert.doesNotThrow(() => checkBudgets([body, corner], [f]));
  assert.throws(() => checkBudgets([body, {...corner, indices: Array(73 * 3)}], [f]), /73 triangles > 72/);
});

test('item-driven attachments have their own per-instance budget', () => {
  const f = { name: 'lift', tiers: 1, budgetClass: 'belt' };
  const body = { family: f.name, part: 'body', tier: 0, indices: Array(72 * 3) };
  const tray = {...body, name:'tray',part:'carrier',variant:true,attachmentBudget:'item',indices:Array(32 * 3)};
  assert.doesNotThrow(()=>checkBudgets([body,tray],[f]));
  assert.throws(()=>checkBudgets([body,{...tray,indices:Array(49 * 3)}],[f]), /49 triangles > 48/);
});
