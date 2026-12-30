// Tests for the player's map pins (web/src/ui/pins.ts): six colour pins that move, stamps without end, old saves.

import assert from 'node:assert/strict';
import test from 'node:test';
import { SYMBOLS } from '../src/ui/pin-symbols.ts';
import { pinGroup, Pins } from '../src/ui/pins.ts';

function setUp(saved) {
  const game = { pinned: 0, ore_guide: () => '8\t13660218\tIron Ore\n7\t2763310\tCoal\n', map_pinned: () => game.pinned++ };
  return { game, pins: new Pins(game, saved) };
}
const pin = (kind, x = 0, note = '') => ({ x, z: 0, kind, note });

test('there are six colour pins, a stamp for each ore and one for each symbol', () => {
  const { pins } = setUp();
  const count = (group) => pins.kinds.filter((k) => k.group === group).length;
  assert.deepEqual([count('colour'), count('ore'), count('symbol')], [6, 2, SYMBOLS.length]);
  assert.equal(new Set(pins.kinds.map((k) => k.id)).size, pins.kinds.length, 'no id twice');
  for (const k of pins.kinds) assert.equal(pinGroup(k.id), k.group, k.id);
});

test('a colour is out once: placing it again moves it and keeps its name', () => {
  const { game, pins } = setUp();
  pins.add(pin('pin-red', 1, 'Base'));
  pins.add(pin('pin-red', 9));
  assert.deepEqual(pins.list.map((p) => [p.x, p.note]), [[9, 'Base']]);
  assert.equal(game.pinned, 2, 'the tutorial hears of both');
});

test('the next colour is the first free one, then the one placed longest ago', () => {
  const { pins } = setUp();
  const order = [];
  for (let i = 0; i < 6; i++) {
    order.push(pins.nextColour());
    pins.add(pin(pins.nextColour(), i));
  }
  assert.equal(new Set(order).size, 6);
  assert.equal(pins.nextColour(), order[0]);
  pins.add(pin(order[0], 50));
  assert.equal(pins.nextColour(), order[1]);
  pins.remove(pins.list.find((p) => p.kind === order[3]));
  assert.equal(pins.nextColour(), order[3], 'a removed one is free again');
});

test('stamps pile up, and the oldest makes room at the limit without costing a colour pin', () => {
  const { pins } = setUp();
  pins.add(pin('pin-blue'));
  for (let i = 0; i < 1005; i++) pins.add(pin('ore-8', i));
  assert.equal(pins.list.length, 1001);
  assert.equal(pins.coloured.length, 1);
  assert.equal(pins.list[1].x, 5);
});

test('pins of older versions are still what they were, and unknown ones become flags', () => {
  const { pins } = setUp([pin('home'), pin('note'), pin('ore-7'), pin('gone'), { x: null, z: 1, kind: 'home', note: '' }]);
  assert.deepEqual(pins.list.map((p) => pins.kind(p.kind).label), ['Home', 'Flag', 'Coal', 'Flag']);
});
