// Entry point: from an empty page to a world being played. Starts the downloads (assets.ts), shows the title screen
// (ui/title.ts) unless the address asks for a world straight away (save/launch.ts), opens the picked world or joins a co-op
// game (net/session.ts) behind the loading screen (ui/loader.ts), and hands it to `play` (main.ts). No world exists before
// one is picked. A world that won't open leads back to the title screen with the reason.

import './base.css';
import { downloadedShare, loadAssets } from './assets';
import { play } from './main';
import type { Coop } from './net/coop';
import { startCoop } from './net/session';
import { continueWorld } from './save/latest';
import { type Launch, readLaunch } from './save/launch';
import { hasSavedWorlds, isPagesHost, ITCH_URL, pagesAction } from './save/pages-redirect';
import { firstWorld, message, openWorld, type Opened, soloUrl } from './save/session';
import { type WorldMeta, WorldStore } from './save/store';
import { makeShell } from './shell';
import { Title } from './ui/title';
import { inPhoneFrame, isTouchDevice } from './ui/touch-device';

async function start(params: URLSearchParams, initialStore?: WorldStore | null, pagesMoved = false): Promise<void> {
  const shell = await makeShell(params, initialStore, pagesMoved);
  const { loader, menu, store, quality, phone } = shell;
  const layers = textureLayers();
  if (!layers) return loader.fail('This browser can\'t draw the game: it needs WebGL2. Turn on hardware acceleration, or try another browser.');

  const launch = readLaunch(params);
  for (const name of launch.spent) params.delete(name);
  if (launch.spent.length) keepAddress(params);
  const loading = loadAssets();
  loading.catch(() => {}); // reported below, once someone waits for it
  if (phone?.test && store && (await phone.test.fetchWorld(store, loading))) return;

  const title = new Title(store, menu, pagesMoved, () => loading);
  let direct = launch.direct, notice = '';
  for (;;) {
    let world: WorldMeta | null = null, newcomer = false;
    if (!direct) {
      loader.hide();
      ({ world, newcomer } = await title.choose(notice));
    }
    const joining = params.has('join');
    try {
      // Joining needs no world of this player's.
      if (!joining) world ??= await asked(store, launch);
      loader.set('download', downloadedShare()); // what came in behind the title screen
      loader.show(world?.name ?? 'Joining the game', { keys: newcomer, overTitle: !direct, cancel: joining ? () => location.assign(soloUrl()) : undefined });
    } catch (err) {
      [direct, notice] = [false, message(err)];
      continue;
    }

    loader.say('Downloading');
    const poll = window.setInterval(() => loader.set('download', downloadedShare()), 100);
    const assets = await loading.catch((err: unknown) => {
      console.error(err);
      return null;
    });
    window.clearInterval(poll);
    if (!assets) return loader.fail('The game didn\'t download. Check your connection and try again.');
    loader.set('download', 1);

    loader.say(joining ? 'Joining' : 'Opening');
    await loader.painted();
    let opened: Opened, coop: Coop | null;
    try {
      const radius = quality.settings.radius;
      ({ opened, coop } = await startCoop(params, radius, () => openWorld(store, world!, radius)));
    } catch (err) {
      // The world can't be loaded, or joining failed: offer the others.
      for (const name of ['host', 'join', 'relay']) params.delete(name);
      keepAddress(params);
      [direct, notice] = [false, message(err)];
      continue;
    }
    if (opened.game.texture_layers() > layers) return loader.fail("This device's graphics chip is too small for the game, so it can't run here.");
    loader.set('open', 0.05);
    await loader.painted();
    return play(shell, assets, opened, coop, () => title.remove());
  }
}

/** The world the address asks for: a new one of a seed, the one named, or the latest. */
async function asked(store: WorldStore | null, { seed, world }: Launch): Promise<WorldMeta> {
  if (!store || seed !== null) return firstWorld(store, seed);
  if (world === null) return continueWorld(await store.list()) ?? firstWorld(store, null);
  const found = await store.get(world);
  if (!found) throw new Error("That world isn't in this browser any more.");
  return found;
}

function keepAddress(params: URLSearchParams): void {
  history.replaceState(null, '', params.size ? `?${params}` : location.pathname);
}

/** How many pictures one WebGL2 texture can hold here: 0 without WebGL2, and on a few old phones fewer than the game needs. */
function textureLayers(): number {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return 0;
  const layers = gl.getParameter(gl.MAX_ARRAY_TEXTURE_LAYERS) as number;
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return layers;
}

/** Checks the legacy GitHub Pages redirect before downloading assets, and gives a phone the page around its game. */
async function boot(): Promise<void> {
  const params = new URLSearchParams(location.search);
  let initialStore: WorldStore | null | undefined;
  let pagesMoved = false;
  if (isPagesHost(location.hostname) && !(import.meta.env.DEV && params.has('preview'))) {
    initialStore = await WorldStore.open().catch(() => null);
    const worlds = initialStore ? await initialStore.list().catch(() => []) : [];
    const action = pagesAction(location.hostname, params, hasSavedWorlds(worlds));
    if (action === 'redirect') {
      const text = document.getElementById('ld-text');
      if (text) text.textContent = 'Redirecting to itch.io...';
      location.replace(ITCH_URL);
      return;
    }
    pagesMoved = action === 'migrate';
  }
  // `?touch`: the phone test, on any device.
  if ((isTouchDevice() || params.has('touch')) && !inPhoneFrame()) return (await import('./phone/frame')).startOnPhone();
  await start(params, initialStore, pagesMoved);
}

boot().catch((err: unknown) => {
  console.error(err);
  const loader = document.getElementById('loader')!;
  loader.className = 'failed';
  document.getElementById('ld-text')!.textContent = `The game couldn't start: ${message(err)}`;
});
