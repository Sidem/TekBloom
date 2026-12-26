// The map pins as an exported world file carries them: JSON written by export.ts, read back here. A file may come from
// anyone, so only well-formed pins are taken. Free of the DOM and the engine, so `web/test/pin-notes.test.mjs` runs it.

import type { WorldMeta } from './store';

type Pin = NonNullable<WorldMeta['pins']>[number];
/** The longest note taken from a file; the map's own field allows fewer. */
const MAX_NOTE = 200;

/** The pins in `text`; none when it isn't a list of them (a file from before they were carried has an empty text). */
export function readPins(text: string): Pin[] {
  let list: unknown;
  try {
    list = JSON.parse(text);
  } catch {
    return [];
  }
  if (!Array.isArray(list)) return [];
  return list.flatMap((p: Partial<Pin> | null): Pin[] => {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.z) || typeof p.kind !== 'string') return [];
    const pin: Pin = { x: p.x!, z: p.z!, kind: p.kind, note: typeof p.note === 'string' ? p.note.slice(0, MAX_NOTE) : '' };
    return [Number.isFinite(p.y) ? { ...pin, y: p.y } : pin];
  });
}
