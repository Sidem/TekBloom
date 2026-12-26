// What happens around the frames, for the diagnostic file: long browser tasks with the script or page layout behind them,
// the processor's load, the tab going to the background, resizes, a lost graphics context and errors. `watchBrowser` hands
// each to `log`; a browser without one of the observers just leaves it out. Addresses are cut to a file name, so nothing
// from the address bar (a co-op code) gets in. To watch something more: a listener here, a line in `scripts/diag.mjs`.

export interface DiagEvent {
  /** `performance.now()` time it began. */
  at: number;
  kind: string;
  /** How long it took or blocked the page, where that means something. */
  ms?: number;
  [detail: string]: unknown;
}

/** A script inside a long animation frame (Chrome's Long Animation Frames API; not in TypeScript's DOM types). */
interface FrameScript {
  invoker: string;
  sourceURL: string;
  sourceFunctionName: string;
  duration: number;
  forcedStyleAndLayoutDuration: number;
}

interface LongFrame extends PerformanceEntry {
  blockingDuration: number;
  styleAndLayoutStart: number;
  scripts: FrameScript[];
}

interface PressureRecord {
  state: string;
  time: number;
}

type PressureObserverType = new (fn: (records: PressureRecord[]) => void) => { observe(source: 'cpu', options: { sampleInterval: number }): Promise<void> };

const MAX_TEXT = 200;
const PRESSURE_EVERY_MS = 2000;

const round = (v: number) => Math.round(v * 10) / 10;

/** Text without any address in it: each is cut to its file name. */
export function withoutAddresses(text: string): string {
  return text.replace(/\b(?:[a-z][\w+.-]*:\/\/|blob:)\S+/gi, (url) => fileName(url)).slice(0, MAX_TEXT);
}

function fileName(url: string): string {
  return url.split(/[?#]/)[0].split('/').pop() || '(page)';
}

export function watchBrowser(canvas: HTMLCanvasElement, log: (event: DiagEvent) => void): void {
  const now = (kind: string, detail: object = {}) => log({ at: round(performance.now()), kind, ...detail });
  document.addEventListener('visibilitychange', () => now(document.hidden ? 'tab hidden' : 'tab shown'));
  window.addEventListener('blur', () => now('window left'));
  window.addEventListener('focus', () => now('window back'));
  window.addEventListener('resize', () => now('resize', { size: [window.innerWidth, window.innerHeight], ratio: window.devicePixelRatio }));
  canvas.addEventListener('webglcontextlost', () => now('graphics lost'));
  window.addEventListener('error', (e) => now('error', { text: withoutAddresses(e.message || 'something failed to load') }));
  window.addEventListener('unhandledrejection', (e) => now('error', { text: withoutAddresses(String(e.reason)) }));
  watchLongFrames(log);
  watchPressure(log);
}

/** Chrome names the scripts of a long frame; other browsers at best say that a task was long. */
function watchLongFrames(log: (event: DiagEvent) => void): void {
  const types = typeof PerformanceObserver === 'undefined' ? [] : PerformanceObserver.supportedEntryTypes ?? [];
  if (types.includes('long-animation-frame')) {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as LongFrame[]) {
        const scripts = [...e.scripts].sort((a, b) => b.duration - a.duration).slice(0, 3);
        log({
          at: round(e.startTime),
          kind: 'long frame',
          ms: round(e.duration),
          blocking: round(e.blockingDuration),
          layout: e.styleAndLayoutStart > 0 ? round(e.startTime + e.duration - e.styleAndLayoutStart) : 0,
          scripts: scripts.map((s) => ({
            by: withoutAddresses(s.invoker),
            file: fileName(s.sourceURL),
            fn: s.sourceFunctionName,
            ms: round(s.duration),
            forcedLayout: round(s.forcedStyleAndLayoutDuration),
          })),
        });
      }
    }).observe({ type: 'long-animation-frame' });
  } else if (types.includes('longtask')) {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) log({ at: round(e.startTime), kind: 'long task', ms: round(e.duration) });
    }).observe({ type: 'longtask' });
  }
}

/** The whole computer's processor load, in Chrome's four steps ('nominal' to 'critical'); logged when it changes. */
function watchPressure(log: (event: DiagEvent) => void): void {
  const Observer = (globalThis as { PressureObserver?: PressureObserverType }).PressureObserver;
  if (!Observer) return;
  let last = '';
  const observer = new Observer((records) => {
    const { state, time } = records[records.length - 1];
    if (state !== last) log({ at: round(time), kind: 'processor load', state });
    last = state;
  });
  observer.observe('cpu', { sampleInterval: PRESSURE_EVERY_MS }).catch(() => {}); // refused in some embeds
}
