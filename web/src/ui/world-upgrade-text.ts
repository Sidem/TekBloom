// Pure copy and one-time notice helpers for upgrading a world's deposits layer (ui/world-upgrade.ts).
// Kept free of DOM and CSS so `web/test/world-upgrade.test.mjs` runs it directly under Node.

export const UPGRADE_TITLE = 'Upgrade deposits';
/** What the upgrade brings, naming the ores this world lacks (`Game.new_deposits`). */
export function upgradeBody(ores: string): string {
  return `Adds ${ores || 'the newest ores'} to ground you have not touched; your base is unchanged.`;
}
export const UPGRADE_NEW_WORLD = 'A new world has more changes: terrain, rivers, trees.';
export const UPGRADE_DONE = 'Deposits upgraded. The new ores lie in ground you have not touched: a scanner finds them.';

/** Storage key for the one-time Home notice: scoped to this world and the latest deposits version. (`Ores`: the notice
 * dismissed under the older key did not say which ores it was about, so it shows once more.) */
export function upgradeNoticeKey(worldId: string, latestDeposits: number): string {
  return `opencraft.depositsOres.${worldId}.${latestDeposits}`;
}

/** Whether the one-time Home notice should show. */
export function shouldShowUpgradeNotice(canUpgrade: boolean, dismissed: boolean): boolean {
  return canUpgrade && !dismissed;
}
