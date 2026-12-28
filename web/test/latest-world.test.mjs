// The world a player picks must be the one that opens after the reload (web/src/save/latest.ts).
import assert from 'node:assert/strict';
import test from 'node:test';
import { continueWorld, latestStamp } from '../src/save/latest.ts';

test('a picked world is newer than every other one', () => {
  assert.equal(latestStamp([{ updated: 10 }, { updated: 20 }], 50), 50);
  assert.equal(latestStamp([], 50), 50);
});

test('Continue opens the latest world that was ever played; a newcomer has none', () => {
  assert.equal(continueWorld([]), undefined);
  assert.equal(continueWorld([{ updated: 9, slot: null }]), undefined, 'made on a first visit, never played');
  assert.deepEqual(continueWorld([{ updated: 5, slot: 1 }, { updated: 7, slot: 0 }, { updated: 9, slot: null }]), { updated: 7, slot: 0 });
});

test('the old world saved in the same millisecond, or under a clock that was ahead, does not win', () => {
  assert.equal(latestStamp([{ updated: 50 }], 50), 51);
  assert.equal(latestStamp([{ updated: 900 }, { updated: 3 }], 50), 901);
});
