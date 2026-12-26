import assert from 'node:assert/strict';
import test from 'node:test';
import {
  shouldShowUpgradeNotice,
  UPGRADE_NEW_WORLD,
  upgradeBody,
  upgradeNoticeKey,
} from '../src/ui/world-upgrade-text.ts';

test('upgrade notice key scopes to world id and latest deposits version', () => {
  assert.notEqual(upgradeNoticeKey('w1', 8), upgradeNoticeKey('w2', 8));
  assert.notEqual(upgradeNoticeKey('w1', 8), upgradeNoticeKey('w1', 13));
});

test('one-time notice shows only when upgradeable and not dismissed', () => {
  assert.equal(shouldShowUpgradeNotice(true, false), true);
  assert.equal(shouldShowUpgradeNotice(true, true), false);
  assert.equal(shouldShowUpgradeNotice(false, false), false);
  assert.equal(shouldShowUpgradeNotice(false, true), false);
});

test('upgrade copy names the ores, untouched ground and a new world', () => {
  const body = upgradeBody('Clay and Kaolin');
  assert.match(body, /Clay and Kaolin/);
  assert.match(body, /not touched/i);
  assert.match(body, /base is unchanged/i);
  assert.match(UPGRADE_NEW_WORLD, /new world/i);
});
