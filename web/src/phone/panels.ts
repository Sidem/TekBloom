// Fingers in the game's panels, which are made for a mouse. A tap on a slot is a left click, but only once the finger is off
// again, so scrolling never picks a stack up. Holding a slot or a build tile shows what it is and a bar with the rest of
// what a mouse could do there: the inventory already knows that list (`data-spec` in ui/slot-controls.ts), a build tile's is
// `CRAFT`. Two fingers turn the wheel where they are, which zooms the map. To add something to hold: an arm in `choices`.

import { button, h } from '../ui/dom';
import { BULK_CRAFT } from '../ui/craft-info';
import type { Chip } from './context';

const HOLD_MS = 380;
/** A finger that moved further scrolls. */
const STILL_PX = 12;
/** How much further apart two fingers are for one step of the wheel. */
const PINCH_STEP = 1.18;

/** A build tile's clicks (ui/crafting.ts); in the creative list a plain tap already gives a stack. */
const CRAFT: readonly Chip[] = [
  { spec: 'Left', label: 'Make one' },
  { spec: 'Shift+Left', label: `Make ${BULK_CRAFT}` },
  { spec: 'Alt+Left', label: 'Add to list' },
  { spec: 'Right', label: 'Take apart' },
];
const CREATIVE: readonly Chip[] = [{ spec: 'Left', label: 'Take a stack' }, { spec: 'Shift+Left', label: 'Take one' }];

interface Held {
  id: number;
  target: HTMLElement;
  x: number;
  y: number;
  timer: number;
}

export class PanelTouch {
  private readonly bar = h('div', 'phone-bar hidden');
  private held: Held | null = null;
  /** The slot or tile the bar is about. */
  private about: HTMLElement | null = null;
  /** The finger that opened the bar is still down; its lifting must not click. */
  private opening = false;
  private readonly touches = new Map<number, [number, number]>();
  private apart = 0;
  /** Two fingers were down: until both are off, neither clicks. */
  private pinched = false;

  /** `open`: a menu or panel has the screen, not the pad (touch.ts). */
  constructor(open: () => boolean) {
    document.body.append(this.bar);
    const on = (type: 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel', act: (e: PointerEvent) => void) =>
      window.addEventListener(type, (e) => {
        if (e.pointerType !== 'touch') return; // also what `press` sends
        if (open()) return act(e);
        this.touches.clear();
        this.drop();
      }, true);
    on('pointerdown', (e) => this.down(e));
    on('pointermove', (e) => this.move(e));
    on('pointerup', (e) => this.up(e));
    on('pointercancel', (e) => this.cancel(e));
    for (const type of ['contextmenu', 'click'] as const) window.addEventListener(type, (e) => this.stray(e), true);
  }

  private down(e: PointerEvent): void {
    this.touches.set(e.pointerId, [e.clientX, e.clientY]);
    this.opening = false;
    if (this.touches.size === 2) {
      this.drop();
      this.apart = this.spread();
      this.pinched = true;
      return stop(e);
    }
    const el = e.target as Element, target = el.closest<HTMLElement>('[data-slot], .craft-tile');
    if (this.about && !this.bar.contains(el)) this.closeBar();
    if (!target) return;
    if (target.dataset.slot) stop(e);
    this.held = { id: e.pointerId, target, x: e.clientX, y: e.clientY, timer: window.setTimeout(() => this.openBar(), HOLD_MS) };
  }

  private move(e: PointerEvent): void {
    const at = this.touches.get(e.pointerId);
    if (!at) return;
    [at[0], at[1]] = [e.clientX, e.clientY];
    if (this.touches.size === 2) {
      this.pinch();
      return stop(e);
    }
    const f = this.held;
    if (this.opening) return stop(e);
    if (!f || f.id !== e.pointerId) return;
    if (Math.hypot(e.clientX - f.x, e.clientY - f.y) > STILL_PX) this.drop();
    else if (f.target.dataset.slot) stop(e); // no info box on a plain tap
  }

  private up(e: PointerEvent): void {
    const f = this.held, pinched = this.pinched;
    this.touches.delete(e.pointerId);
    this.pinched &&= this.touches.size > 0;
    this.drop();
    if (pinched || this.opening) return stop(e);
    if (!f || f.id !== e.pointerId || !f.target.dataset.slot) return;
    stop(e);
    press(f.target, 'Left', f.x, f.y);
  }

  private cancel(e: PointerEvent): void {
    this.touches.delete(e.pointerId);
    this.pinched &&= this.touches.size > 0;
    this.drop();
  }

  /** The browser's own answer to holding a finger down, and the click after it. */
  private stray(e: MouseEvent): void {
    if (!e.isTrusted || this.bar.contains(e.target as Node)) return;
    const held = e.type === 'contextmenu' && (this.held !== null || this.opening);
    if (held || (e.type === 'click' && this.opening)) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
    if (e.type === 'click') this.opening = false;
  }

  private drop(): void {
    window.clearTimeout(this.held?.timer);
    this.held = null;
  }

  private openBar(): void {
    const f = this.held!;
    this.drop();
    this.opening = true;
    this.about = f.target;
    f.target.classList.add('phone-held');
    navigator.vibrate?.(12);
    // As a mouse coming to rest there: the panel shows what it is and works out what can be done with it.
    f.target.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
    f.target.dispatchEvent(pointer('pointermove', 'Left', f.x, f.y));
    requestAnimationFrame(() => requestAnimationFrame(() => this.fillBar(f)));
  }

  private fillBar(f: Held): void {
    if (this.about !== f.target) return;
    const buttons = this.choices(f.target).map(({ spec, label }) =>
      button('phone-chip', label.split(' (')[0], () => {
        press(f.target, spec, f.x, f.y);
        this.closeBar();
      }),
    );
    this.bar.replaceChildren(...buttons);
    this.bar.classList.toggle('hidden', buttons.length === 0);
  }

  private choices(target: HTMLElement): readonly Chip[] {
    if (!target.dataset.slot) return target.closest('.inv-creative') ? CREATIVE : CRAFT;
    return [...document.querySelectorAll<HTMLElement>('.sc [data-spec]')].map((el) => ({ spec: el.dataset.spec!, label: el.dataset.word! }));
  }

  private closeBar(): void {
    this.about?.classList.remove('phone-held');
    this.about?.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }));
    document.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' })); // the item's info box
    this.about = null;
    this.bar.classList.add('hidden');
  }

  private spread(): number {
    const [a, b] = [...this.touches.values()];
    return Math.hypot(a[0] - b[0], a[1] - b[1]);
  }

  private pinch(): void {
    const now = this.spread(), step = now / Math.max(1, this.apart);
    if (step < PINCH_STEP && step > 1 / PINCH_STEP) return;
    this.apart = now;
    const [a, b] = [...this.touches.values()], x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2;
    document.elementFromPoint(x, y)?.dispatchEvent(new WheelEvent('wheel', { deltaY: step > 1 ? -100 : 100, clientX: x, clientY: y, bubbles: true, cancelable: true }));
  }
}

const stop = (e: Event) => e.stopImmediatePropagation();

function pointer(type: string, spec: string, clientX: number, clientY: number): PointerEvent {
  const words = spec.split('+'), has = (w: string) => words.includes(w);
  const keys = { shiftKey: has('Shift'), ctrlKey: has('Ctrl'), altKey: has('Alt') };
  return new PointerEvent(type, { bubbles: true, cancelable: true, pointerType: 'mouse', button: has('Right') ? 2 : 0, clientX, clientY, ...keys });
}

/** Clicks a slot or a tile as a mouse would: slots answer to the press, tiles to the click it makes. */
function press(target: HTMLElement, spec: string, x: number, y: number): void {
  if (target.dataset.slot) {
    target.dispatchEvent(pointer('pointerdown', spec, x, y));
    target.dispatchEvent(pointer('pointerup', spec, x, y));
    return;
  }
  const e = pointer(spec === 'Right' ? 'contextmenu' : 'click', spec, x, y);
  target.dispatchEvent(new MouseEvent(e.type, { bubbles: true, cancelable: true, shiftKey: e.shiftKey, altKey: e.altKey, clientX: x, clientY: y }));
}
