// What kind of page and device this is: `isTouchDevice` (a mobile user agent, or a touch screen as the main input, so touch
// laptops still play with a mouse) makes start.ts load the touch controls (phone/phone.ts). On a phone the game runs in a
// frame of its own page (phone/frame.ts): `outerPage` is the window around it, which has the screen and the address bar.

export function isTouchDevice(): boolean {
  const nav = navigator as Navigator & { userAgentData?: { mobile?: boolean } };
  if (nav.userAgentData?.mobile) return true;
  if (/Android|Mobile|Silk|Kindle/i.test(nav.userAgent) || isApple()) return true;
  // The main pointer is a finger and nothing hovers: a tablet or phone in desktop mode.
  return matchMedia('(pointer: coarse) and (hover: none)').matches;
}

/** An iPhone or iPad, where every browser is Safari underneath. */
export function isApple(): boolean {
  // iPadOS reports a Mac; a Mac with a touch screen is an iPad.
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
}

/** Whether this is the game inside the frame that phone/frame.ts made. A frame of another site (itch.io) has no readable
 *  `frameElement`. */
export function inPhoneFrame(): boolean {
  return window.frameElement?.classList.contains('phone-frame') ?? false;
}

export function outerPage(): Window {
  return inPhoneFrame() ? window.parent : window;
}

/** Whether another site shows the game inside its own page. */
export function embedded(): boolean {
  return window.top !== outerPage();
}
