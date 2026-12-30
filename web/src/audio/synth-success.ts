// Synthesised sounds for something solved (ui/success.ts): `taskDone`, one bell per task that climbs a scale; `solved`, a
// room or a puzzle: a confetti pop, a quick run up and a warm chord; `triumph`, the last of its set: a short fanfare in
// three chords. Bells come from synth-chime.ts; `horn` is a soft brass note that gives the chords their body.

import { normalize, type HitMods } from './synth';
import { bell } from './synth-chime';

/** The climb of the task bells, in semitones over C5: a major pentatonic, so any two of them sound well together. */
export const TASK_STEPS = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28];
const C5 = 523.25;

const note = (semitones: number): number => C5 * 2 ** (semitones / 12);

/** Adds a soft brass note: harmonics that open up in the first moments, held for `hold` seconds. */
function horn(out: Float32Array, sr: number, start: number, freq: number, amp: number, hold: number): void {
  const from = Math.floor(start * sr);
  const to = Math.min(out.length, from + Math.ceil((hold + 0.6) * sr));
  const bend = (t: number) => 0.001 * Math.sin(2 * Math.PI * 5 * t) * Math.min(1, t);
  let sway = 0;
  let drift = 0;
  for (let i = from; i < to; i++) {
    const t = (i - from) / sr;
    const env = Math.min(1, t / 0.035) * (t < hold ? 1 - (0.3 * t) / hold : 0.7 * Math.exp((hold - t) / 0.13));
    const open = Math.min(1, 0.25 + t / 0.12);
    // A slow vibrato, worked out anew every 32 samples.
    if ((i - from) % 32 === 0) {
      const later = t + 32 / sr;
      sway = bend(t);
      drift = (bend(later) - sway) / 32;
    }
    const wave = 2 * Math.PI * freq * (t + sway);
    sway += drift;
    // Each harmonic from the two below it, instead of a sine each.
    const twice = 2 * Math.cos(wave);
    let below = 0;
    let sine = Math.sin(wave);
    let level = 1;
    let s = 0;
    for (let k = 1; k <= 7; k++) {
      s += (sine / k) * level;
      level *= open;
      const next = twice * sine - below;
      below = sine;
      sine = next;
    }
    out[i] += amp * env * s * 0.5;
  }
}

/** Adds the pop of a confetti cannon: a short puff of air over a low thump. */
function pop(out: Float32Array, sr: number, rand: () => number, start: number, amp: number): void {
  const from = Math.floor(start * sr);
  let low = 0;
  for (let i = from; i < Math.min(out.length, from + 0.22 * sr); i++) {
    const t = (i - from) / sr;
    low += (rand() * 2 - 1 - low) * 0.45;
    out[i] += amp * (low * Math.exp(-t / 0.028) + 0.8 * Math.sin(2 * Math.PI * (70 + 150 * Math.exp(-t / 0.02)) * t) * Math.exp(-t / 0.05));
  }
}

const silence = (sr: number, mods: HitMods, seconds: number) => new Float32Array(Math.ceil(sr * seconds * mods.length));

/** Task `step` of a set: a bell on its step of the scale, answered softly a fifth above. */
export function taskDone(sr: number, mods: HitMods, step: number): Float32Array {
  const out = silence(sr, mods, 1.1);
  const freq = note(TASK_STEPS[step] ?? 0) * mods.pitch;
  bell(out, sr, 0, freq, 0.7, 0.3 * mods.length);
  bell(out, sr, 0.075, freq * 1.5, 0.32, 0.34 * mods.length);
  return normalize(out, 0.8);
}

/** A room or puzzle solved. */
export function solved(sr: number, rand: () => number, mods: HitMods): Float32Array {
  const out = silence(sr, mods, 3.2);
  pop(out, sr, rand, 0, 0.9);
  pop(out, sr, rand, 0.09, 0.6);
  [-5, 0, 4, 7].forEach((n, i) => bell(out, sr, 0.05 + i * 0.075, note(n) * mods.pitch, 0.5, 0.3));
  const land = 0.36;
  for (const [n, amp] of [[-24, 0.34], [-12, 0.26], [-5, 0.2], [0, 0.22], [4, 0.2]]) horn(out, sr, land, note(n) * mods.pitch, amp, 0.75 * mods.length);
  for (const [n, amp] of [[12, 0.75], [16, 0.4], [19, 0.35]]) bell(out, sr, land, note(n) * mods.pitch, amp, 1.0 * mods.length);
  [24, 28, 31, 36].forEach((n, i) => bell(out, sr, land + 0.16 + i * 0.07, note(n) * mods.pitch, 0.16 - i * 0.02, 0.5));
  return normalize(out, 0.88);
}

/** The last of its set solved: IV, V and a long I, horns below and bells on top. */
export function triumph(sr: number, rand: () => number, mods: HitMods): Float32Array {
  const out = silence(sr, mods, 5.4);
  const chords: [number, number, number[]][] = [
    [0.05, 0.3, [-19, -7, 0, 5, 9]],
    [0.45, 0.3, [-17, -5, 2, 7, 11]],
    [0.85, 1.7, [-24, -12, 0, 4, 7, 12]],
  ];
  for (const [at, hold, notes] of chords) {
    pop(out, sr, rand, at, 0.6);
    notes.forEach((n, i) => horn(out, sr, at, note(n) * mods.pitch, i === 0 ? 0.4 : 0.24, hold * mods.length));
    bell(out, sr, at, note(notes[notes.length - 1] + 12) * mods.pitch, 0.5, 0.6);
  }
  [12, 16, 19, 24, 28, 31, 36].forEach((n, i) => bell(out, sr, 1.05 + i * 0.085, note(n) * mods.pitch, 0.34 - i * 0.03, 0.9));
  pop(out, sr, rand, 1.55, 0.5);
  return normalize(out, 0.9);
}
