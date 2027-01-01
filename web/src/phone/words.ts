// What a phone calls the controls that the game's texts name by key or mouse button: the word on the button that does the same.
// `WORDS` is for key caps (`[E]`, `[Right-click]`; keyLabels.words in ui/keyboard-layout.ts), `touchText` for sentences: clicks,
// and the `PHRASES` that a phone does in another way. `speakTouch` puts the engine's texts through it, so no panel has to.
// web/test/phone.test.mjs reads the engine's texts: a key named there without a word or phrase here fails.

import { TILES } from './tiles.ts';

const USE = 'Use', MINE = 'Mine';

export const WORDS: Readonly<Record<string, string>> = {
  ...Object.fromEntries(TILES.flatMap((g) => g.tiles.map((t) => [t.spec, t.word]))),
  C: 'Down',
  Enter: 'Copy', // in tips only the ghost mode's
  Esc: 'Menu',
  G: 'Left hand',
  J: 'Dashed slot',
  Z: 'Copy',
  Space: 'Jump',
  'Right-click': USE,
  'right-click': USE,
  'Right mouse': USE,
  'Left mouse': MINE,
};

const PHRASES: readonly [RegExp, string][] = [
  [/hold \[Shift\] while you walk with \[W\] \[A\] \[S\] \[D\]/g, 'push your left thumb all the way'],
  [/Hold \[Shift\] to run/g, 'Push your left thumb all the way to run'],
  [/hold \[Shift\] and click it/g, 'hold your finger on it, then tap the button that moves it'],
  [/\[Shift\]-click it in the inventory/g, 'hold your finger on it in the bag, then tap the button that moves it'],
  [/\[Shift\]-click a belt for its whole line/g, 'hold [Whole line] and press [Use] for all of it'],
  [/\[Shift\]\+\[R\]/g, '[Shift+R]'],
  [/(close [\w ]+) with \[E\]/gi, '$1 with [✕]'],
  [/press (\[\d\])( or \[scroll\])? to select/g, 'tap slot $1 to select'],
  [/press \[Z\] to put it away/g, 'press [Put away]'],
  [/\[Z\] marks/g, '[Other corner] marks'],
  [/Press Esc or Resume/g, 'Press Resume'],
  [/Press Esc for a suggestion/g, 'The menu has a suggestion'],
  [/the wheel zooms/g, 'the + and − buttons zoom'],
];

/** A click named in a sentence, with what stands right before it: a cap's bracket (`WORDS` has those) or "hold". */
const CLICK = /(\[|hold )?\b(right|left)-click\b/gi;
/** After these the click has no object, so "press Use" needs no "on". */
const NO_OBJECT = /^(\s+(to|with|again|for|and|or)\b|[^\s]|\s*$)/;

export function touchText(text: string): string {
  const said = PHRASES.reduce((t, [keys, touch]) => t.replace(keys, touch), text);
  return said.replace(CLICK, (all: string, before: string | undefined, side: string, at: number) => {
    if (before === '[') return all;
    const word = side.toLowerCase() === 'right' ? USE : MINE;
    if (before) return before + word;
    const press = side[0] === side[0].toUpperCase() ? 'Press' : 'press';
    return `${press} ${word}${NO_OBJECT.test(said.slice(at + all.length)) ? '' : ' on'}`;
  });
}

/** From now on every text that a method of `proto` (the engine's `Game`) returns is a phone's. */
export function speakTouch(proto: object): void {
  const methods = proto as Record<string, unknown>;
  for (const name of Object.getOwnPropertyNames(proto)) {
    const method = Object.getOwnPropertyDescriptor(proto, name)!.value as unknown;
    if (typeof method !== 'function' || name === 'constructor') continue;
    methods[name] = function (this: unknown, ...args: unknown[]): unknown {
      const out: unknown = method.apply(this, args);
      return typeof out === 'string' && /-click|\[|wheel/.test(out) ? touchText(out) : out;
    };
  }
}
