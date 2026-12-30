// The guide's pointer over the hotbar (part of guide-ring.ts): the key of the slot to take, bobbing above it with an arrow
// down to it. A slot gets no ring, because an orange frame there means "selected" (hud.css) and a slot that only looks
// selected leaves the player waiting (playtest, 2026-12-30). The key is the one printed in the slot itself, so the
// left hand's slot (J) and the empty hands (0) work the same.

import './guide-key.css';
import { h } from './dom';

export class GuideKey {
  private readonly el = h('div', 'guide-key hidden');
  private readonly cap = h('span', 'key-prompt-cap');

  constructor() {
    this.el.setAttribute('aria-hidden', 'true');
    const bob = h('div', 'key-prompt-bob');
    bob.append(this.cap, h('i', 'guide-key-arrow'));
    this.el.append(bob);
    document.body.append(this.el);
  }

  /** Whether `el` is a slot of the hotbar, which this points at instead of the ring. */
  static wants(el: HTMLElement | null): boolean {
    return el?.closest('#hotbar') != null;
  }

  /** Once a frame: over `slot`, or gone. */
  update(slot: HTMLElement | null): void {
    this.el.classList.toggle('hidden', !slot);
    if (!slot) return;
    const key = slot.querySelector('.key')?.textContent ?? '';
    if (this.cap.textContent !== key) this.cap.textContent = key;
    const box = slot.getBoundingClientRect();
    this.el.style.transform = `translate(${box.left + box.width / 2}px, ${box.top}px) translate(-50%, -100%)`;
  }
}
