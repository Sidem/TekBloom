// Synthesised Codex chimes (ui/codex-toast.ts): `discover` for a new element and `achieve` for an achievement. Each
// note is a struck glass bell: a sine with a few inharmonic partials that fade faster than the fundamental, a soft
// attack and a long ring, plus a slightly detuned twin that beats slowly so the tail shimmers instead of buzzing.

import { normalize, type HitMods } from './synth';

/** Bell partials as (frequency multiple, level); the upper ones die away first. */
const PARTIALS: readonly (readonly [number, number])[] = [
  [1, 1],
  [1.003, 0.45],
  [2, 0.3],
  [2.76, 0.18],
  [5.4, 0.06],
];

/** Adds one bell note into `out`, starting `start` seconds in. Each partial is a fading sine drawn by its recurrence (each
 * sample from the two before it), many times faster than a sine and an exponential per sample: warming up the sounds
 * (sound.ts) must not stall a frame. */
export function bell(out: Float32Array, sr: number, start: number, freq: number, amp: number, decay: number): void {
  const from = Math.floor(start * sr);
  // It is over once it has faded to a ten-thousandth.
  const count = Math.min(out.length - from, Math.ceil(Math.max(0.05, decay * Math.log(1e4)) * sr));
  const attack = 0.005 * sr;
  for (const [m, a] of PARTIALS) {
    const fade = Math.exp(-(m >= 2 ? 1 / decay + 1 / (decay * 0.3) : 1 / decay) / sr);
    const step = (2 * Math.PI * freq * m) / sr;
    const [one, two] = [2 * fade * Math.cos(step), -fade * fade];
    let last = 0;
    let s = amp * a * fade * Math.sin(step);
    for (let i = 1; i < count; i++) {
      out[from + i] += i < attack ? (s * i) / attack : s;
      const next = one * s + two * last;
      last = s;
      s = next;
    }
  }
}

/** Renders `notes` as (start s, frequency Hz, level, ring s) bells into a buffer `len` seconds long. */
function render(sr: number, mods: HitMods, len: number, notes: readonly (readonly number[])[]): Float32Array {
  const out = new Float32Array(Math.ceil(sr * len * mods.length));
  for (const [start, freq, amp, ring] of notes) bell(out, sr, start, freq * mods.pitch, amp, ring * mods.length);
  return normalize(out, 0.85);
}

/** A new element: two bright notes rising a fifth (E6, then B6), ringing out. */
export function discover(sr: number, mods: HitMods): Float32Array {
  return render(sr, mods, 1.7, [
    [0, 1318.5, 0.7, 0.42],
    [0.11, 1975.5, 0.55, 0.62],
  ]);
}

/** An achievement: a quick rising C major arpeggio landing on a ringing C6 chord, a sparkle on top. */
export function achieve(sr: number, mods: HitMods): Float32Array {
  return render(sr, mods, 2.6, [
    [0, 523.25, 0.5, 0.35],
    [0.085, 659.25, 0.5, 0.35],
    [0.17, 783.99, 0.55, 0.4],
    [0.28, 1046.5, 0.75, 1.1],
    [0.28, 1318.5, 0.32, 0.95],
    [0.28, 1567.98, 0.28, 0.85],
    [0.4, 2093, 0.22, 0.6],
    [0.52, 3136, 0.1, 0.35],
  ]);
}
