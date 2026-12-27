// The computer and the browser, for the diagnostic file: `machineFacts` (system, screen, power, storage), `graphicsFacts`
// (the card, its limits, and which cards the computer has, so a laptop running on its slow one shows) and `speedTest`, a
// fixed piece of work timed before and after a recording: a slower second run means the computer throttles when it is hot.
// Every fact is optional: browsers differ, and one that is missing or refuses is left out. Nothing here names the player.

import { probeGpu } from '../render/gpu-probe';

const ASK_MS = 2000;
const LIMITS = ['MAX_TEXTURE_SIZE', 'MAX_ARRAY_TEXTURE_LAYERS', 'MAX_3D_TEXTURE_SIZE', 'MAX_SAMPLES', 'MAX_VERTEX_UNIFORM_VECTORS', 'MAX_FRAGMENT_UNIFORM_VECTORS'] as const;
const VERSION_HINTS = ['platformVersion', 'architecture', 'bitness', 'fullVersionList', 'wow64'];

/** The parts of `navigator` TypeScript's DOM types leave out. */
interface MoreNavigator {
  deviceMemory?: number;
  userAgentData?: { getHighEntropyValues(hints: string[]): Promise<object> };
  getBattery?: () => Promise<{ charging: boolean; level: number }>;
  gpu?: { requestAdapter(options: { powerPreference: string }): Promise<{ info?: { vendor: string; architecture: string; description: string } } | null> };
}

const more = navigator as unknown as MoreNavigator;

/** What `ask` answers, or undefined when it fails, is missing or takes too long. */
async function ask<T>(question: () => Promise<T> | undefined): Promise<T | undefined> {
  try {
    return await Promise.race([question(), new Promise<undefined>((done) => setTimeout(done, ASK_MS, undefined))]);
  } catch {
    return undefined;
  }
}

export async function machineFacts(): Promise<object> {
  const [system, battery, storage] = await Promise.all([
    ask(() => more.userAgentData?.getHighEntropyValues(VERSION_HINTS)),
    ask(() => more.getBattery?.()),
    ask(() => navigator.storage?.estimate()),
  ]);
  return {
    browser: navigator.userAgent,
    system,
    cores: navigator.hardwareConcurrency,
    memoryGb: more.deviceMemory, // rounded down, and browsers cap what they say
    battery: battery && Number.isFinite(battery.level) ? { charging: battery.charging, percent: Math.round(battery.level * 100) } : undefined,
    storageMb: storage && { used: megabytes(storage.usage), allowed: megabytes(storage.quota) },
    screen: [screen.width, screen.height],
    severalScreens: (screen as Screen & { isExtended?: boolean }).isExtended,
    pixelRatio: window.devicePixelRatio,
    site: location.hostname,
    embedded: window.top !== window,
    pageOpenMinutes: Math.round(performance.now() / 60_000),
  };
}

export async function graphicsFacts(gl: WebGL2RenderingContext): Promise<object> {
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const [fast, frugal] = await Promise.all(['high-performance', 'low-power'].map((powerPreference) => ask(async () => {
    const card = (await more.gpu?.requestAdapter({ powerPreference }))?.info;
    return card && [card.vendor, card.architecture, card.description].filter(Boolean).join(' ');
  })));
  return {
    ...probeGpu(gl),
    vendor: gl.getParameter(info ? info.UNMASKED_VENDOR_WEBGL : gl.VENDOR),
    version: gl.getParameter(gl.VERSION),
    cards: { fast, frugal },
    limits: Object.fromEntries(LIMITS.map((name) => [name, gl.getParameter(gl[name])])),
    context: gl.getContextAttributes(),
    extensions: gl.getSupportedExtensions(),
  };
}

export const megabytes = (bytes = 0) => Math.round(bytes / 1e5) / 10;

/** The best of three runs, in ms: plain arithmetic on one core, and copying 64 MB. Blocks the page for about 0.07 s. */
export function speedTest(): { mathMs: number; copyMs: number } {
  const from = new Uint8Array(32 << 20).fill(1), to = new Uint8Array(from.length);
  const best = (work: () => void) => {
    let ms = Infinity;
    for (let run = 0; run < 3; run++) {
      const start = performance.now();
      work();
      ms = Math.min(ms, performance.now() - start);
    }
    return Math.round(ms * 10) / 10;
  };
  const mathMs = best(() => {
    let x = 1; // the loop's own: Chrome runs one shared with the function outside seven times slower than Firefox does
    for (let i = 0; i < 12_000_000; i++) {
      x ^= x << 13;
      x ^= x >>> 17;
      x ^= x << 5;
    }
    to[0] = x; // used, so the loop can't be optimised away
  });
  const copyMs = best(() => {
    to.set(from);
    from.set(to);
  });
  return { mathMs, copyMs };
}
