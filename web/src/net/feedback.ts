// In-game feedback and bug report delivery: validates a player's report, fetches the Worker's
// signed SVG CAPTCHA (`GET /feedback/challenge`), formats browser/machine/game diagnostics, and
// submits text + optional annotated screenshot as `multipart/form-data` to `POST /feedback`.
// Pure helpers stay DOM-free so `web/test/feedback.test.mjs` can import and test them directly.

import { SIGNAL_URL } from './signal.ts';

export type FeedbackKind = 'bug' | 'feedback' | 'suggestion';

export interface CaptchaChallenge {
  token: string;
  image: string;
  expiresAt: number;
}

export interface FeedbackDraft {
  kind: FeedbackKind;
  message: string;
  contact: string;
  version: string;
  meta: string;
  captchaToken: string;
  captchaAnswer: string;
  screenshot?: Blob | null;
  website?: string;
}

export interface BrowserDetails {
  version: string;
  host: string;
  platform: string;
  browser: string;
  gpu: string;
  gpuKind: string;
  cores: number;
  memoryGb: number | undefined;
  window: [number, number];
  screen: [number, number];
  ratio: number;
  gameReport: string;
  errors: string[];
}

export const MESSAGE_MIN = 5;
export const MESSAGE_MAX = 2_000;
export const CONTACT_MAX = 120;
export const META_MAX = 2_500;
export const CAPTCHA_LEN = 4;
export const COOLDOWN_MS = 30_000;

const UNREACHABLE = "Couldn't reach the feedback server. Check your connection and try again.";

/** Thrown when the developer has temporarily paused feedback via the Telegram bot `/off` switch. */
export class FeedbackDisabledError extends Error {
  constructor(message = 'Feedback is temporarily disabled. Please try again later.') {
    super(message);
    this.name = 'FeedbackDisabledError';
  }
}

/** Returns a plain-language problem with `draft`, or null when it is ready to send. */
export function validateFeedback(
  draft: Pick<FeedbackDraft, 'kind' | 'message' | 'contact' | 'captchaToken' | 'captchaAnswer'>,
): string | null {
  if (draft.kind !== 'bug' && draft.kind !== 'feedback' && draft.kind !== 'suggestion') {
    return 'Choose whether this is a bug report, feedback or a suggestion.';
  }
  const msg = draft.message.trim();
  if (msg.length < MESSAGE_MIN) return `Write at least ${MESSAGE_MIN} characters so we know what happened.`;
  if (msg.length > MESSAGE_MAX) return `Keep the message under ${MESSAGE_MAX} characters.`;
  if (draft.contact.trim().length > CONTACT_MAX) return `Keep contact details under ${CONTACT_MAX} characters.`;
  if (!draft.captchaToken.trim()) return 'Wait for the security code to load, or refresh it.';
  if (draft.captchaAnswer.replace(/\s+/g, '').length !== CAPTCHA_LEN) {
    return `Enter the ${CAPTCHA_LEN}-character security code.`;
  }
  return null;
}

/** Builds the system & game diagnostic block sent alongside the report and screenshot. */
export function formatDetails(d: BrowserDetails): string {
  const lines: string[] = [];
  if (d.gameReport.trim()) {
    lines.push(d.gameReport.trim());
    if (d.platform) lines.push(`Platform: ${d.platform}`);
    if (d.host) lines.push(`Page: ${d.host}`);
  } else {
    lines.push(
      `Version: v${d.version}`,
      `Page: ${d.host || 'local'}`,
      `Platform: ${d.platform || 'unknown'}`,
      `Graphics: ${d.gpu || 'not named by the browser'} (${d.gpuKind || 'unknown'})`,
      `Browser: ${d.browser}`,
      `Computer: ${d.cores || '?'} cores, ${d.memoryGb === undefined ? 'memory not reported' : `at least ${d.memoryGb} GB`}`,
      `Window: ${d.window[0]}x${d.window[1]} on ${d.screen[0]}x${d.screen[1]} (ratio ${d.ratio})`,
    );
  }
  if (d.errors.length > 0) {
    lines.push('Recent errors:', ...d.errors.map((e) => `- ${e}`));
  }
  const text = lines.join('\n').trim();
  return text.length <= META_MAX ? text : `${text.slice(0, META_MAX - 1)}…`;
}

/** Fetches a fresh signed SVG CAPTCHA challenge from the Cloudflare Worker. */
export async function fetchCaptchaChallenge(
  fetchFn: typeof fetch = fetch,
  endpoint = `${SIGNAL_URL}/feedback/challenge`,
): Promise<CaptchaChallenge> {
  let r: Response;
  try {
    r = await fetchFn(endpoint, { method: 'GET', cache: 'no-store' });
  } catch {
    throw new Error(UNREACHABLE);
  }
  if (!r.ok) {
    const body = (await r.json().catch(() => null)) as { error?: unknown; disabled?: unknown } | null;
    const msg = typeof body?.error === 'string' && body.error.trim() ? body.error.trim() : UNREACHABLE;
    if (body?.disabled === true) throw new FeedbackDisabledError(msg);
    throw new Error(msg);
  }
  const data = (await r.json()) as Partial<CaptchaChallenge>;
  if (typeof data.token !== 'string' || typeof data.image !== 'string') {
    throw new Error('Could not load security code. Try refreshing it.');
  }
  return { token: data.token, image: data.image, expiresAt: Number(data.expiresAt) || Date.now() + 300_000 };
}

/** Sends the report (plus optional annotated screenshot) as `multipart/form-data` to `POST /feedback`. */
export async function sendFeedback(
  draft: FeedbackDraft,
  fetchFn: typeof fetch = fetch,
  endpoint = `${SIGNAL_URL}/feedback`,
): Promise<void> {
  const err = validateFeedback(draft);
  if (err) throw new Error(err);

  const form = new FormData();
  form.set('kind', draft.kind);
  form.set('message', draft.message.trim());
  if (draft.contact.trim()) form.set('contact', draft.contact.trim());
  if (draft.version.trim()) form.set('version', draft.version.trim());
  if (draft.meta.trim()) form.set('meta', draft.meta.trim());
  form.set('captchaToken', draft.captchaToken.trim());
  form.set('captchaAnswer', draft.captchaAnswer.replace(/\s+/g, '').toUpperCase());
  if (draft.website) form.set('website', draft.website);
  if (draft.screenshot && draft.screenshot.size > 0) {
    form.set('screenshot', draft.screenshot, 'tekbloom-screenshot.jpg');
  }

  let r: Response;
  try {
    r = await fetchFn(endpoint, { method: 'POST', body: form });
  } catch {
    throw new Error(UNREACHABLE);
  }

  if (r.ok) return;
  const body = (await r.json().catch(() => null)) as { error?: unknown; disabled?: unknown } | null;
  const msg = typeof body?.error === 'string' && body.error.trim() ? body.error.trim() : UNREACHABLE;
  if (body?.disabled === true) throw new FeedbackDisabledError(msg);
  throw new Error(msg);
}
