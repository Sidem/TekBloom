// Tests for the GitHub Pages -> itch.io redirect and migration rules (web/src/save/pages-redirect.ts).

import assert from 'node:assert/strict';
import test from 'node:test';
import { exportSummary, hasSavedWorlds, isPagesHost, pagesAction } from '../src/save/pages-redirect.ts';

test('only sidem.github.io is treated as the legacy Pages host', () => {
  assert.equal(isPagesHost('sidem.github.io'), true);
  assert.equal(isPagesHost('Sidem.GitHub.IO'), true);
  assert.equal(isPagesHost('html-classic.itch.zone'), false);
  assert.equal(isPagesHost('hexlife.itch.io'), false);
  assert.equal(isPagesHost('localhost'), false);
});

test('only worlds with a saved slot count as saved worlds', () => {
  assert.equal(hasSavedWorlds([]), false);
  assert.equal(hasSavedWorlds([{ slot: null }]), false);
  assert.equal(hasSavedWorlds([{ slot: null }, { slot: 0 }]), true);
  assert.equal(hasSavedWorlds([{ slot: 1 }]), true);
});

test('new visitors on GitHub Pages redirect; returning save-holders stay to migrate', () => {
  const empty = new URLSearchParams();
  assert.equal(pagesAction('sidem.github.io', empty, false), 'redirect');
  assert.equal(pagesAction('sidem.github.io', new URLSearchParams('play'), false), 'redirect');
  assert.equal(pagesAction('sidem.github.io', empty, true), 'migrate');
  assert.equal(pagesAction('sidem.github.io', new URLSearchParams('stay'), false), 'migrate');
});

test('co-op join links on GitHub Pages are never broken by the redirect', () => {
  const join = new URLSearchParams('join=ABCDEF');
  assert.equal(pagesAction('sidem.github.io', join, false), 'none');
  assert.equal(pagesAction('sidem.github.io', join, true), 'migrate');
});

test('itch.io and local hosts never redirect or show the migration banner', () => {
  const empty = new URLSearchParams();
  assert.equal(pagesAction('html-classic.itch.zone', empty, false), 'none');
  assert.equal(pagesAction('html-classic.itch.zone', empty, true), 'none');
  assert.equal(pagesAction('localhost', empty, false), 'none');
  assert.equal(pagesAction('127.0.0.1', empty, true), 'none');
});

test('exportSummary handles zero, singular, and plural world counts', () => {
  assert.equal(exportSummary(0), 'No saved worlds to export.');
  assert.match(exportSummary(1), /^Exported 1 world\./);
  assert.match(exportSummary(3), /^Exported 3 worlds\./);
});
