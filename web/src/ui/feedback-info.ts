// Browser & machine diagnostics helper for the Feedback page (ui/feedback.ts): tracks recent
// uncaught errors, probes GPU/hardware specs once when on the title screen, formats the system
// info block, and persists the client-side submit cooldown timestamp.

import { formatDetails } from '../net/feedback';
import { type GpuFacts, probeGpu } from '../render/gpu-probe';
import { VERSION } from './patch-notes';

const LAST_SENT_KEY = 'opencraft.feedback.lastSent';
const MAX_ERRORS = 5;
const MAX_ERROR_LEN = 180;

export class FeedbackInfo {
  private readonly errors: string[] = [];
  private cachedGpu: GpuFacts | null = null;
  private gameReport: (() => string) | null = null;

  constructor() {
    const record = (text: string) => {
      const clean = text.replace(/\s+/g, ' ').trim().slice(0, MAX_ERROR_LEN);
      if (!clean || this.errors[this.errors.length - 1] === clean) return;
      this.errors.push(clean);
      if (this.errors.length > MAX_ERRORS) this.errors.shift();
    };
    window.addEventListener('error', (e) => {
      const loc = e.filename ? ` (${e.filename.split('/').pop()}:${e.lineno})` : '';
      record(`${e.message || 'Error'}${loc}`);
    });
    window.addEventListener('unhandledrejection', (e) => {
      const r = e.reason;
      record(`Unhandled rejection: ${r instanceof Error ? r.message : String(r)}`);
    });
  }

  /** Connects the live in-world performance report once a world is open. */
  setGameReport(fn: () => string): void {
    this.gameReport = fn;
  }

  /** Formats current browser, machine, GPU, game report and recent errors. */
  build(): string {
    const nav = navigator as Navigator & { deviceMemory?: number; userAgentData?: { platform?: string } };
    const gpu = this.gameReport ? { name: '', kind: '' } : this.gpuFacts();
    return formatDetails({
      version: VERSION,
      host: location.host,
      platform: nav.userAgentData?.platform || navigator.platform || '',
      browser: navigator.userAgent,
      gpu: gpu.name,
      gpuKind: gpu.kind,
      cores: navigator.hardwareConcurrency || 0,
      memoryGb: nav.deviceMemory,
      window: [window.innerWidth, window.innerHeight],
      screen: [window.screen.width, window.screen.height],
      ratio: Number(window.devicePixelRatio.toFixed(2)),
      gameReport: this.gameReport ? this.gameReport() : '',
      errors: this.errors,
    });
  }

  private gpuFacts(): GpuFacts {
    if (this.cachedGpu) return this.cachedGpu;
    try {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (gl) {
        this.cachedGpu = probeGpu(gl);
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return this.cachedGpu;
      }
    } catch {
      // Fall through to unknown.
    }
    return (this.cachedGpu = { name: '', kind: 'unknown' });
  }
}

export function readLastSent(): number {
  try {
    const n = Number(localStorage.getItem(LAST_SENT_KEY));
    return Number.isFinite(n) ? n : 0;
  } catch {
    return 0;
  }
}

export function writeLastSent(at: number): void {
  try {
    localStorage.setItem(LAST_SENT_KEY, String(at));
  } catch {
    // Storage unavailable; Worker rate limit still applies.
  }
}
