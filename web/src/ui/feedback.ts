// "Feedback" menu page (index.html `[data-page="feedback"]`): in-game bug report and feedback
// form with full-screen 3D + HUD/UI screenshot capture (dom-snap.ts), interactive markup
// (feedback-annotator.ts), browser/machine diagnostics, and a signed SVG CAPTCHA.
// Built once in shell.ts so it works on both the title screen and in-game; `F8` snaps any
// visible screen (HUD, inventory, machine panel, menu, or title) straight into the annotator.

import './feedback.css';
import {
  CAPTCHA_LEN, type CaptchaChallenge, CONTACT_MAX, COOLDOWN_MS, FeedbackDisabledError,
  type FeedbackKind, fetchCaptchaChallenge, MESSAGE_MAX, sendFeedback, validateFeedback,
} from '../net/feedback';
import { button, h } from './dom';
import { captureScreenCanvas, copyWebGlCanvas } from './dom-snap';
import { ScreenshotAnnotator } from './feedback-annotator';
import { FeedbackInfo, readLastSent, writeLastSent } from './feedback-info';
import { VERSION } from './patch-notes';

const REFRESH_MARGIN_MS = 30_000;

const KINDS: readonly { id: FeedbackKind; label: string; placeholder: string }[] = [
  { id: 'bug', label: 'Bug report', placeholder: 'What went wrong, and what were you doing just before it happened?' },
  { id: 'feedback', label: 'Feedback', placeholder: 'What felt great, confusing, slow, or frustrating?' },
  { id: 'suggestion', label: 'Suggestion', placeholder: 'What would you like to see added or changed?' },
];

export interface FeedbackHost {
  /** Opens the Feedback menu page (from title screen or pause menu). */
  openFeedback: () => void;
  /** Hides the menu while the player navigates to the screen/UI they want to capture. */
  hideForPick: () => void;
  /** True when `#menu` is open (used to decide whether a quick F8 snap should include the menu). */
  isMenuOpen: () => boolean;
}

interface PendingSnap {
  hideMenu: boolean;
  reopen: boolean;
}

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
  private readonly disabledBanner = h('p', 'fb-disabled hidden');
  private readonly snapBar = h('div', 'fb-snap-bar hidden');

  private readonly info = new FeedbackInfo();
  private hasWorld = false;
  private pendingSnap: PendingSnap | null = null;
  private pickMode = false;
  private challenge: CaptchaChallenge | null = null;
  private disabledMessage = '';
  private loadingCaptcha = false;
  private sending = false;

  constructor(private readonly host: FeedbackHost) {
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
      h('span', 'fb-label', 'Screenshot (drag to mark the issue)'),
      h('span', 'fb-count', 'F8 anywhere · Ctrl+V paste'),
    );
    this.annotator.onPickScreen = () => this.startPickScreen();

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

    this.disabledBanner.setAttribute('role', 'alert');
    this.el.append(
      this.disabledBanner, kinds, shotHead, this.annotator.el, msgHead, this.message,
      contactLabel, this.contact, this.honeypot, metaBox, captchaLabel, captchaRow, actions,
    );
    this.el.addEventListener('submit', (e) => {
      e.preventDefault();
      void this.submit();
    });

    this.snapBar.append(
      h('span', 'fb-snap-text', 'Open the HUD, panel or menu with the bug, then press F8 or click Snap'),
      button('fb-snap-go', 'Snap now (F8)', () => this.triggerQuickSnap()),
      button('secondary-btn', 'Cancel', () => this.cancelPickScreen()),
    );
    document.body.append(this.snapBar);

    window.addEventListener('paste', (e) => this.onPaste(e));
    window.addEventListener('keydown', (e) => {
      if (this.hasWorld || e.code !== 'F8' || e.repeat) return;
      if ((e.target as HTMLElement | null)?.closest?.('input, textarea, select')) return;
      e.preventDefault();
      this.triggerQuickSnap();
    });
    this.selectKind('bug');
    this.updateCount();
  }

  /** True when the next WebGL2 frame should render immediately for a crisp screenshot capture. */
  get wantsFrame(): boolean {
    return this.pendingSnap !== null;
  }

  /** Connects the live in-world performance report and enables WebGL2+DOM frame capture. */
  connectWorld(report: () => string): void {
    this.info.setGameReport(report);
    this.hasWorld = true;
    this.syncPreview();
  }

  /** Called by menu.ts when the player opens the Feedback page. */
  onOpen(): void {
    if (this.pickMode) this.setPickMode(false);
    if (!this.annotator.hasImage && !this.pendingSnap) {
      this.requestSnap({ hideMenu: true, reopen: false });
    }
    if (!this.challenge || Date.now() > this.challenge.expiresAt - REFRESH_MARGIN_MS) {
      void this.loadCaptcha(false);
    }
    this.syncPreview();
  }

  /** Instant F8 (or floating Snap button): captures whatever is on screen right now (3D + HUD + open panel/menu) and opens Feedback. */
  triggerQuickSnap(): void {
    const onFeedbackPage = this.host.isMenuOpen() && !this.el.closest('.menu-page')?.classList.contains('hidden');
    if (this.pickMode) this.setPickMode(false);
    this.requestSnap({ hideMenu: onFeedbackPage, reopen: true });
  }

  /** Called right after `renderer.render(...)` in main.ts so the WebGL2 drawing buffer is valid. */
  onGameFrame(canvas: HTMLCanvasElement): void {
    const snap = this.pendingSnap;
    if (!snap) return;
    this.pendingSnap = null;
    const gameLayer = copyWebGlCanvas(canvas);
    void this.finishSnap(gameLayer, snap);
  }

  private startPickScreen(): void {
    this.setPickMode(true);
    this.host.hideForPick();
  }

  private cancelPickScreen(): void {
    this.setPickMode(false);
    this.host.openFeedback();
  }

  private setPickMode(on: boolean): void {
    this.pickMode = on;
    this.snapBar.classList.toggle('hidden', !on);
  }

  private requestSnap(snap: PendingSnap): void {
    if (this.hasWorld) {
      this.pendingSnap = snap;
      return;
    }
    void this.finishSnap(null, snap);
  }

  private async finishSnap(gameLayer: HTMLCanvasElement | null, snap: PendingSnap): Promise<void> {
    const shot = await captureScreenCanvas({ gameLayer, hideMenu: snap.hideMenu });
    this.annotator.setCanvas(shot);
    if (snap.reopen) {
      this.host.openFeedback();
      this.setStatus('Screenshot captured — drag on it to point at the issue.', 'ok');
    }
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

  private buildMeta(): string {
    return this.includeMeta.checked ? this.info.build() : '';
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

  private setDisabled(message: string): void {
    this.disabledMessage = message;
    this.disabledBanner.textContent = message;
    this.disabledBanner.classList.toggle('hidden', !message);
  }

  private async loadCaptcha(focusInput: boolean): Promise<void> {
    if (this.loadingCaptcha) return;
    this.loadingCaptcha = true;
    this.captchaRefresh.disabled = true;
    this.captchaImg.classList.add('loading');
    try {
      this.challenge = await fetchCaptchaChallenge();
      this.setDisabled('');
      this.captchaImg.src = this.challenge.image;
      this.captchaInput.value = '';
      if (focusInput) this.captchaInput.focus();
    } catch (err) {
      this.challenge = null;
      if (err instanceof FeedbackDisabledError) {
        this.setDisabled(err.message);
        this.setStatus(err.message, 'err');
      } else {
        this.setStatus(err instanceof Error ? err.message : "Couldn't load the security code.", 'err');
      }
    } finally {
      this.loadingCaptcha = false;
      this.captchaRefresh.disabled = false;
      this.captchaImg.classList.remove('loading');
    }
  }

  private async submit(): Promise<void> {
    if (this.sending) return;

    if (this.disabledMessage) {
      this.setStatus(this.disabledMessage, 'err');
      return;
    }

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
      if (err instanceof FeedbackDisabledError) this.setDisabled(msg);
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
}
