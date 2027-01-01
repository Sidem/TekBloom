// Playing on a phone or tablet: touch controls (touch.ts while playing, panels.ts in the panels), a landscape screen the panels
// fit on (frame.ts), and texts that name its buttons instead of keys (words.ts). shell.ts loads this file only on a touch
// device; the picture starts from `PHONE` in render/quality.ts. `?touch` is the speed and memory test (test.ts) on top, and
// shows the same on a computer.

import './phone.css';
import './landscape.css';
import type { Input } from '../input';
import { h } from '../ui/dom';
import { keyLabels } from '../ui/keyboard-layout';
import { Game } from '../wasm/engine';
import { PanelTouch } from './panels';
import { fillOnTap, noPageGestures, shareAddress } from './screen';
import type { PhoneTest, TestSources } from './test';
import { TouchPad } from './touch';
import { speakTouch, touchText, WORDS } from './words';

/** What the Controls page says instead of its keyboard. */
const HELP: readonly [string, string][] = [
  ['Left thumb', 'Walk. Push further to run'],
  ['Right thumb', 'Drag to look around. Tap to use or place'],
  ['Mine', 'Hold to break what you point at'],
  ['Use', 'Open or place. With belts: hold and look along the line'],
  ['Jump', 'Jump, or rise with a hover pack. Twice in a creative world: fly'],
  ['Down', 'Crouch, or sink with a hover pack. Twice: stay down'],
  ['Above the buttons', 'What else fits what you point at, e.g. Turn'],
  ['Small map', 'Tap it for the map. Two fingers zoom'],
  ['☰', 'Every screen and tool'],
  ['In a screen', 'Tap to pick up or press. Hold an item or a recipe to see what it is and what else you can do with it'],
];

export class Phone {
  private pad: TouchPad | null = null;

  constructor(readonly test: PhoneTest | null) {
    fillOnTap();
    shareAddress();
    noPageGestures();
    keyLabels.words = WORDS;
    keyLabels.say = touchText;
    speakTouch(Game.prototype);
    document.getElementById('resume-hint')!.textContent = 'Tap to keep playing';
    document.getElementById('muted')!.textContent = 'Sound off';
    const controls = document.getElementById('controls-page')!, help = h('dl', 'phone-help');
    for (const [name, text] of HELP) help.append(h('dt', '', name), h('dd', '', text));
    controls.previousElementSibling?.remove(); // how to read the keyboard
    controls.replaceChildren(help);
  }

  /** A world is open: touch input starts with play. */
  play(src: TestSources & { input: Input }): void {
    this.pad = new TouchPad(src.input, src.game);
    new PanelTouch(() => !src.input.locked);
    document.body.append(this.pad.el);
    void navigator.storage?.persist?.().catch(() => false); // so a phone short of space keeps the worlds
    this.test?.play(src);
  }

  /** Once per frame, after everything else. */
  update(now: number): void {
    this.pad?.update(now);
    this.test?.update(now);
  }
}

export async function openPhone(params: URLSearchParams): Promise<Phone> {
  return new Phone(params.has('touch') ? new (await import('./test')).PhoneTest(params) : null);
}
