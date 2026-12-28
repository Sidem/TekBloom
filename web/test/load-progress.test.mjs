// The loading bar (web/src/ui/load-progress.ts): full only when everything is done, never backwards, and empty again for a
// world picked after the downloads came in behind the title screen.
import assert from 'node:assert/strict';
import test from 'node:test';
import { LoadProgress } from '../src/ui/load-progress.ts';

const finish = (p) => ['download', 'open', 'land'].forEach((part) => p.set(part, 1));

test('goes from empty to full and never back', () => {
  const p = new LoadProgress();
  assert.equal(p.share, 0);
  p.set('download', 0.5);
  const half = p.share;
  assert.ok(half > 0 && half < 1);
  p.set('download', 0.2);
  assert.equal(p.share, half);
  finish(p);
  assert.equal(p.share, 1);
});

test('starts at nothing for a world picked once the downloads are in', () => {
  const p = new LoadProgress();
  p.set('download', 1);
  p.restart();
  assert.equal(p.share, 0);
  p.set('open', 0.5);
  assert.ok(p.share > 0 && p.share < 1);
  finish(p);
  assert.ok(Math.abs(p.share - 1) < 1e-9);
});

test('odd numbers stay on the bar', () => {
  const p = new LoadProgress();
  p.set('land', Number.NaN);
  assert.equal(p.share, 0);
  p.set('download', 7);
  assert.ok(p.share <= 1);
});
