// What the page has before any world and keeps while one is played: the menu, the loading screen, the sound system, and the
// settings that belong to the browser, with their panels on the menu's pages. start.ts builds it once; the title screen and
// the game (main.ts) share it. A setting that works without a world gets its panel here, one that needs `game` in main.ts.

import { SoundSystem } from './audio/sound';
import { ComfortStore } from './comfort/settings';
import { DEFAULT_RADIUS, DEFAULTS, PHONE, QualityStore } from './render/quality';
import { SkyStore } from './render/sky/settings';
import { WorldStore } from './save/store';
import { ComfortPanel } from './ui/comfort';
import { FeedbackPanel } from './ui/feedback';
import { Loader } from './ui/loader';
import { Menu } from './ui/menu';
import { QualityPanel } from './ui/quality';
import { SkyPanel } from './ui/sky';
import { SoundPanel } from './ui/sound-panel';
import { inPhoneFrame } from './ui/touch-device';

export type Shell = Awaited<ReturnType<typeof makeShell>>;

export async function makeShell(params: URLSearchParams, initialStore?: WorldStore | null, pagesMoved = false) {
  const loader = new Loader();
  const menu = new Menu();
  // A development review world (`?preview`) uses the real controls without reading or overwriting saved worlds.
  const preview = import.meta.env.DEV && params.has('preview');
  const store = preview ? null : initialStore !== undefined ? initialStore : await WorldStore.open().catch(() => null);
  const rd = Number.parseInt(params.get('rd') ?? '', 10);
  // Touch controls, fetched only on a phone or tablet.
  const phone = inPhoneFrame() ? await (await import('./phone/phone')).openPhone(params) : null;
  const quality = new QualityStore(params.has('rd') ? Math.min(24, Math.max(2, Number.isFinite(rd) ? rd : DEFAULT_RADIUS)) : null, phone ? PHONE : DEFAULTS, !phone?.test);
  const comfort = new ComfortStore(), sky = new SkyStore(), sound = new SoundSystem();

  const comfortPanel = new ComfortPanel(comfort), qualityPanel = new QualityPanel(quality);
  const feedback = new FeedbackPanel({
    openFeedback: () => {
      if (document.getElementById('title')) return menu.openAtTitle('feedback');
      if (document.pointerLockElement) {
        document.addEventListener('pointerlockchange', () => menu.show('feedback'), { once: true });
        document.exitPointerLock();
      }
      menu.el.classList.remove('hidden');
      menu.show('feedback');
    },
    hideForPick: () => {
      if (document.getElementById('title')) menu.closeAtTitle();
      else menu.el.classList.add('hidden');
    },
    isMenuOpen: () => menu.isOpen,
  });
  menu.onFeedback = () => feedback.onOpen();
  const fill = (id: string, el: HTMLElement) => document.getElementById(id)!.append(el);
  fill('menu-camera', comfortPanel.view);
  fill('comfort', comfortPanel.screen);
  fill('sky-settings', new SkyPanel(sky).el);
  fill('quality-settings', qualityPanel.el);
  fill('quality-suggestion', qualityPanel.suggestion);
  fill('sound-panel', new SoundPanel(sound).el);
  fill('feedback-panel', feedback.el);
  return { params, loader, menu, preview, store, pagesMoved, phone, quality, qualityPanel, comfort, sky, sound, feedback };
}
