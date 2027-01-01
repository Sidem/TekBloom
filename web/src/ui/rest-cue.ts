// Rest in bed on screen (REST, the engine's `rest_state`). Three parts:
// - A moon pill at the top of the left HUD column: a dim moon with the use key where the player could lie down (a town
//   house, empty-handed: a bed shows its own key in the block card), one bed per player, filled when they lie down and
//   lit when they look up, and the speed (e.g. 24×) once the world runs faster.
// - In bed: the one thing to do, "Look up to fast-forward to morning", with an arrow that points there; it goes when
//   the player looks up (in co-op it then says who the night still waits for).
// - While the night runs: a soft halo round the view and stars wheeling through it, as strong as the world is fast, and
//   the clock. The halo eases in and out, so the morning opens gently. "Reduce motion" keeps the halo and stills the stars.
// Words stay few (the "show, don't write" rule). Look: `rest-cue.css`.

import './rest-cue.css';
import type { Game } from '../wasm/engine.js';
import { h } from './dom';
import { keyLabels } from './keyboard-layout';

const SVG = 'http://www.w3.org/2000/svg';
const MOON = '<path d="M11 2a6.5 6.5 0 1 0 5 10.6A7 7 0 0 1 11 2z" />';
const BED = '<path d="M1 9V3M1 7h14v3M15 10V7M3 7V5.5h3V7" />';
const UP = '<path d="M12 20V5M5 11l7-7 7 7" />';
/** The speed at which the halo and the stars are at their strongest. */
const FULL_SPEED = 24;
/** Degrees the stars turn in a second at the strongest. */
const STAR_TURN = 26;

export class RestCue {
  private readonly el = h('div', 'hidden');
  private readonly halo = h('div');
  private readonly stars = svg(starArcs(), '-100 -100 200 200');
  private readonly ask = h('div', 'hidden');
  private readonly askText = h('span');
  private readonly clock = h('span', 'clock');
  private readonly beds = h('span', 'beds');
  private readonly label = h('span', 'speed');
  private last = '';
  private glow = 0;
  private turn = 0;
  private time = performance.now();

  constructor(private readonly game: Game) {
    this.el.id = 'rest-cue';
    this.halo.id = 'rest-halo';
    this.ask.id = 'rest-ask';
    this.stars.classList.add('stars');
    this.halo.append(this.stars, h('div', 'ring'), this.clock);
    this.ask.append(svg(UP, '0 0 24 24'), this.askText);
    this.el.append(svg(MOON, '0 0 18 16'), this.beds, this.label);
    document.getElementById('hud')!.append(this.halo, this.ask);
    document.getElementById('hud-left')!.append(this.el);
  }

  /** Once a frame: follows the engine's rest state. */
  update(): void {
    const [lying, down, players, speed, canLie, pace, gazing, up] = this.game.rest_state();
    this.drawSky(lying ? speed : 1);
    const key = `${lying} ${down} ${players} ${speed} ${canLie} ${pace} ${gazing} ${up}`;
    if (key === this.last) return;
    this.last = key;
    const fast = speed > 1 && down > 0;
    this.el.classList.toggle('hidden', !lying && down === 0 && !canLie);
    this.el.classList.toggle('on', fast);
    this.label.textContent = fast ? `${speed}×` : lying || down > 0 ? '' : (keyLabels.words['Right mouse'] ?? 'RMB');
    this.label.classList.toggle('key', !fast && !lying && down === 0);
    // The beds fill from the left; the ones whose player looks up already are lit.
    this.beds.replaceChildren(...(players < 2 ? [] : Array.from({ length: players }, (_, i) => bed(i < down, i < up))));
    this.el.title = fast
      ? `The night runs ${speed}× as fast (this computer keeps up with ${pace}×). Look down to slow it, move to get up.`
      : lying || down > 0
        ? `${down} of ${players} in bed, ${up} looking up. The night runs fast once everyone looks up.`
        : 'Right-click with an empty hand to lie down in this house.';
    const waiting = lying === 1 && !fast && (!gazing || players > 1);
    this.ask.classList.toggle('hidden', !waiting);
    this.ask.classList.toggle('done', gazing === 1);
    this.askText.textContent = gazing ? `Waiting for the others: ${up} / ${players}` : 'Look up to fast-forward to morning';
  }

  /** The halo and the wheeling stars for a world `speed` times as fast, eased from frame to frame. */
  private drawSky(speed: number): void {
    const now = performance.now(), dt = Math.min(0.1, (now - this.time) / 1000);
    this.time = now;
    const want = speed > 1 ? Math.min(1, 0.35 + (0.65 * speed) / FULL_SPEED) : 0;
    if (want === 0 && this.glow === 0) return;
    // In at once, out slowly: the morning light comes up through the last of it.
    this.glow += (want - this.glow) * Math.min(1, dt * (want > this.glow ? 4 : 1.6));
    if (want === 0 && this.glow < 0.01) this.glow = 0;
    this.halo.classList.toggle('on', this.glow > 0);
    this.halo.style.setProperty('--glow', this.glow.toFixed(3));
    this.turn = (this.turn + dt * STAR_TURN * this.glow) % 360;
    this.stars.style.transform = `rotate(${this.turn.toFixed(2)}deg)`;
    const minutes = Math.floor(this.game.time_of_day() * 144) * 10;
    const text = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
    if (this.clock.textContent !== text) this.clock.textContent = text;
  }
}

/** Star trails round the middle: short arcs, brighter and longer further out (the same ones every night). */
function starArcs(): string {
  let seed = 7, out = '';
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 90; i++) {
    const r = 34 + 64 * Math.sqrt(rand()), a = rand() * Math.PI * 2, b = a + 0.1 + rand() * 0.28;
    const at = (t: number) => `${(Math.cos(t) * r).toFixed(1)} ${(Math.sin(t) * r).toFixed(1)}`;
    const alpha = (0.25 + rand() * 0.6).toFixed(2);
    out += `<path d="M${at(a)}A${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${at(b)}" stroke-opacity="${alpha}" />`;
  }
  return out;
}

function bed(filled: boolean, lit: boolean): SVGElement {
  const el = svg(BED, '0 0 16 11');
  el.classList.toggle('filled', filled);
  el.classList.toggle('lit', lit);
  return el;
}

function svg(inner: string, viewBox: string): SVGElement {
  const el = document.createElementNS(SVG, 'svg');
  el.setAttribute('viewBox', viewBox);
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = inner;
  return el;
}
