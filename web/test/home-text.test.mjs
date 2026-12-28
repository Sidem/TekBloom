// Tests for the words on the Home page (web/src/ui/home-text.ts, greetings.ts) and the tip split (tip-text.ts), run with
// `node --test`: time played, research progress, the greeting lines, and which part of a tip is its title.

import assert from 'node:assert/strict';
import test from 'node:test';
import { greeting, PAUSED } from '../src/ui/greetings.ts';
import { lastPlayedText, playTimeText, researchProgress, waitingText } from '../src/ui/home-text.ts';
import { presetLabel } from '../src/ui/keyboard-layout.ts';
import { capText, tipParts } from '../src/ui/tip-text.ts';

test('time played reads in the two units that matter', () => {
  assert.equal(playTimeText(0), 'Under a minute');
  assert.equal(playTimeText(59), 'Under a minute');
  assert.equal(playTimeText(60), '1 min');
  assert.equal(playTimeText(42 * 60 + 30), '42 min');
  assert.equal(playTimeText(3600), '1 h');
  assert.equal(playTimeText(5 * 3600 + 12 * 60), '5 h 12 min');
  assert.equal(playTimeText(31 * 3600 + 20 * 60), '31 h', 'ten hours or more drop the minutes');
  assert.equal(playTimeText(-5), 'Under a minute');
});

test('research progress counts units, or says the level of an endless tech', () => {
  assert.equal(researchProgress(3, 5, false), '3 of 5');
  assert.equal(researchProgress(9, 5, false), '5 of 5', 'never past the total');
  assert.equal(researchProgress(3, 0, true), 'level 4');
  assert.equal(waitingText(0), '');
  assert.equal(waitingText(4), '4 more waiting');
});

test('last played counts calendar days, then gives the date', () => {
  const now = new Date(2026, 11, 28, 0, 30).getTime(), hour = 3_600_000;
  assert.equal(lastPlayedText(now, now), 'today');
  assert.equal(lastPlayedText(now - hour, now), 'yesterday', 'an hour ago, but before midnight');
  assert.equal(lastPlayedText(now - 5 * 24 * hour, now), '5 days ago');
  assert.match(lastPlayedText(new Date(2026, 2, 3).getTime(), now), /2026/);
  assert.equal(lastPlayedText(now + 48 * hour, now), 'today', 'a clock set back');
});

test('the pause greeting: the plain line comes first and a random number picks one', () => {
  assert.equal(new Set(PAUSED).size, PAUSED.length, 'no repeated line');
  assert.equal(greeting(0), 'Take your time. Press Esc or Resume when you are ready.');
  assert.equal(greeting(0.999999), PAUSED.at(-1));
  assert.equal(greeting(1), PAUSED.at(-1), 'never past the end');
  const seen = new Set(Array.from({ length: 40 }, (_, i) => greeting(i / 40)));
  assert.equal(seen.size, PAUSED.length, 'every line can come up');
});

test('a short lead-in before a colon is the title; anything else is all body', () => {
  assert.deepEqual(tipParts('Mine: break a block'), { title: 'Mine', body: 'Break a block' });
  assert.deepEqual(tipParts('Just a sentence with no lead-in'), { title: '', body: 'Just a sentence with no lead-in' });
  assert.equal(tipParts('Press *E*: opens things').title, '', 'a lead-in with markup is not a title');
  assert.equal(tipParts(`${'x'.repeat(41)}: too long to be a title`).title, '');
});

test('a tip prints the cap the player\'s keyboard has at that place', () => {
  const on = (id) => (code) => presetLabel(id, code) ?? '';
  assert.equal(capText('Z', on('qwertz')), 'Y', 'hold to copy a line, on a German keyboard');
  assert.equal(capText('Z', on('qwerty')), 'Z');
  assert.equal(capText('W', on('azerty')), 'Z');
  assert.equal(capText('Shift+Z', on('qwertz')), 'Shift+Y');
  for (const word of ['Right-click', 'Shift', 'Space', '1', 'Left mouse']) assert.equal(capText(word, on('azerty')), word);
});
