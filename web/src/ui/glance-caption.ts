// The name of what the camera shows (engine `glance.rs`): while it rests on an ore patch or the bed, its icon and name stand
// large in the lower middle, and how to go back stands small below for as long as the view is away from the player. The
// HUD is hidden then (controls/view.ts), so this sits beside it.

import './glance-caption.css';
import type { Game } from '../wasm/engine.js';
import { h } from './dom';
import { richText } from './tip-text';

export class GlanceCaption {
  private readonly el = h('div', 'glance-caption hidden');
  private readonly card = h('div', 'glance-card');
  private readonly name = h('span', 'glance-name');
  private readonly icon = h('canvas');
  private item = -1;

  constructor(
    private readonly game: Game,
    private readonly itemIcon: (item: number) => HTMLCanvasElement,
  ) {
    const skip = h('div', 'glance-skip');
    richText(skip, '[Space] skip');
    this.card.append(this.icon, this.name);
    this.el.append(this.card, skip);
    document.body.append(this.el);
  }

  /** Call every frame. */
  update(): void {
    this.el.classList.toggle('hidden', !this.game.glancing());
    const item = this.game.glance_shows();
    this.card.classList.toggle('on', item >= 0);
    if (item < 0 || item === this.item) return;
    this.item = item;
    const icon = this.itemIcon(item);
    [this.icon.width, this.icon.height] = [icon.width, icon.height];
    this.icon.getContext('2d')!.drawImage(icon, 0, 0);
    this.name.textContent = this.game.item_name(item);
  }
}
