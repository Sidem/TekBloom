// GitHub Pages -> itch.io consolidation: decides whether a visit on the legacy GitHub Pages host redirects
// straight to itch.io (new visitors with no saved worlds) or stays with a save-migration banner (returning
// players who still have worlds in IndexedDB on `sidem.github.io`). Kept pure so node --test covers it.

export const ITCH_URL = 'https://hexlife.itch.io/tekbloom';
export const PAGES_HOST = 'sidem.github.io';

export type PagesAction = 'none' | 'redirect' | 'migrate';

export function isPagesHost(hostname: string): boolean {
  return hostname.toLowerCase() === PAGES_HOST;
}

/** True when the browser has at least one world with saved bytes to export. */
export function hasSavedWorlds(worlds: readonly { slot: number | null }[]): boolean {
  return worlds.some((w) => w.slot !== null);
}

/** What startup should do on this host:
 *  - `'none'`: itch.io, localhost, or any other host (or a co-op join link with no local saves).
 *  - `'redirect'`: legacy GitHub Pages visitor with no saved worlds -> send straight to itch.io.
 *  - `'migrate'`: legacy GitHub Pages visitor with saved worlds (or `?stay`) -> keep playing and offer export. */
export function pagesAction(hostname: string, params: URLSearchParams, hasSaves: boolean): PagesAction {
  if (!isPagesHost(hostname)) return 'none';
  if (params.has('join')) return hasSaves ? 'migrate' : 'none';
  if (hasSaves || params.has('stay')) return 'migrate';
  return 'redirect';
}

export function exportSummary(count: number): string {
  if (count <= 0) return 'No saved worlds to export.';
  return count === 1
    ? 'Exported 1 world. Open itch.io and import it under Worlds.'
    : `Exported ${count} worlds. Open itch.io and import them under Worlds.`;
}
