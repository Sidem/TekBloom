// Which world opens at startup: the one with the latest `updated` time. Owns the time that makes a chosen world the
// latest: later than every other world's, even one saved in the same millisecond or before the clock was set back.

import type { WorldMeta } from './store';

/** An `updated` time (ms since 1970) after every one in `worlds`. */
export function latestStamp(worlds: Pick<WorldMeta, 'updated'>[], now = Date.now()): number {
  return worlds.reduce((stamp, w) => Math.max(stamp, w.updated + 1), now);
}
