// Which world is the latest: the one with the newest `updated` time. Owns the time that makes a chosen world the latest (later
// than every other world's, even one saved in the same millisecond or before the clock was set back) and the world the title
// screen's Continue opens.

import type { WorldMeta } from './store';

/** An `updated` time (ms since 1970) after every one in `worlds`. */
export function latestStamp(worlds: Pick<WorldMeta, 'updated'>[], now = Date.now()): number {
  return worlds.reduce((stamp, w) => Math.max(stamp, w.updated + 1), now);
}

/** The world to continue: the latest one that was ever played, so undefined for a new player. A world that was made but never
 * saved doesn't count (the game used to make one on every first visit). */
export function continueWorld<W extends Pick<WorldMeta, 'updated' | 'slot'>>(worlds: W[]): W | undefined {
  return worlds.filter((w) => w.slot !== null).sort((a, b) => b.updated - a.updated)[0];
}
