// The world a player picks must be the one that opens after the reload (web/src/save/latest.ts).
import assert from 'node:assert/strict';
import test from 'node:test';
import { latestStamp } from '../src/save/latest.ts';

test('a picked world is newer than every other one', () => {
  assert.equal(latestStamp([{ updated: 10 }, { updated: 20 }], 50), 50);
  assert.equal(latestStamp([], 50), 50);
});

test('the old world saved in the same millisecond, or under a clock that was ahead, does not win', () => {
  assert.equal(latestStamp([{ updated: 50 }], 50), 51);
  assert.equal(latestStamp([{ updated: 900 }, { updated: 3 }], 50), 901);
});
