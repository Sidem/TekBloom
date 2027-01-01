// The pause menu (`#menu` in index.html). A side column holds what matters most: Resume, Save and quit, the world being
// played, the page buttons and the GitHub links. Beside it one page shows at a time: home (home.ts, drawn when `onHome`
// fires), worlds, play together, settings, sound, controls and what's new. The title screen (title.ts) shows the same pages
// over itself (`openAtTitle`), without the parts that need a world. Pages' contents come from their own panels, built into
// each page's container by shell.ts, title.ts and main.ts; this file switches pages, greets, shows the game's version
// beside the logo, and starts the key labels
// (keyboard-layout.ts) that the Controls page (controls.ts) and every `kbd[data-code]` print. While the settings page
// shows, the dim and blur go so changes show on the game behind the panel (`previewing`); the panel never moves.
// To add a page: a nav button with `data-tab` and a `.menu-page` with the same `data-page` in index.html.

import './menu.css';
import './menu-pages.css';
import { ControlsPage } from './controls';
import { greeting } from './greetings';
import { keyLabels } from './keyboard-layout';
import { PatchNotes, VERSION } from './patch-notes';
import { wireSettingsTabs } from './settings-tabs';

export type Page = 'home' | 'worlds' | 'together' | 'settings' | 'sound' | 'controls' | 'notes' | 'feedback';

export class Menu {
  readonly el = document.getElementById('menu')!;
  readonly play = document.getElementById('play') as HTMLButtonElement;
  readonly quit = document.getElementById('quit') as HTMLButtonElement;
  /** Leads back from a page to the title screen. */
  readonly back = document.getElementById('menu-back') as HTMLButtonElement;
  private readonly status = document.getElementById('menu-status')!;
  private readonly worldName = document.getElementById('world-name')!;
  private readonly worldDetail = document.getElementById('world-detail')!;
  private readonly tabs = [...this.el.querySelectorAll<HTMLButtonElement>('[data-tab]')];
  private readonly pages = [...this.el.querySelectorAll<HTMLElement>('[data-page]')];
  private readonly main = this.el.querySelector<HTMLElement>('.menu-main')!;
  readonly notes: PatchNotes;
  private page: Page = 'home';
  /** Called when the home page shows: redraws the overview (home.ts), which main.ts sets. */
  onHome: () => void = () => {};
  /** Called when the feedback page shows: snaps a screenshot and loads a fresh CAPTCHA (shell.ts). */
  onFeedback: () => void = () => {};

  constructor() {
    for (const tab of this.tabs) tab.addEventListener('click', () => this.show(tab.dataset.tab as Page));
    const notesTab = this.tabs.find((t) => t.dataset.tab === 'notes')!;
    this.notes = new PatchNotes(notesTab);
    document.getElementById('notes')!.append(this.notes.el);
    document.getElementById('app-version')!.textContent = `v${VERSION}`;
    wireSettingsTabs(this.el.querySelector<HTMLElement>('[data-page="settings"]')!);
    keyLabels.start();
    document.getElementById('controls-page')!.append(new ControlsPage().el);
  }

  /** Shows `page` over the title screen; `closeAtTitle` puts it away. */
  openAtTitle(page: Page): void {
    this.el.classList.add('at-title');
    this.el.classList.remove('hidden');
    // The settings tab shown last time may need a world.
    if (this.el.querySelector('.settings-tab.active.in-game')) this.el.querySelector<HTMLElement>('.settings-tab')!.click();
    this.show(page);
  }

  closeAtTitle(): void {
    this.el.classList.add('hidden');
    this.el.classList.remove('at-title');
  }

  get isOpen(): boolean {
    return !this.el.classList.contains('hidden');
  }

  /** True while the pause screen shows (the menu opened by Escape during play, on any page): Escape resumes. */
  get isPaused(): boolean {
    return this.isOpen && !this.el.classList.contains('at-title');
  }

  /** True while the settings page shows: the vignette and other settings preview on the game (any settings tab). */
  get previewing(): boolean {
    return this.isOpen && this.page === 'settings';
  }

  show(page: Page): void {
    this.page = page;
    for (const tab of this.tabs) {
      const on = tab.dataset.tab === page;
      tab.classList.toggle('active', on);
      tab.toggleAttribute('aria-current', on);
    }
    for (const p of this.pages) p.classList.toggle('hidden', p.dataset.page !== page);
    this.el.classList.toggle('previewing', page === 'settings');
    this.main.scrollTop = 0;
    if (page === 'home') this.onHome();
    if (page === 'notes') this.notes.markRead();
    if (page === 'feedback') this.onFeedback();
  }

  /** Shows the menu on its home page: the pause screen. */
  pause(): void {
    this.el.classList.remove('hidden');
    document.getElementById('home-lead')!.textContent = keyLabels.say(greeting());
    this.show('home');
  }

  /** A line under the buttons: what went wrong (empty hides it). */
  say(text: string): void {
    this.status.textContent = text;
  }

  /** A warning that stays in the menu (`say`'s line is overwritten): something didn't load. */
  warn(text: string): void {
    const line = document.createElement('p');
    line.className = 'menu-warning';
    line.textContent = text;
    this.play.parentElement!.append(line);
  }

  /** The world being played: its name and a line of detail. */
  world(name: string, detail: string): void {
    this.worldName.textContent = name;
    this.worldDetail.textContent = detail;
  }
}
