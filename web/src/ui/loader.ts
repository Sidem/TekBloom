// The loading screen (`#loader` in index.html, which holds its markup and styles so it shows before any script): a gear, a
// conveyor belt that is the progress bar (ui/load-progress.ts has the arithmetic) and one line saying what is happening.
// It shows from the first moment of the page until the title screen, and again from picking a world until the world can be
// played. When the browser won't hand over the mouse by itself, it ends as "Click to play" over the finished world
// (`waitForClick`). `fail` says what went wrong and offers a way on.

import { button, h } from './dom';
import { keyLabels } from './keyboard-layout';
import { type LoadPart, LoadProgress } from './load-progress';
import './loader.css';

export class Loader {
  private readonly el = document.getElementById('loader')!;
  private readonly title = document.getElementById('ld-title')!;
  private readonly lit = document.getElementById('ld-lit')!;
  private readonly text = document.getElementById('ld-text')!;
  private readonly more = document.getElementById('ld-more')!;
  private readonly progress = new LoadProgress();
  private step = 'Loading';

  /** Covers the screen while `title` (a world's name) loads, the bar at nothing. `keys`: teach the first keys meanwhile;
   * `cancel`: offers a way out of a wait that may never end; `overTitle`: the title screen's art shows through. */
  show(title: string, opts: { keys?: boolean; cancel?: () => void; overTitle?: boolean } = {}): void {
    this.title.textContent = title;
    this.el.className = opts.overTitle ? 'over-title' : '';
    this.progress.restart();
    this.more.replaceChildren(
      ...(opts.keys ? [firstKeys()] : []),
      ...(opts.cancel ? [button('secondary-btn', 'Cancel', opts.cancel)] : []),
    );
    this.draw();
  }

  /** What is happening now, in a word or two. */
  say(step: string): void {
    this.step = step;
    this.draw();
  }

  /** `part` of the loading is `share` (0 to 1) done. */
  set(part: LoadPart, share: number): void {
    this.progress.set(part, share);
    this.draw();
  }

  /** Resolves once the browser has painted, for before work that holds the page up. */
  painted(): Promise<void> {
    return new Promise((done) => {
      requestAnimationFrame(() => setTimeout(done));
      setTimeout(done, 100); // a hidden tab gets no frames
    });
  }

  /** Loading stopped for good: says why, with a button to try again. */
  fail(why: string): void {
    this.el.className = 'failed';
    this.text.textContent = why;
    this.more.replaceChildren(button('secondary-btn active', 'Try again', () => location.reload()));
  }

  /** The world is ready but the browser wants a click before the game may take the mouse: shows the world behind a big
   * button. Resolves inside that click. */
  waitForClick(): Promise<void> {
    this.el.className = 'waiting';
    const play = button('ld-play', keyLabels.touch ? 'Tap to play' : 'Click to play', () => {});
    this.more.prepend(play);
    this.more.querySelector('.secondary-btn')?.remove(); // Cancel
    play.focus();
    return new Promise((done) => this.el.addEventListener('click', () => done(), { once: true }));
  }

  /** Fades out; what moves or could take a key press is gone with it. */
  hide(): void {
    this.el.classList.add('gone');
    this.more.replaceChildren();
    setTimeout(() => this.el.classList.contains('gone') && this.el.classList.add('hidden'), 400);
  }

  private draw(): void {
    if (this.el.classList.contains('failed')) return;
    const share = this.progress.share;
    this.lit.style.clipPath = `inset(0 ${((1 - share) * 100).toFixed(1)}% 0 0)`;
    this.text.textContent = `${this.step} · ${Math.round(share * 100)}%`;
  }
}

/** The keys a newcomer needs first, as key caps in their own keyboard's letters. */
function firstKeys(): HTMLElement {
  const row = h('div', 'ld-keys');
  const group = (caps: string[], what: string) => {
    const box = h('div');
    const keys = h('div');
    keys.append(...caps.map((cap) => h('kbd', '', cap)));
    box.append(keys, h('span', '', what));
    row.append(box);
  };
  if (keyLabels.touch) {
    group(['Left thumb'], 'Walk');
    group(['Right thumb'], 'Look');
    return row;
  }
  group(['KeyW', 'KeyA', 'KeyS', 'KeyD'].map((code) => keyLabels.label(code)), 'Walk');
  group(['Mouse'], 'Look');
  group([keyLabels.label('Space') || 'Space'], 'Jump');
  return row;
}
