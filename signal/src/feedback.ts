/**
 * In-game feedback and bug report forwarding (`POST /feedback`, `GET /feedback/challenge`) to a
 * private Telegram Bot DM. Accepts either `multipart/form-data` (with an optional annotated
 * screenshot image) or `application/json`, verifies the signed SVG CAPTCHA (`captcha.ts`), applies
 * per-IP rate limits and honeypot filtering, and delivers via Telegram `sendPhoto` (+ threaded
 * `sendMessage` when details exceed Telegram's 1,024-char photo caption limit) or `sendMessage`.
 */

import { defaultNonces, generateChallenge, type UsedNonces, verifyChallenge } from './captcha.ts';
import type { FeedbackSwitch } from './control.ts';

export const FEEDBACK_DISABLED_MSG = 'Feedback is temporarily disabled. Please try again later.';

export interface FeedbackEnv {
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
  /** Optional dedicated HMAC secret for CAPTCHA; falls back to a hash of TELEGRAM_BOT_TOKEN. */
  CAPTCHA_SECRET?: string;
}

export type FeedbackKind = 'bug' | 'feedback' | 'suggestion';

export interface FeedbackPayload {
  kind: FeedbackKind;
  message: string;
  contact?: string;
  version?: string;
  meta?: string;
  captchaToken: string;
  captchaAnswer: string;
  /** Honeypot field: real players leave this empty. */
  website?: string;
}

export interface ScreenshotFile {
  bytes: Uint8Array;
  type: 'image/jpeg' | 'image/png' | 'image/webp';
  name: string;
}

const VALID_KINDS = new Set<string>(['bug', 'feedback', 'suggestion']);
const KIND_LABELS: Record<FeedbackKind, string> = {
  bug: '🐛 Bug report',
  feedback: '💬 Feedback',
  suggestion: '💡 Suggestion',
};

export const MAX_JSON_BYTES = 8_192;
export const MAX_IMAGE_BYTES = 1_500_000;
export const MAX_MULTIPART_BYTES = MAX_IMAGE_BYTES + 32_768;
export const MESSAGE_MIN = 5;
export const MESSAGE_MAX = 2_000;
export const CONTACT_MAX = 120;
export const VERSION_MAX = 32;
export const META_MAX = 2_500;
const TELEGRAM_MAX_TEXT = 4_000;
const TELEGRAM_MAX_CAPTION = 1_000;

/** Per-IP limits (within this isolate): short cooldown + sliding window. */
const MIN_INTERVAL_MS = 30_000;
const WINDOW_MS = 10 * 60_000;
const MAX_PER_WINDOW = 3;
const GLOBAL_WINDOW_MS = 60 * 60_000;
const MAX_GLOBAL_PER_HOUR = 30;
const MAX_TRACKED_IPS = 512;

export class RateLimiter {
  private readonly byIp = new Map<string, number[]>();
  private globalHits: number[] = [];

  /** Returns 0 if allowed, or whole seconds to wait if rate-limited. */
  check(ip: string, now: number): number {
    this.globalHits = this.globalHits.filter((t) => now - t < GLOBAL_WINDOW_MS);
    if (this.globalHits.length >= MAX_GLOBAL_PER_HOUR) {
      return Math.max(1, Math.ceil((GLOBAL_WINDOW_MS - (now - this.globalHits[0])) / 1000));
    }

    const recent = (this.byIp.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
    if (recent.length > 0) {
      const sinceLast = now - recent[recent.length - 1];
      if (sinceLast < MIN_INTERVAL_MS) return Math.max(1, Math.ceil((MIN_INTERVAL_MS - sinceLast) / 1000));
      if (recent.length >= MAX_PER_WINDOW) return Math.max(1, Math.ceil((WINDOW_MS - (now - recent[0])) / 1000));
    }

    if (this.byIp.size >= MAX_TRACKED_IPS && !this.byIp.has(ip)) this.prune(now);
    recent.push(now);
    this.byIp.set(ip, recent);
    this.globalHits.push(now);
    return 0;
  }

  private prune(now: number): void {
    for (const [k, hits] of this.byIp) {
      const fresh = hits.filter((t) => now - t < WINDOW_MS);
      if (fresh.length === 0) this.byIp.delete(k);
      else this.byIp.set(k, fresh);
    }
    while (this.byIp.size >= MAX_TRACKED_IPS) {
      const oldest = this.byIp.keys().next().value;
      if (oldest === undefined) break;
      this.byIp.delete(oldest);
    }
  }
}

const defaultLimiter = new RateLimiter();

export interface HandleOptions {
  control?: FeedbackSwitch;
  limiter?: RateLimiter;
  nonces?: UsedNonces;
  fetchFn?: typeof fetch;
  now?: () => number;
}

/** Issues a fresh visual CAPTCHA challenge (`GET /feedback/challenge`). */
export async function handleFeedbackChallenge(
  env: FeedbackEnv,
  opts: Pick<HandleOptions, 'control' | 'now'> = {},
): Promise<Response> {
  const secret = captchaSecret(env);
  if (!secret) return jsonError('Feedback delivery is not set up on the server yet.', 503);
  if (opts.control && (await opts.control.getState()).disabled) return jsonDisabled();
  const challenge = await generateChallenge(secret, (opts.now ?? Date.now)());
  return new Response(JSON.stringify(challenge), {
    status: 200,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

/** Validates, checks kill switch + CAPTCHA and forwards a `POST /feedback` request to Telegram. */
export async function handleFeedback(request: Request, env: FeedbackEnv, opts: HandleOptions = {}): Promise<Response> {
  const extracted = await extractSubmission(request);
  if (typeof extracted === 'string') return jsonError(extracted, extracted.includes('too large') ? 413 : 400);

  const checked = parsePayload(extracted.raw);
  if (typeof checked === 'string') return jsonError(checked, 400);
  if (checked.honeypot) return jsonOk();

  const token = env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = env.TELEGRAM_CHAT_ID?.trim();
  const secret = captchaSecret(env);
  if (!token || !chatId || !secret) {
    return jsonError('Feedback delivery is not set up on the server yet.', 503);
  }
  if (opts.control && (await opts.control.getState()).disabled) return jsonDisabled();

  const now = (opts.now ?? Date.now)();
  const captchaErr = await verifyChallenge(
    secret,
    checked.payload.captchaToken,
    checked.payload.captchaAnswer,
    now,
    opts.nonces ?? defaultNonces,
  );
  if (captchaErr) return jsonError(captchaErr, 400);

  const ip =
    request.headers.get('CF-Connecting-IP') ?? request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ?? 'unknown';
  const waitSec = (opts.limiter ?? defaultLimiter).check(ip, now);
  if (waitSec > 0) {
    return jsonError(`Please wait ${waitSec} seconds before sending another report.`, 429, {
      'Retry-After': String(waitSec),
    });
  }

  const origin = request.headers.get('Origin') ?? '';
  const fetchFn = opts.fetchFn ?? fetch;
  const ok = extracted.screenshot
    ? await sendPhotoReport(fetchFn, token, chatId, checked.payload, origin, extracted.screenshot)
    : await sendTextReport(fetchFn, token, chatId, formatTelegramMessage(checked.payload, origin));

  if (!ok) return jsonError("Couldn't deliver feedback right now. Please try again later.", 502);
  return jsonOk();
}

/** Parses and validates raw fields; returns an error string or the cleaned payload. */
export function parsePayload(
  raw: unknown,
): string | { honeypot: true } | { honeypot: false; payload: FeedbackPayload } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return 'Expected a JSON object.';
  const obj = raw as Record<string, unknown>;

  if (typeof obj.website === 'string' && obj.website.trim().length > 0) return { honeypot: true };

  if (typeof obj.kind !== 'string' || !VALID_KINDS.has(obj.kind)) {
    return 'Choose a report type (bug, feedback, or suggestion).';
  }
  const message = cleanText(obj.message);
  if (message.length < MESSAGE_MIN) return `Please write at least ${MESSAGE_MIN} characters.`;
  if (message.length > MESSAGE_MAX) return `Message must be at most ${MESSAGE_MAX} characters.`;

  const contact = cleanText(obj.contact);
  if (contact.length > CONTACT_MAX) return `Contact info must be at most ${CONTACT_MAX} characters.`;

  const version = cleanText(obj.version).slice(0, VERSION_MAX);
  const meta = cleanText(obj.meta).slice(0, META_MAX);
  const captchaToken = cleanText(obj.captchaToken);
  const captchaAnswer = cleanText(obj.captchaAnswer);

  return {
    honeypot: false,
    payload: {
      kind: obj.kind as FeedbackKind,
      message,
      contact: contact || undefined,
      version: version || undefined,
      meta: meta || undefined,
      captchaToken,
      captchaAnswer,
    },
  };
}

/** Formats a validated report as plain text for Telegram (safe against all special characters). */
export function formatTelegramMessage(p: Pick<FeedbackPayload, 'kind' | 'message' | 'contact' | 'version' | 'meta'>, origin = ''): string {
  const header = `${KIND_LABELS[p.kind]} · TekBloom${p.version ? ` v${p.version}` : ''}`;
  const lines = [header];
  if (origin) lines.push(`From: ${origin}`);
  if (p.contact) lines.push(`Contact: ${p.contact}`);
  lines.push('', p.message);
  if (p.meta) lines.push('', '--- System & game info ---', p.meta);

  const full = lines.join('\n');
  return full.length <= TELEGRAM_MAX_TEXT ? full : `${full.slice(0, TELEGRAM_MAX_TEXT - 1)}…`;
}

async function sendTextReport(
  fetchFn: typeof fetch,
  token: string,
  chatId: string,
  text: string,
  replyToMessageId?: number,
): Promise<boolean> {
  try {
    const payload: Record<string, unknown> = {
      chat_id: chatId,
      text,
      link_preview_options: { is_disabled: true },
    };
    if (replyToMessageId !== undefined) payload.reply_parameters = { message_id: replyToMessageId };
    const r = await fetchFn(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!r.ok) {
      console.error('Telegram sendMessage error:', r.status);
      return false;
    }
    const body = (await r.json().catch(() => null)) as { ok?: boolean } | null;
    return Boolean(body?.ok);
  } catch (err) {
    console.error('Telegram sendMessage failed:', err instanceof Error ? err.message : 'unknown');
    return false;
  }
}

async function sendPhotoReport(
  fetchFn: typeof fetch,
  token: string,
  chatId: string,
  p: FeedbackPayload,
  origin: string,
  shot: ScreenshotFile,
): Promise<boolean> {
  const full = formatTelegramMessage(p, origin);
  const fitsCaption = full.length <= TELEGRAM_MAX_CAPTION;
  const caption = fitsCaption ? full : buildShortCaption(p, origin);

  const form = new FormData();
  form.set('chat_id', chatId);
  form.set('caption', caption);
  form.set('photo', new Blob([shot.bytes], { type: shot.type }), shot.name);

  let photoMessageId: number | undefined;
  try {
    const r = await fetchFn(`https://api.telegram.org/bot${token}/sendPhoto`, {
      method: 'POST',
      body: form,
    });
    if (!r.ok) {
      console.error('Telegram sendPhoto error:', r.status);
      return false;
    }
    const body = (await r.json().catch(() => null)) as { ok?: boolean; result?: { message_id?: number } } | null;
    if (!body?.ok) return false;
    photoMessageId = body.result?.message_id;
  } catch (err) {
    console.error('Telegram sendPhoto failed:', err instanceof Error ? err.message : 'unknown');
    return false;
  }

  if (fitsCaption) return true;
  return sendTextReport(fetchFn, token, chatId, full, photoMessageId);
}

function buildShortCaption(p: FeedbackPayload, origin: string): string {
  const lines = [`${KIND_LABELS[p.kind]} · TekBloom${p.version ? ` v${p.version}` : ''}`];
  if (origin) lines.push(`From: ${origin}`);
  if (p.contact) lines.push(`Contact: ${p.contact}`);
  lines.push('', p.message);
  const text = lines.join('\n');
  if (text.length <= TELEGRAM_MAX_CAPTION) return text;
  return `${text.slice(0, TELEGRAM_MAX_CAPTION - 1)}…`;
}

async function extractSubmission(
  request: Request,
): Promise<string | { raw: unknown; screenshot: ScreenshotFile | null }> {
  const ct = (request.headers.get('Content-Type') ?? '').toLowerCase();
  const contentLen = Number(request.headers.get('Content-Length'));

  if (ct.includes('multipart/form-data')) {
    if (Number.isFinite(contentLen) && contentLen > MAX_MULTIPART_BYTES) return 'Report or screenshot is too large.';
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return 'Could not read multipart form data.';
    }
    const raw: Record<string, string> = {};
    for (const key of ['kind', 'message', 'contact', 'version', 'meta', 'captchaToken', 'captchaAnswer', 'website']) {
      const v = form.get(key);
      if (typeof v === 'string') raw[key] = v;
    }
    const file = form.get('screenshot');
    let screenshot: ScreenshotFile | null = null;
    if (file !== null && typeof file !== 'string') {
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (bytes.byteLength > MAX_IMAGE_BYTES) return 'Screenshot is too large (max 1.5 MB).';
      if (bytes.byteLength > 0) {
        const type = detectImageMime(bytes);
        if (!type) return 'Screenshot must be a JPEG, PNG, or WebP image.';
        const ext = type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg';
        screenshot = { bytes, type, name: `tekbloom-report.${ext}` };
      }
    }
    return { raw, screenshot };
  }

  if (Number.isFinite(contentLen) && contentLen > MAX_JSON_BYTES) return 'Report is too large.';
  const buf = await request.arrayBuffer();
  if (buf.byteLength > MAX_JSON_BYTES) return 'Report is too large.';
  try {
    return { raw: JSON.parse(new TextDecoder().decode(buf)), screenshot: null };
  } catch {
    return 'Invalid JSON body.';
  }
}

/** Magic-byte sniff so only genuine JPEG, PNG, or WebP images are ever forwarded. */
export function detectImageMime(bytes: Uint8Array): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return 'image/png';
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) {
    return 'image/webp';
  }
  return null;
}

function captchaSecret(env: FeedbackEnv): string | null {
  const s = (env.CAPTCHA_SECRET ?? env.TELEGRAM_BOT_TOKEN)?.trim();
  return s || null;
}

function cleanText(v: unknown): string {
  if (typeof v !== 'string') return '';
  return v.replace(/\r\n?/g, '\n').trim();
}

function jsonOk(): Response {
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

function jsonError(error: string, status: number, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify({ ok: false, error }), {
    status,
    headers: { 'Content-Type': 'application/json', ...extra },
  });
}

function jsonDisabled(): Response {
  return new Response(JSON.stringify({ ok: false, disabled: true, error: FEEDBACK_DISABLED_MSG }), {
    status: 503,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}
