// What opens with the page (web/src/save/launch.ts): the title screen unless the address asks for a world, and what asked
// once is dropped, so a reload shows the title screen.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readLaunch } from '../src/save/launch.ts';

const read = (query) => readLaunch(new URLSearchParams(query));

test('a plain address, or one with only settings, shows the title screen', () => {
  assert.deepEqual(read(''), { direct: false, world: null, seed: null, spent: [] });
  assert.equal(read('rd=12&art=off').direct, false);
});

test('switching worlds names the next one, once', () => {
  assert.deepEqual(read('play=abc'), { direct: true, world: 'abc', seed: null, spent: ['play'] });
});

test('?play alone keeps opening the latest world', () => {
  assert.deepEqual(read('play'), { direct: true, world: null, seed: null, spent: [] });
});

test('a seed makes one world; seed 0 counts, nonsense does not', () => {
  assert.deepEqual(read('seed=0'), { direct: true, world: null, seed: 0, spent: ['seed'] });
  assert.equal(read('seed=99999999999').seed, 0xffffffff);
  assert.deepEqual(read('seed=x'), { direct: false, world: null, seed: null, spent: ['seed'] });
});

test('co-op links go straight in', () => {
  for (const query of ['host', 'host=t1', 'join=ABC234', 'preview']) assert.equal(read(query).direct, true, query);
});
