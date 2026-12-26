// Tests for the pins an exported world file carries (web/src/save/pin-notes.ts), run with `node --test web/test`.

import assert from 'node:assert/strict';
import test from 'node:test';
import { readPins } from '../src/save/pin-notes.ts';

test('pins come back as they were written', () => {
  const pins = [{ x: 1, z: -2, kind: 'home', note: 'Base' }, { x: 3, z: 4, kind: 'ore-7', note: '', y: 70 }];
  assert.deepEqual(readPins(JSON.stringify(pins)), pins);
});

test('a file without pins, or with something else there, gives none', () => {
  for (const text of ['', 'nonsense', '{}', 'null', '[null, 3, {"x": 1}, {"x": "1", "z": 2, "kind": "note"}]']) assert.deepEqual(readPins(text), []);
});
