// What the page's address asks for when it opens. Nothing: the title screen, where no world is loaded. Otherwise a world
// opens straight away: `?play` (the latest), `?play=<world id>` (how a running game switches worlds: it reloads the page into
// that one), `?seed=<n>` (a new world), `?host` and `?join` (net/session.ts), `?preview` (development, never saved).
// `?play=<id>` and `?seed=` count once: `spent` names what to drop from the address, so a reload shows the title screen.

export interface Launch {
  /** False: show the title screen. */
  direct: boolean;
  /** The world to open, or null for the latest one. */
  world: string | null;
  /** The seed of a new world to make. */
  seed: number | null;
  /** Parameters to drop from the address now. */
  spent: string[];
}

export function readLaunch(params: URLSearchParams): Launch {
  const world = params.get('play') || null;
  const typed = Number.parseInt(params.get('seed') ?? '', 10);
  const seed = Number.isFinite(typed) ? Math.min(0xffffffff, Math.max(0, typed)) : null;
  const direct = seed !== null || ['play', 'host', 'join', 'preview'].some((name) => params.has(name));
  return { direct, world, seed, spent: [...(world ? ['play'] : []), ...(params.has('seed') ? ['seed'] : [])] };
}
