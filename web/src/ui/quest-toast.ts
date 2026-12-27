// The "Quest complete" banner at the top of the screen (`quest-toast.css`): shown by the quest card (`quest-hud.ts`) when a
// quest finishes during play; a click on it opens the journal.

import './quest-toast.css';
import { h } from './dom';

/** Milliseconds it stays. */
const STAY = 4200;

export class QuestToast {
  private readonly el = h('div', 'qh-toast hidden');
  private timer = 0;

  constructor(onClick: () => void) {
    this.el.addEventListener('click', () => {
      this.el.classList.add('hidden');
      onClick();
    });
    document.getElementById('hud-top')!.prepend(this.el);
  }

  show(icon: HTMLCanvasElement, title: string): void {
    icon.className = 'qh-toast-ico';
    const body = h('div', 'qh-toast-body');
    body.append(h('div', 'qh-toast-kicker', 'Quest Complete ✓'), h('div', 'qh-toast-title', title));
    this.el.replaceChildren(icon, body);
    this.el.classList.remove('hidden', 'qh-toast-show');
    void this.el.offsetWidth;
    this.el.classList.add('qh-toast-show');
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.el.classList.add('hidden'), STAY);
  }
}
