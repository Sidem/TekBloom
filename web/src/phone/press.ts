// Presses what a control chip names ("R", "Shift+R", "Hold Ctrl", "Ctrl+RMB", "Wheel up"), so a touch button does what the
// keyboard and mouse would: the hands and the body through `Input`, everything else as a key event. A press lasts at least
// `MIN_FRAMES` frames, because the game reads held keys once a frame and a quick tap could fall between two.
// `readSpec` is pure (web/test/phone.test.mjs). To add a word: an arm in `readSpec`.

import type { Input } from '../input.ts';

/** What the hands and body do while pressed. */
type Body = 'use' | 'mine' | 'jump' | 'sprint' | 'crouch';
const MOUSE: Record<string, Body> = { RMB: 'use', LMB: 'mine' };
const MIN_FRAMES = 2;
const WHEEL_PX = 100;

export interface Press {
  body: Body[];
  /** The key's place (`KeyboardEvent.code`), with the modifiers to send along. */
  code: string | null;
  shift: boolean;
  ctrl: boolean;
  /** Wheel steps: -1 is away from you. */
  wheel: -1 | 0 | 1;
}

/** Reads a chip's keys; of several ways ("Ctrl+RMB/R") the first. */
export function readSpec(spec: string): Press {
  const words = spec.split('/')[0].split('+').map((w) => w.trim().replace(/^(Hold|Release)\s+/, ''));
  const press: Press = { body: [], code: null, shift: words.includes('Shift'), ctrl: words.includes('Ctrl'), wheel: 0 };
  for (const w of words) {
    if (MOUSE[w]) press.body.push(MOUSE[w]);
    else if (w === 'Space') press.body.push('jump');
    else if (w === 'Wheel up') press.wheel = -1;
    else if (w === 'Wheel down') press.wheel = 1;
    else if (/^[A-Z]$/.test(w)) press.code = `Key${w}`;
    else if (/^\d$/.test(w)) press.code = `Digit${w}`;
    else if (w !== 'Shift' && w !== 'Ctrl' && w !== 'Wheel') press.code = w;
  }
  // With a key Shift and Ctrl belong to it; alone or with the mouse they are running and crouching.
  if (!press.code && !press.wheel) {
    if (press.shift) press.body.push('sprint');
    if (press.ctrl) press.body.push('crouch');
  }
  return press;
}

interface Ending {
  at: number;
  end: () => void;
}

export class Presser {
  /** What the thumb stick asks for; its full tilt runs. */
  readonly stick = { forward: 0, strafe: 0, run: false };
  private readonly count: Record<Body, number> = { use: 0, mine: 0, jump: 0, sprint: 0, crouch: 0 };
  private readonly moving = { forward: 0, strafe: 0, jump: false, sprint: false, crouch: false };
  private readonly endings = new Set<Ending>();
  private readonly input: Input;
  private frame = 0;

  constructor(input: Input) {
    this.input = input;
    input.touch = this.moving;
  }

  /** Presses `spec` and returns what lets it go. */
  press(spec: string): () => void {
    const p = readSpec(spec), since = this.frame;
    for (const b of p.body) this.count[b]++;
    if (p.code) sendKey('keydown', p);
    if (p.wheel) window.dispatchEvent(new WheelEvent('wheel', { deltaY: p.wheel * WHEEL_PX, cancelable: true }));
    this.apply();
    let down = true;
    const end = () => {
      for (const b of p.body) this.count[b]--;
      if (p.code) sendKey('keyup', p);
      this.apply();
    };
    return () => {
      if (!down) return;
      down = false;
      if (this.frame - since >= MIN_FRAMES) end();
      else this.endings.add({ at: since + MIN_FRAMES, end });
    };
  }

  tap(spec: string): void {
    this.press(spec)();
  }

  /** Once per frame, after the game read the input. */
  update(): void {
    this.frame++;
    for (const e of this.endings) if (this.frame >= e.at) this.finish(e);
    this.apply();
  }

  /** Ends the taps still running. */
  settle(): void {
    for (const e of this.endings) this.finish(e);
  }

  private finish(e: Ending): void {
    this.endings.delete(e);
    e.end();
  }

  private apply(): void {
    const { count, stick, input, moving } = this;
    moving.forward = stick.forward;
    moving.strafe = stick.strafe;
    moving.jump = count.jump > 0;
    moving.sprint = stick.run || count.sprint > 0;
    moving.crouch = count.crouch > 0;
    input.using = count.use > 0;
    input.mining = count.mine > 0;
  }
}

/** It has no `key`, or Escape would also close the menu it opens (pause.ts). */
function sendKey(type: 'keydown' | 'keyup', p: Press): void {
  window.dispatchEvent(new KeyboardEvent(type, { code: p.code!, shiftKey: p.shift, ctrlKey: p.ctrl, cancelable: true }));
}
