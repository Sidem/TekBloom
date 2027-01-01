// Touch controls for playing, the way phone games agree on. Left thumb: a stick wherever it lands, all the way to run. Right
// thumb: drag to look, tap the world to use or place at the crosshair, and four big buttons: Use, Mine, Up (jump) and Down
// (crouch; twice to stay crouched), which look too when dragged. Above them only what fits the moment (context.ts). At the
// edge: the hotbar with the bag at its end, the map (a tap opens it), and the quick menu with everything else.
// It lies over the HUD while playing and steps aside for menus and panels (panels.ts has those). It only presses keys and
// buttons (press.ts), so the engine sees what a keyboard and mouse would send.

import type { Input } from '../input';
import { button, h } from '../ui/dom';
import type { Game } from '../wasm/engine';
import { type Chip, hudChips, sortChips } from './context';
import { icon, type IconName } from './icons';
import { Presser } from './press';
import { QuickMenu } from './quick-menu';

/** The stick's full tilt, in CSS pixels of the game's page; past `SPRINT` of it the player runs. */
const STICK_PX = 84;
const SPRINT = 1.15;
/** The left share of the screen that is the stick's. */
const STICK_SHARE = 0.4;
/** Mouse pixels a finger's pixel counts as. */
const LOOK_GAIN = 1.6;
/** A finger that moved less hasn't looked around: a press never shakes the aim. */
const STEADY_PX = 9;
/** A still finger off again this soon (ms) was a tap. */
const TAP_MS = 250;
const DOUBLE_MS = 320;
const EDGE_PX = 32;
const CONTEXT_MS = 100;

interface Finger {
  x: number;
  y: number;
  since: number;
  /** Moved far enough to look around. */
  looking: boolean;
  /** Lets go of what the finger holds. */
  release: () => void;
  tap: () => void;
}

interface BigButton {
  el: HTMLElement;
  word: HTMLElement;
  usual: string;
}

const nothing = () => {};

export class TouchPad {
  readonly el = h('div', 'phone-pad hidden');
  private readonly presser: Presser;
  private readonly menu: QuickMenu;
  private readonly knob = h('div', 'phone-stick hidden');
  private readonly context = h('div', 'phone-context');
  private readonly use: BigButton;
  private readonly mine: BigButton;
  private readonly fingers = new Map<number, Finger>();
  private readonly hud = document.getElementById('hud')!;
  private stick: number | null = null;
  /** Ends crouching that was tapped twice to stay. */
  private crouched: (() => void) | null = null;
  private shownAt = -Infinity;
  private shown = '';

  constructor(private readonly input: Input, private readonly game: Game) {
    this.presser = new Presser(input);
    const creative = game.is_creative();
    this.menu = new QuickMenu(this.presser, creative);

    const big = h('div', 'phone-buttons');
    this.mine = this.big(big, 'mine', 'Mine', 'LMB');
    const up = this.big(big, 'up', 'Jump', 'Space');
    this.use = this.big(big, 'use', 'Use', 'RMB');
    const down = this.big(big, 'down', 'Down', 'Ctrl');
    this.onDouble(down.el, () => this.stayDown(down.el));
    if (creative) this.onDouble(up.el, () => this.presser.tap('F'));

    const all = button('phone-all', '', () => this.menu.toggle());
    all.setAttribute('aria-label', 'All screens and tools');
    all.append(icon('all'));
    all.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.el.append(this.knob, big, this.context, all, this.menu.el);

    const bag = h('div', 'slot phone-bag');
    bag.append(icon('bag'));
    document.getElementById('hotbar')!.append(bag);

    this.el.addEventListener('pointerdown', (e) => {
      const act = this.hudTap(e.clientX, e.clientY);
      if (act) act();
      else if (this.stick === null && e.clientX < window.innerWidth * STICK_SHARE) this.grabStick(e);
      else this.grab(e, nothing, () => this.presser.tap('RMB'));
    });
    // Or Safari takes a thumb that starts at the edge for "back".
    this.el.addEventListener('touchstart', (e) => {
      const x = e.changedTouches[0].clientX;
      if (x < EDGE_PX || x > window.innerWidth - EDGE_PX) e.preventDefault();
    }, { passive: false });
    this.el.addEventListener('pointermove', (e) => this.move(e));
    this.el.addEventListener('pointerup', (e) => this.letGo(e.pointerId, true));
    this.el.addEventListener('pointercancel', (e) => this.letGo(e.pointerId));
  }

  /** Once per frame, after the game read the input: there while playing, out of the way and holding nothing otherwise. */
  update(now: number): void {
    const playing = this.input.locked;
    if (!playing && !this.el.classList.contains('hidden')) this.stop();
    this.el.classList.toggle('hidden', !playing);
    if (!playing) return;
    this.presser.update();
    if (now - this.shownAt < CONTEXT_MS) return;
    this.shownAt = now;
    this.showContext();
  }

  private stop(): void {
    for (const id of [...this.fingers.keys()]) this.letGo(id);
    this.crouched?.();
    this.menu.endAll();
    this.menu.close();
    this.presser.settle();
  }

  /** What a tap on the HUD under the pad does, or null when there is nothing to tap. */
  private hudTap(x: number, y: number): (() => void) | null {
    const hit = (el: Element) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    };
    for (const slot of this.hud.querySelectorAll('#hotbar > .slot')) {
      if (!hit(slot)) continue;
      const key = slot.classList.contains('phone-bag') ? 'E' : slot.querySelector('.key')?.textContent;
      return key ? () => this.presser.tap(key) : null;
    }
    const map = this.hud.querySelector('.minimap'), goal = this.hud.querySelector('.qh-card');
    if (map && hit(map)) return () => this.presser.tap('M');
    if (goal && hit(goal)) return () => document.body.classList.toggle('phone-goal-open');
    return null;
  }

  private showContext(): void {
    const chips = [...this.menu.staying(), ...hudChips(this.hud)];
    if (this.game.left_use() !== 0) chips.push({ spec: 'G', label: 'Left hand' });
    const key = chips.map((c) => `${c.spec}=${c.label}`).join('\t');
    if (key === this.shown) return;
    this.shown = key;
    const { use, mine, buttons } = sortChips(chips);
    for (const [b, word] of [[this.use, use], [this.mine, mine]] as const) b.word.textContent = word || b.usual;
    this.context.replaceChildren(...buttons.map((c) => this.contextButton(c)));
  }

  private contextButton({ spec, label }: Chip): HTMLElement {
    const b = h('button', 'phone-chip', label);
    b.type = 'button';
    b.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      if (this.menu.end(spec)) return;
      this.grab(e, this.presser.press(spec));
    });
    return b;
  }

  private big(row: HTMLElement, name: IconName, usual: string, spec: string): BigButton {
    const el = h('button', `phone-button phone-${name}`), word = h('span', 'phone-word', usual);
    el.type = 'button';
    el.append(icon(name), word);
    el.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      el.classList.add('down');
      const end = this.presser.press(spec);
      this.grab(e, () => (el.classList.remove('down'), end()));
    });
    row.append(el);
    return { el, word, usual };
  }

  private onDouble(el: HTMLElement, act: () => void): void {
    let last = -Infinity;
    el.addEventListener('pointerdown', (e) => {
      const double = e.timeStamp - last < DOUBLE_MS;
      last = double ? -Infinity : e.timeStamp;
      if (double) act();
      else if (el.classList.contains('on')) this.crouched?.();
    });
  }

  private stayDown(el: HTMLElement): void {
    if (this.crouched) return;
    const end = this.presser.press('Ctrl');
    el.classList.add('on');
    this.crouched = () => {
      this.crouched = null;
      el.classList.remove('on');
      end();
    };
  }

  private grab(e: PointerEvent, release: () => void, tap: () => void = nothing): void {
    e.preventDefault(); // no made-up mouse events, whose mouseup would stop the mining
    this.el.setPointerCapture(e.pointerId);
    this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, since: e.timeStamp, looking: false, release, tap });
  }

  private grabStick(e: PointerEvent): void {
    this.stick = e.pointerId;
    this.knob.style.translate = `${e.clientX}px ${e.clientY}px`;
    this.knob.style.setProperty('--tilt', '0px 0px');
    this.knob.classList.remove('hidden', 'run');
    this.grab(e, () => {
      this.stick = null;
      this.knob.classList.add('hidden');
      Object.assign(this.presser.stick, { forward: 0, strafe: 0, run: false });
    });
  }

  private move(e: PointerEvent): void {
    const f = this.fingers.get(e.pointerId);
    if (!f) return;
    const dx = e.clientX - f.x, dy = e.clientY - f.y, far = Math.hypot(dx, dy);
    if (e.pointerId === this.stick) {
      const tilt = far / STICK_PX, scale = 1 / (STICK_PX * Math.max(1, tilt));
      Object.assign(this.presser.stick, { forward: -dy * scale, strafe: dx * scale, run: tilt > SPRINT });
      this.knob.style.setProperty('--tilt', `${dx * scale * STICK_PX}px ${dy * scale * STICK_PX}px`);
      this.knob.classList.toggle('run', tilt > SPRINT);
      return;
    }
    if (f.looking) this.input.addLook(dx * LOOK_GAIN, dy * LOOK_GAIN);
    else if (far < STEADY_PX) return;
    f.looking = true;
    [f.x, f.y] = [e.clientX, e.clientY];
  }

  private letGo(id: number, lifted = false): void {
    const f = this.fingers.get(id);
    if (!f) return;
    this.fingers.delete(id);
    f.release();
    if (lifted && !f.looking && performance.now() - f.since < TAP_MS) f.tap();
  }
}
