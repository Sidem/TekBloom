// A note beside something the guide wants looked at, not pressed (guide-ring.ts asks; the words are the engine's
// `guide_note`): the rest of the screen goes dim, the thing stays lit, and the note at its side says what it means, with
// a button for "read". A click on the lit thing itself counts too. Presentation only; it never blocks the screen under it.

import './guide-note.css';
import { button, h } from './dom';

/** Space between the lit thing and the note, and the note and the window's edge, in px. */
const GAP = 16;
const EDGE = 12;

export class GuideNote {
  private readonly light = h('div', 'guide-light hidden');
  private readonly el = h('div', 'guide-say hidden');
  private readonly text = h('p');
  private readonly ok: HTMLButtonElement;
  private lit: HTMLElement | null = null;

  constructor(private readonly onRead: () => void) {
    this.ok = button('guide-say-ok', 'Got it', () => this.onRead());
    this.el.setAttribute('role', 'note');
    this.el.append(this.text, this.ok);
    document.body.append(this.light, this.el);
    document.addEventListener('click', (e) => {
      if (this.lit?.contains(e.target as Node)) this.onRead();
    });
  }

  /** Every frame: the note for `target`, or '' for none. */
  update(note: string, target: HTMLElement | null): void {
    this.lit = note ? target : null;
    this.light.classList.toggle('hidden', !this.lit);
    this.el.classList.toggle('hidden', !this.lit);
    if (!this.lit) return;
    if (this.text.textContent !== note) this.text.textContent = note;
    const box = this.lit.getBoundingClientRect();
    Object.assign(this.light.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` });
    const [w, tall] = [this.el.offsetWidth, this.el.offsetHeight];
    const below = box.bottom + GAP + tall + EDGE <= window.innerHeight;
    const middle = box.left + box.width / 2;
    const left = Math.max(EDGE, Math.min(middle - w / 2, window.innerWidth - w - EDGE));
    this.el.classList.toggle('above', !below);
    this.el.style.left = `${left}px`;
    this.el.style.top = `${below ? box.bottom + GAP : box.top - GAP - tall}px`;
    this.el.style.setProperty('--tip', `${middle - left}px`);
  }
}
