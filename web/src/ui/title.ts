// The title screen (`#title` in index.html): what the page opens on, with no world loaded. The biggest button is the one most
// players want: Continue with the world last played, or the tutorial for someone who never played. Below it a new world, the
// other worlds, co-op and settings, which open the menu's pages over this screen (menu.ts `openAtTitle`). `choose` shows it
// and resolves with the world to open; start.ts then loads it. "Tutorials" swaps the entries for the tutorials to choose from
// (tutorials.ts). To add an entry: a row in `entries`.

import './title.css';
import art from '../art/title.webp?url';
import logo from '../art/brand/logo-dark.svg?url';
import { continueWorld } from '../save/latest';
import { firstWorld } from '../save/session';
import { newTutorial, type WorldMeta, type WorldStore } from '../save/store';
import { CoopPanel } from './coop';
import { button, h } from './dom';
import { lastPlayedText, playTimeText } from './home-text';
import type { Menu, Page } from './menu';
import { noStorage } from './no-storage';
import { pagesMoveBanner } from './pages-move';
import { VERSION } from './patch-notes';
import { tutorialChoices } from './tutorials';
import { WorldsPanel } from './worlds';

const LINKS = [
  ['GitHub', 'https://github.com/Sidem/TekBloom'],
  ['itch.io', 'https://hexlife.itch.io/tekbloom'],
];

export class Title {
  private readonly el = document.getElementById('title')!;
  private readonly body = h('div', 'title-body');
  private readonly notes = button('title-link title-notes', "What's new", () => this.page('notes'));
  private worlds: WorldsPanel | null = null;
  private pick: (meta: WorldMeta) => void = () => {};
  /** Goes back from the tutorials to the entries, while they show. */
  private leave: (() => void) | null = null;

  constructor(
    private readonly store: WorldStore | null,
    private readonly menu: Menu,
    private readonly pagesMoved = false,
    private readonly ready?: () => Promise<unknown>,
  ) {
    const back = h('div', 'title-art');
    back.style.backgroundImage = `url("${art}")`;
    const foot = h('footer', 'title-foot');
    foot.append(
      h('span', '', `v${VERSION}`),
      this.notes,
      button('title-link', 'Feedback', () => this.page('feedback')),
    );
    for (const [name, href] of LINKS) {
      const a = h('a', 'title-link', name);
      [a.href, a.target, a.rel] = [href, '_blank', 'noopener'];
      foot.append(a);
    }
    this.el.append(back, this.body, foot);
    menu.back.addEventListener('click', () => menu.closeAtTitle());
    window.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (!menu.el.classList.contains('at-title')) return this.leave?.();
      if (!(e.target as HTMLElement | null)?.closest?.('input, textarea, select')) menu.closeAtTitle();
    });
  }

  /** Shows the screen until the player picks a world. `notice`: why they are (back) here, such as a world that wouldn't open. */
  async choose(notice: string): Promise<{ world: WorldMeta; newcomer: boolean }> {
    const all = this.store ? await this.store.list() : [];
    const last = continueWorld(all);
    const picked = new Promise<WorldMeta>((done) => (this.pick = done));
    const { store } = this;
    const moveCard = this.pagesMoved ? pagesMoveBanner({ store, session: null, ready: this.ready }) : undefined;
    this.worlds = store && new WorldsPanel(store, null, '', moveCard, (meta) => this.pick(meta));
    document.getElementById('worlds')!.replaceChildren(
      this.worlds?.el ?? noStorage("This browser doesn't let the game store data, so worlds can't be saved here."),
    );
    document.getElementById('coop')!.replaceChildren(new CoopPanel(null, null).el);
    this.menu.notes.watchUnread(this.notes, !last);

    const img = h('img', 'title-logo');
    [img.src, img.alt] = [logo, 'TekBloom'];
    const heading = h('h1');
    heading.append(img);
    this.body.replaceChildren(
      heading,
      ...(this.pagesMoved ? [pagesMoveBanner({ store, session: null, ready: this.ready })] : []),
      ...(last ? [] : [h('p', 'title-lead', 'Mine, build and automate a world of blocks, at your own pace.')]),
      ...(notice ? [h('p', 'title-notice', notice)] : []),
      ...this.entries(last, all.length),
    );
    this.el.classList.remove('hidden');
    this.body.querySelector('button')?.focus({ preventScroll: true });

    const world = await picked;
    this.leave = null;
    this.menu.closeAtTitle();
    return { world, newcomer: !last };
  }

  /** The world shows: this screen is not needed again (quitting reloads the page). */
  remove(): void {
    this.el.remove();
  }

  private entries(last: WorldMeta | undefined, worlds: number): HTMLElement[] {
    const own = () => this.pick(firstWorld(this.store, null));
    const rest = [
      ...(worlds > 0 ? [entry('Worlds', () => this.page('worlds'), String(worlds))] : []),
      entry('Play together', () => this.page('together')),
      entry('Settings', () => this.page('settings')),
    ];
    if (!last) {
      return [
        main('Play the tutorial', 'Learn by building your first line', () => this.pick(newTutorial())),
        entry('Start your own world', own),
        ...(worlds > 0 || !this.store ? rest : [entry('Import a world', () => this.page('worlds')), ...rest]),
      ];
    }
    return [
      main('Continue', last.name, () => this.pick(last), `${last.tutorial ? 'Tutorial · ' : ''}${playTimeText(last.playTime)} · ${lastPlayedText(last.updated)}`),
      entry('New world', () => {
        this.page('worlds');
        this.worlds?.startNew();
      }),
      ...rest,
      entry('Tutorials', () => this.tutorials()),
    ];
  }

  private tutorials(): void {
    const from = document.activeElement as HTMLElement | null;
    const entries = [...this.body.children];
    this.leave = () => {
      this.leave = null;
      this.body.replaceChildren(...entries);
      from?.focus({ preventScroll: true });
    };
    const choices = tutorialChoices((world) => this.pick(world));
    this.body.replaceChildren(entries[0], h('h2', 'title-sub', 'Tutorials'), choices, entry('Back', () => this.leave?.()));
    choices.querySelector('button')?.focus({ preventScroll: true });
  }

  private page(page: Page): void {
    this.menu.openAtTitle(page);
  }
}

/** The one big button. */
function main(label: string, line: string, go: () => void, detail = ''): HTMLElement {
  const b = button('title-main', '', go);
  b.append(h('strong', '', label), h('span', 'title-main-line', line), ...(detail ? [h('span', 'title-main-detail', detail)] : []));
  return b;
}

function entry(label: string, go: () => void, count = ''): HTMLElement {
  const b = button('title-entry', label, go);
  if (count) b.append(h('span', 'title-count', count));
  return b;
}
