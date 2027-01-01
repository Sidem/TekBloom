// World management in the pause menu and on the title screen: the saved worlds (play, export, delete), a new-world form (name,
// an optional seed and normal or creative mode, which can't change later) and importing `.ocworld` files. Storage and switching live in `save/`; this
// panel draws the list and calls them. title.ts and main.ts each build one into `#worlds`; the title screen passes `pick`,
// since with no world running one opens without a reload.

import './worlds.css';
import { exportWorld, importWorld } from '../save/export';
import { message, type Session, switchTo } from '../save/session';
import { newWorld, unpack, type WorldMeta, type WorldStore } from '../save/store';
import { isTouchDevice } from './touch-device';
import { button, h } from './dom';
import { tutorialChoices, tutorialTag } from './tutorials';

export class WorldsPanel {
  readonly el = h('section', 'worlds');
  private readonly list = h('ul', 'world-list');
  private readonly status = h('p', 'world-status');
  private readonly form = h('form', 'new-world hidden');
  private readonly nameInput = h('input');
  private readonly seedInput = h('input');
  /** Normal or creative; fixed for the life of the world. */
  private readonly modeInput = h('select');
  private readonly file = h('input');
  private readonly tutorials = tutorialChoices((world) => this.run(() => this.open(world)));

  /** `session` is the world being played, or null on the title screen, where `pick` opens a world. */
  constructor(
    private readonly store: WorldStore,
    private readonly session: Session | null,
    notice = '',
    banners?: HTMLElement | HTMLElement[],
    private readonly pick?: (meta: WorldMeta) => void,
  ) {
    const head = h('div', 'worlds-head');
    head.append(
      h('h2', '', 'Worlds'),
      button('secondary-btn', 'New world', () => this.startNew()),
      button('secondary-btn', 'Tutorials', () => this.tutorials.classList.toggle('hidden')),
      button('secondary-btn', 'Import', () => this.file.click()),
    );
    this.tutorials.classList.add('hidden');
    this.nameInput.placeholder = 'Name';
    this.nameInput.maxLength = 40;
    this.seedInput.placeholder = 'Seed (optional)';
    this.modeInput.setAttribute('aria-label', 'Game mode');
    this.modeInput.title = 'Creative: every tech done and every item on offer, for testing. Chosen now, never changed.';
    for (const [value, label] of [['normal', 'Normal'], ['creative', 'Creative']]) {
      this.modeInput.append(h('option', '', label));
      (this.modeInput.lastElementChild as HTMLOptionElement).value = value;
    }
    this.form.append(
      this.nameInput,
      this.seedInput,
      this.modeInput,
      h('button', 'secondary-btn active', 'Create'),
      button('secondary-btn', 'Cancel', () => this.form.classList.add('hidden')),
    );
    this.form.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = this.nameInput.value.trim() || 'New world';
      const creative = this.modeInput.value === 'creative';
      this.run(() => this.open(newWorld(name, parseSeed(this.seedInput.value), creative)));
    });
    this.file.type = 'file';
    if (!isTouchDevice()) this.file.accept = '.ocworld'; // iPhones grey out every file of a type they don't know
    this.file.className = 'hidden';
    this.file.addEventListener('change', () => {
      const file = this.file.files?.[0];
      this.file.value = '';
      if (file) this.run(() => this.import(file));
    });
    const extra = banners ? (Array.isArray(banners) ? banners : [banners]) : [];
    this.el.append(head, this.form, this.tutorials, ...extra, this.list, this.status, this.file);
    if (session) session.onError = (text) => this.say(text);
    this.say(notice);
    this.run(() => this.refresh());
  }

  /** Opens the new-world form. */
  startNew(): void {
    this.form.classList.remove('hidden');
    this.nameInput.focus();
  }

  /** Shows a line under the list (errors and notices); empty hides it. */
  say(text: string): void {
    this.status.textContent = text;
  }

  private async refresh(): Promise<void> {
    const worlds = await this.store.list();
    this.list.replaceChildren(...worlds.map((w) => this.row(w)));
  }

  private row(w: WorldMeta): HTMLLIElement {
    const current = w.id === this.session?.meta.id;
    const li = h('li', current ? 'world current' : 'world');
    const text = h('div', 'world-text');
    const name = h('span', 'world-name', w.name);
    if (w.tutorial) name.append(tutorialTag());
    text.append(name, h('span', 'world-meta', describe(w)));
    li.append(text);
    if (current) li.append(h('span', 'world-playing', 'Playing'));
    else li.append(button('secondary-btn', 'Play', () => this.run(() => this.open(w))));
    li.append(button('secondary-btn', 'Export', () => this.run(() => exportWorld(this.store, this.session, w))));
    if (!current) li.append(button('secondary-btn danger', 'Delete', () => this.run(() => this.delete(w))));
    return li;
  }

  /** Runs a button's task, showing what went wrong if it fails. */
  private run(task: () => Promise<void>): void {
    task().catch((err: unknown) => this.say(message(err)));
  }

  private async open(meta: WorldMeta): Promise<void> {
    if (this.pick) return this.pick(meta);
    this.say('Saving...');
    return switchTo(this.store, this.session, meta);
  }

  /** Adds a world from a file, with the map it carries. */
  private async import(file: File): Promise<void> {
    const fail = (why: string) => new Error(`Couldn't import ${file.name}: ${why}`);
    const bytes = await unpack(new Uint8Array(await file.arrayBuffer())).catch(() => {
      throw fail('This is not a TekBloom world file.');
    });
    const name = file.name.replace(/\.ocworld$/i, '') || 'Imported world';
    try {
      await importWorld(this.store, bytes, name);
    } catch (err) {
      throw fail(message(err));
    }
    await this.refresh();
    this.say(`Imported "${name}".`);
  }

  private async delete(w: WorldMeta): Promise<void> {
    if (!confirm(`Delete "${w.name}" for good? Export it first if you might want it back.`)) return;
    await this.store.delete(w.id);
    await this.refresh();
  }
}

/** "creative · seed 1337 · 12 min played · 25 Sep 2026, 14:03" (the time it was last saved or opened). */
function describe(w: WorldMeta): string {
  const when = new Date(w.updated).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  const what = w.tutorial ? '' : `${w.creative ? 'creative · ' : ''}seed ${w.seed} · `;
  return `${what}${w.slot === null ? 'new' : `${duration(w.playTime)} played`} · ${when}`;
}

function duration(seconds: number): string {
  const min = Math.floor(seconds / 60);
  if (min < 1) return 'under a minute';
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`;
}

/** A seed from the form: a whole number as typed, other text hashed (FNV-1a), blank random. */
function parseSeed(text: string): number {
  const t = text.trim();
  if (!t) return crypto.getRandomValues(new Uint32Array(1))[0];
  if (/^\d{1,10}$/.test(t) && Number(t) <= 0xffffffff) return Number(t);
  let hash = 0x811c9dc5;
  for (const c of t) hash = Math.imul(hash ^ c.codePointAt(0)!, 0x01000193) >>> 0;
  return hash;
}
