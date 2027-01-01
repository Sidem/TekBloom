// Every screen and tool a phone player can reach from the quick menu (quick-menu.ts), as data: what it presses, written like
// the HUD's control chips (press.ts reads them), its word and its picture. What the thumbs do themselves (walk, look, use,
// mine, jump, crouch, the hotbar) is in touch.ts. `web/test/phone.test.mjs` fails when a control of the game
// (ui/control-bindings.ts) can't be reached by touch. To add one: a row.

import type { IconName } from './icons.ts';

export interface Tile {
  spec: string;
  word: string;
  icon: IconName;
  /** Stays on until tapped again, for a key that is held on a keyboard. */
  stays?: boolean;
  /** Only in creative worlds. */
  creative?: boolean;
}

const tile = (spec: string, word: string, icon: IconName, more: Partial<Tile> = {}): Tile => ({ spec, word, icon, ...more });

/** One group per row of the menu. */
export const TILES: readonly { title: string; tiles: readonly Tile[] }[] = [
  {
    title: 'Screens',
    tiles: [
      tile('E', 'Bag', 'bag'),
      tile('M', 'Map', 'map'),
      tile('T', 'Research', 'research'),
      tile('P', 'Power', 'power'),
      tile('Shift+H', 'Goals', 'goals'),
      tile('L', 'Blueprints', 'blueprints'),
      tile('Shift+T', 'Codex', 'codex'),
      tile('Shift+N', 'Calendar', 'calendar'),
      tile('Y', 'Drone', 'drone'),
      tile('Enter', 'Chat', 'chat'),
      tile('Escape', 'Menu', 'settings'),
    ],
  },
  {
    title: 'Tools',
    tiles: [
      tile('B', 'Ghost mode', 'ghost'),
      tile('X', 'Build ghost', 'build'),
      tile('V', 'Pick block', 'copy'),
      tile('R', 'Turn', 'turn'),
      tile('Shift+R', 'Bend', 'bend'),
      tile('I', 'Take item', 'take'),
      tile('Q', 'Drop one', 'drop'),
      tile('Shift+Y', 'Fetch more', 'fetch'),
      tile('U', 'Mark ore', 'mark'),
      tile('Shift+U', 'Next ore', 'next'),
      tile('Shift+X', 'X-ray', 'eye'),
      tile('Shift+F', 'Flare', 'flare'),
      tile('F', 'Fly', 'fly', { creative: true }),
    ],
  },
  {
    title: 'More',
    tiles: [
      tile('F2', 'See yourself', 'self', { stays: true }),
      tile('Tab', 'Players', 'players', { stays: true }),
      tile('N', 'Small map', 'compass'),
      tile('H', 'Skip tip', 'skip'),
      tile('K', 'Sound', 'sound'),
      tile('Slash', 'Commands', 'commands'),
      tile('F3', 'Stats', 'stats'),
      tile('F8', 'Feedback', 'chat'),
      tile('F9', 'Record', 'record'),
    ],
  },
];
