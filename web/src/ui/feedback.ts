// "Feedback" menu page (index.html `[data-page="feedback"]`): in-game bug report and feedback
// form with automatic live 3D screenshot capture + markup (feedback-annotator.ts), browser and
// machine diagnostics, and a signed SVG CAPTCHA. Built once in shell.ts so it works on both the
// title screen and the pause menu; main.ts connects `connectWorld` and calls `onGameFrame`.

import './feedback.css';
import {
  CAPTCHA_LEN,
  type CaptchaChallenge,
  CONTACT_MAX,
  COOLDOWN_MS,
  type FeedbackKind,
  fetchCaptchaChallenge,
  formatDetails,
  MESSAGE_MAX,
  sendFeedback,
  validateFeedback,
} from '../net/feedback';
import { type GpuFacts, probeGpu } from '../render/gpu-probe';
import { button, h } from './dom';
import { ScreenshotAnnotator } from './feedback-annotator';
import { VERSION } from './patch-notes';

const LAST_SENT_KEY = 'opencraft.feedback.lastSent';
const MAX_ERRORS = 5;
const MAX_ERROR_LEN = 180;
const REFRESH_MARGIN_MS = 30_000;

const KINDS: readonly { id: FeedbackKind; label: string; placeholder: string }[] = [
  { id: 'bug', label: 'Bug report', placeholder: 'What went wrong, and what were you doing just before it happened?' },
  { id: 'feedback', label: 'Feedback', placeholder: 'What felt great, confusing, slow, or frustrating?' },
  { id: 'suggestion', label: 'Suggestion', placeholder: 'What would you like to see added or changed?' },
];

export class FeedbackPanel {
  readonly el = h('form', 'fb');
  private kind: FeedbackKind = 'bug';
  private readonly kindButtons = new Map<FeedbackKind, HTMLButtonElement>();
  private readonly annotator = new ScreenshotAnnotator();
  private readonly message = h('textarea', 'fb-field fb-message');
  private readonly count = h('span', 'fb-count');
  private readonly contact = h('input', 'fb-field');
  private readonly honeypot = h('input', 'fb-hp');
  private readonly includeMeta = h('input', 'fb-check-input');
  private readonly preview = h('details', 'fb-preview');
  private readonly previewText = h('pre', 'fb-preview-text');
  private readonly captchaImg = h('img', 'fb-captcha-img');
  private readonly captchaInput = h('input', 'fb-field fb-captcha-input');
  private readonly captchaRefresh: HTMLButtonElement;
  private readonly sendBtn = h('button', 'fb-send', 'Send report');
  private readonly status = h('p', 'fb-status');

  private readonly errors: string[] = [];
  private gameReport: (() => string) | null = null;
  private hasWorld = false;
  private wantSnap = false;
  private cachedGpu: GpuFacts | null = null;
  private challenge: CaptchaChallenge | null = null;
  private loadingCaptcha = false;
  private sending = false;

  constructor() {
    this.el.noValidate = true;

    const kinds = h('div', 'fb-kinds');
    kinds.setAttribute('role', 'group');
    kinds.setAttribute('aria-label', 'Report type');
    for (const k of KINDS) {
      const b = button('secondary-btn', k.label, () => this.selectKind(k.id));
      this.kindButtons.set(k.id, b);
      kinds.append(b);
    }

    const shotHead = h('div', 'fb-row');
    shotHead.append(
      h('span', 'fb-label', 'Screenshot (optional — mark where the issue is)'),
      h('span', 'fb-count', 'Ctrl+V to paste'),
    );
    this.annotator.onRetake = () => {
      if (this.hasWorld) this.wantSnap = true;
    };

    this.message.rows = 4;
    this.message.maxLength = MESSAGE_MAX;
    this.message.required = true;
    this.message.id = 'fb-message';
    this.message.addEventListener('input', () => this.updateCount());

    const msgHead = h('div', 'fb-row');
    const msgLabel = h('label', 'fb-label', 'What happened?');
    msgLabel.htmlFor = 'fb-message';
    msgHead.append(msgLabel, this.count);

    this.contact.type = 'text';
    this.contact.id = 'fb-contact';
    this.contact.maxLength = CONTACT_MAX;
    this.contact.autocomplete = 'off';
    this.contact.placeholder = 'Optional: Telegram, Discord, itch.io name or email for a reply';
    const contactLabel = h('label', 'fb-label', 'How to reach you (optional)');
    contactLabel.htmlFor = 'fb-contact';

    this.honeypot.type = 'text';
    this.honeypot.name = 'website';
    this.honeypot.tabIndex = -1;
    this.honeypot.autocomplete = 'off';
    this.honeypot.setAttribute('aria-hidden', 'true');

    this.includeMeta.type = 'checkbox';
    this.includeMeta.checked = true;
    this.includeMeta.addEventListener('change', () => this.syncPreview());
    const checkLabel = h('label', 'fb-check');
    checkLabel.append(
      this.includeMeta,
      h('span', '', 'Include browser, machine & game info (version, GPU, specs, performance, recent errors — no saves or names)'),
    );

    const summary = h('summary', 'fb-preview-toggle', 'Preview system & game info');
    this.preview.append(summary, this.previewText);
    this.preview.addEventListener('toggle', () => {
      if (this.preview.open) this.syncPreview();
    });
    const metaBox = h('div', 'fb-meta');
    metaBox.append(checkLabel, this.preview);

    this.captchaImg.alt = 'Security code';
    this.captchaImg.width = 176;
    this.captchaImg.height = 54;
    this.captchaInput.type = 'text';
    this.captchaInput.id = 'fb-captcha';
    this.captchaInput.maxLength = CAPTCHA_LEN;
    this.captchaInput.autocomplete = 'off';
    this.captchaInput.spellcheck = false;
    this.captchaInput.placeholder = '4-char code';
    this.captchaInput.addEventListener('input', () => {
      this.captchaInput.value = this.captchaInput.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    });
    this.captchaRefresh = button('secondary-btn fb-captcha-refresh', '↻', () => void this.loadCaptcha(true));
    this.captchaRefresh.title = 'Load a new security code';
    this.captchaRefresh.setAttribute('aria-label', 'Load a new security code');

    const captchaLabel = h('label', 'fb-label', 'Security check');
    captchaLabel.htmlFor = 'fb-captcha';
    const captchaRow = h('div', 'fb-captcha');
    captchaRow.append(this.captchaImg, this.captchaRefresh, this.captchaInput);

    this.sendBtn.type = 'submit';
    this.status.setAttribute('role', 'status');
    const actions = h('div', 'fb-actions');
    actions.append(this.sendBtn, this.status);

    this.el.append(
      kinds,
      shotHead,
      this.annotator.el,
      msgHead,
      this.message,
      contactLabel,
      this.contact,
      this.honeypot,
      metaBox,
      captchaLabel,
      captchaRow,
      actions,
    );
    this.el.addEventListener('submit', (e) => {
      e.preventDefault();
      void this.submit();
    });

    window.addEventListener('paste', (e) => this.onPaste(e));
    this.watchErrors();
    this.selectKind('bug');
    this.updateCount();
  }

  /** Connects the live in-world performance report and enables automatic 3D screenshot capture. */
  connectWorld(report: () => string): void {
    this.gameReport = report;
    this.hasWorld = true;
    this.annotator.setCanRetake(true);
    this.syncPreview();
  }

  /** Called by menu.ts when the player opens the Feedback page. */
  onOpen(): void {
    if (this.hasWorld && !this.annotator.hasImage) this.wantSnap = true;
    if (!this.challenge || Date.now() > this.challenge.expiresAt - REFRESH_MARGIN_MS) {
      void this.loadCaptcha(false);
    }
    this.syncPreview();
  }

  /** Called right after `renderer.render(...)` in main.ts so the WebGL2 drawing buffer is valid. */
  onGameFrame(canvas: HTMLCanvasElement): void {
    if (!this.wantSnap) return;
    this.wantSnap = false;
    this.annotator.captureFromCanvas(canvas);
  }

  private selectKind(kind: FeedbackKind): void {
    this.kind = kind;
    for (const [id, b] of this.kindButtons) {
      const on = id === kind;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    }
    const spec = KINDS.find((k) => k.id === kind)!;
    this.message.placeholder = spec.placeholder;
  }

  private updateCount(): void {
    this.count.textContent = `${this.message.value.length} / ${MESSAGE_MAX}`;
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

  private buildMeta(): string {
    if (!this.includeMeta.checked) return '';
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

  private syncPreview(): void {
    this.preview.classList.toggle('hidden', !this.includeMeta.checked);
    if (this.includeMeta.checked && this.preview.open) {
      this.previewText.textContent = this.buildMeta();
    }
  }

  private setStatus(text: string, tone: '' | 'ok' | 'err' = ''): void {
    this.status.textContent = text;
    this.status.className = tone ? `fb-status ${tone}` : 'fb-status';
  }

  private async loadCaptcha(focusInput: boolean): Promise<void> {
    if (this.loadingCaptcha) return;
    this.loadingCaptcha = true;
    this.captchaRefresh.disabled = true;
    this.captchaImg.classList.add('loading');
    try {
      this.challenge = await fetchCaptchaChallenge();
      this.captchaImg.src = this.challenge.image;
      this.captchaInput.value = '';
      if (focusInput) this.captchaInput.focus();
    } catch (err) {
      this.challenge = null;
      this.setStatus(err instanceof Error ? err.message : "Couldn't load the security code.", 'err');
    } finally {
      this.loadingCaptcha = false;
      this.captchaRefresh.disabled = false;
      this.captchaImg.classList.remove('loading');
    }
  }

  private async submit(): Promise<void> {
    if (this.sending) return;

    const waitMs = COOLDOWN_MS - (Date.now() - readLastSent());
    if (waitMs > 0) {
      this.setStatus(`Please wait ${Math.ceil(waitMs / 1000)} seconds before sending another report.`, 'err');
      return;
    }

    const screenshot = await this.annotator.exportBlob();
    const draft = {
      kind: this.kind,
      message: this.message.value,
      contact: this.contact.value,
      version: VERSION,
      meta: this.buildMeta(),
      captchaToken: this.challenge?.token ?? '',
      captchaAnswer: this.captchaInput.value,
      screenshot,
      website: this.honeypot.value,
    };

    const problem = validateFeedback(draft);
    if (problem) {
      this.setStatus(problem, 'err');
      if (/security code/i.test(problem)) this.captchaInput.focus();
      else this.message.focus();
      return;
    }

    this.sending = true;
    this.sendBtn.disabled = true;
    this.setStatus(screenshot ? 'Sending report & screenshot…' : 'Sending…');
    try {
      await sendFeedback(draft);
      writeLastSent(Date.now());
      this.message.value = '';
      this.updateCount();
      this.annotator.clearMarks();
      this.challenge = null;
      this.captchaInput.value = '';
      this.setStatus('Sent — thank you!', 'ok');
      void this.loadCaptcha(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Couldn't send the report. Please try again.";
      this.setStatus(msg, 'err');
      if (/security/i.test(msg)) void this.loadCaptcha(true);
    } finally {
      this.sending = false;
      this.sendBtn.disabled = false;
    }
  }

  private onPaste(e: ClipboardEvent): void {
    const page = this.el.closest('.menu-page');
    if (!page || page.classList.contains('hidden')) return;
    const item = [...(e.clipboardData?.items ?? [])].find((i) => i.type.startsWith('image/'));
    const file = item?.getAsFile();
    if (!file) return;
    e.preventDefault();
    void this.annotator.loadFile(file);
  }

  private watchErrors(): void {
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
}

function readLastSent(): number {
  try {
    const n = Number(localStorage.getItem(LAST_SENT_KEY));
    return Number.isFinite(n) ? n : 0;
  } catch {
    return 0;
  }
}

function writeLastSent(at: number): void {
  try {
    localStorage.setItem(LAST_SENT_KEY, String(at));
  } catch {
    // Storage unavailable; Worker rate limit still applies.
  }
}
