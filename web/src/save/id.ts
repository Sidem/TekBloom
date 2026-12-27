// Random ids for worlds and co-op tabs. `crypto.randomUUID` exists only on https and localhost, so a dev server opened from
// another computer (`npm run dev -- --host`) would have none; `getRandomValues` works everywhere.

/** 128 random bits as 32 hex digits. */
export function randomId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
}
