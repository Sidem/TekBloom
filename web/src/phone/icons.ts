// The touch buttons' pictures: outlines on a 24 by 24 grid, drawn in the button's text colour. To add one: a path below.

import { h } from '../ui/dom';

const PATHS = {
  use: 'M9 15V4.5a1.5 1.5 0 0 1 3 0V10l5.5 1.2a2 2 0 0 1 1.6 2.3L18 19a3 3 0 0 1-3 2.5h-3.5a3 3 0 0 1-2.3-1L5 15.6a1.6 1.6 0 0 1 2.4-2.2z',
  mine: 'M4 21L15 9M7 4c7-1.5 13.5 5 12.5 12.5-1.2-4-2.6-6.3-4.5-8S10.8 5 7 4z',
  up: 'M5 15l7-7 7 7',
  down: 'M5 9l7 7 7-7',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  all: 'M4 6h16M4 12h16M4 18h16',
  bag: 'M8 8V6a4 4 0 0 1 8 0v2M4.5 8h15L21 21H3zM9 13h6',
  map: 'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15',
  research: 'M9 3h6M10 3v6L4.5 19a1.5 1.5 0 0 0 1.3 2h12.4a1.5 1.5 0 0 0 1.3-2L14 9V3M7.5 15h9',
  power: 'M13 2L5 14h6l-1 8 9-13h-6z',
  blueprints: 'M4 4h16v16H4zM4 10h16M10 10v10',
  goals: 'M5 22V3M5 4h14l-4 4 4 4H5',
  codex: 'M4 5a2 2 0 0 1 2-2h14v18H6a2 2 0 0 1-2-2zM4 17h16M9 7h7',
  calendar: 'M4 6h16v15H4zM4 11h16M8 3v5M16 3v5',
  drone: 'M9 10h6v5H9zM9 11L5 7M15 11l4-4M9 14l-4 4M15 14l4 4M2 7h6M16 7h6M2 18h6M16 18h6',
  chat: 'M4 4h16v12H10l-5 5v-5H4z',
  settings: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2',
  ghost: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  turn: 'M20 12a8 8 0 1 1-2.5-5.8M20 3v5h-5',
  bend: 'M5 21V11a5 5 0 0 1 5-5h9M15 2l4 4-4 4',
  drop: 'M12 3v12M7 10l5 5 5-5M4 20h16',
  take: 'M12 15V3M7 8l5-5 5 5M4 20h16',
  build: 'M13 4l7 7-3 3-7-7zM12 9l-9 9 3 3 9-9',
  fetch: 'M4 8h16v12H4zM4 8l3-5h10l3 5M12 11v6M9 14h6',
  mark: 'M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM12 2v6M12 16v6M2 12h6M16 12h6',
  next: 'M5 5l9 7-9 7zM19 5v14',
  flare: 'M12 22V8M8 6l4-4 4 4M7 11l-4 2M17 11l4 2',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  fly: 'M6 12l6-6 6 6M6 19l6-6 6 6',
  self: 'M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21a8 8 0 0 1 16 0',
  players: 'M9 4a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM2 20a7 7 0 0 1 14 0M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14a7 7 0 0 1 4 6',
  compass: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM15.5 8.5l-2 5-5 2 2-5z',
  sound: 'M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6M18.5 6a8 8 0 0 1 0 12',
  skip: 'M5 5l7 7-7 7M12 5l7 7-7 7',
  commands: 'M4 5l6 7-6 7M12 19h8',
  stats: 'M5 20V10M11 20V4M17 20v-7M2 20h20',
  record: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
} as const;

export type IconName = keyof typeof PATHS;

export function icon(name: IconName): HTMLElement {
  const el = h('span', 'phone-icon');
  el.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${PATHS[name]}"/></svg>`;
  return el;
}
