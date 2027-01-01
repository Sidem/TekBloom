// The page around the game on a phone: the game runs in a frame laid out wider than the phone (screen.ts says how wide) and
// shrunk to fit, so panels made for a monitor have room and every button keeps the size it was given. start.ts shows this
// instead of the game when a phone's page isn't in that frame yet. An upright phone is asked to turn; a tap turns the picture
// instead where the browser can't turn the screen (iPhones, or a phone whose rotation is locked).
// Inside another site an iPhone forgets the game's storage when the browser closes, so there it offers its own tab first.

import './frame.css';
import { button, h } from '../ui/dom';
import { embedded, isApple } from '../ui/touch-device';
import { fillScreen, layoutWidth, noPageGestures } from './screen';

/** How long a browser may take to turn the screen before the picture is turned instead. */
const TURN_MS = 600;

export function startOnPhone(): void {
  document.querySelector('meta[name=viewport]')?.setAttribute('content', 'width=device-width, initial-scale=1, user-scalable=no');
  noPageGestures();
  if (isApple() && embedded()) offerTab();
  else frameGame();
}

function offerTab(): void {
  const box = h('div', 'phone-tab'), open = h('a', 'phone-tab-open', 'Play');
  Object.assign(open, { href: location.href, target: '_blank', rel: 'noopener' });
  box.append(
    h('h1', '', 'TekBloom'),
    open,
    h('p', '', 'Opens in its own tab, where your worlds are saved.'),
    button('secondary-btn', 'Play here without lasting saves', frameGame),
  );
  document.body.replaceChildren(box);
}

function frameGame(): void {
  const game = h('iframe', 'phone-frame'), turn = h('div', 'phone-turn');
  game.allow = 'fullscreen; autoplay; clipboard-read; clipboard-write; web-share';
  turn.append(h('div', 'phone-turn-icon'), h('p', '', 'Tap, or turn your phone sideways'));
  document.body.replaceChildren(game, turn);

  const upright = () => innerHeight > innerWidth;
  let turned = false, fitted = '';
  const fit = () => {
    const long = Math.max(innerWidth, innerHeight), short = Math.min(innerWidth, innerHeight), rotate = upright() && turned;
    turn.classList.toggle('hidden', !upright() || turned);
    if (fitted && upright() && !turned) return; // covered, and the game keeps its size
    const key = `${long}x${short}${rotate}`;
    if (fitted === key) return;
    fitted = key;
    const width = layoutWidth(long), scale = long / width;
    const transform = `${rotate ? `translateX(${short}px) rotate(90deg) ` : ''}scale(${scale})`;
    Object.assign(game.style, { width: `${width}px`, height: `${Math.ceil(short / scale)}px`, transform });
  };
  turn.addEventListener('click', () => {
    void fillScreen(window);
    setTimeout(() => {
      turned = upright();
      fit();
    }, TURN_MS);
  });
  fit();
  window.addEventListener('resize', fit);
  game.src = location.href;
}
