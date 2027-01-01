// The phone's screen: landscape, and wide enough for the game's panels. They are made for about 1280 by 720, so the game runs
// in a frame wider than the phone (`layoutWidth`), which frame.ts shrinks to fit. A wider `viewport` would do the same, but
// Chrome ignores it in fullscreen. Here is what the game's own page needs: fullscreen on a tap, and the address bar kept
// right, so a reload opens the same world.

import { outerPage } from '../ui/touch-device.ts';

/** How much smaller than the phone's own size things are drawn. Smaller fits more but makes text hard to read. */
const SHRINK = 0.78;
/** Wide enough for every panel; larger screens (tablets) keep their own width. */
const WIDE_ENOUGH = 1144;

/** The game's width in CSS pixels on a screen whose long side has `long` of them. */
export function layoutWidth(long: number): number {
  return Math.max(long, Math.min(WIDE_ENOUGH, Math.round(long / SHRINK)));
}

/** Browsers turn the screen only for a fullscreen page and only after a tap, so every tap asks for both while missing. */
export function fillOnTap(): void {
  document.addEventListener('click', () => void fillScreen(outerPage()), true);
}

/** Puts this page's address, which the game changes, on the page around it. */
export function shareAddress(): void {
  const outer = outerPage();
  if (outer !== window) outer.history.replaceState(null, '', location.href);
}

/** Takes the browser's own gestures away: Safari zooms a page with two fingers whatever its `viewport` says, and a finger held
 *  down opens a menu (right-click's event), which also takes the finger from the game. Text that can be selected keeps it. */
export function noPageGestures(): void {
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  window.addEventListener('contextmenu', (e) => {
    const el = e.target as Element;
    if (!el.matches('input, textarea') && getComputedStyle(el).userSelect !== 'text') e.preventDefault();
  }, true);
}

export async function fillScreen(page: Window): Promise<void> {
  const typing = document.activeElement?.matches('input, textarea, select');
  if (page.document.fullscreenElement || typing) return;
  try {
    await page.document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    // TypeScript's DOM types leave `lock` out.
    await (page.screen.orientation as ScreenOrientation & { lock(to: string): Promise<void> }).lock('landscape');
  } catch {
    // Not allowed here (iPhones): frame.ts turns the picture, or the player the phone.
  }
}
