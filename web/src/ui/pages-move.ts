// Legacy GitHub Pages migration banner: shown only to returning players on `sidem.github.io` who still have
// saved worlds (save/pages-redirect.ts). Lets them export every world in one click and jump to itch.io to
// import them, without blocking access to their existing worlds.

import './pages-move.css';
import { exportAll } from '../save/export';
import { exportSummary, ITCH_URL } from '../save/pages-redirect';
import { message, type Session } from '../save/session';
import type { WorldStore } from '../save/store';
import { button, h } from './dom';

export interface PagesMoveParts {
  store: WorldStore | null;
  session: Session | null;
  /** Waits for the wasm engine before exporting (needed on the title screen while assets still download). */
  ready?: () => Promise<unknown>;
}

/** Builds a migration card for the title screen or Worlds page. */
export function pagesMoveBanner({ store, session, ready }: PagesMoveParts): HTMLElement {
  const box = h('div', 'pages-move');
  const status = h('p', 'pages-move-status');
  const actions = h('div', 'pages-move-actions');
  if (store) {
    const go = button('secondary-btn active', 'Export all worlds', () => {
      go.disabled = true;
      go.textContent = 'Exporting...';
      status.textContent = '';
      Promise.resolve(ready?.())
        .then(() => exportAll(store, session))
        .then((n) => (status.textContent = exportSummary(n)))
        .catch((err: unknown) => (status.textContent = message(err)))
        .finally(() => {
          go.disabled = false;
          go.textContent = 'Export all worlds';
        });
    });
    actions.append(go);
  }
  const link = h('a', 'secondary-btn pages-move-link', 'Open itch.io');
  [link.href, link.target, link.rel] = [ITCH_URL, '_blank', 'noopener'];
  actions.append(link);

  box.append(
    h('strong', '', 'TekBloom has moved to itch.io'),
    h('p', 'pages-move-body', 'Export your worlds below, then import them under Worlds on itch.io.'),
    actions,
    status,
  );
  return box;
}
