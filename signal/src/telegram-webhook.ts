/**
 * Telegram Bot webhook handler (`POST /telegram/webhook`) for toggling the in-game feedback kill
 * switch straight from your private chat with the bot.
 *
 * Security:
 *  1. Requires `X-Telegram-Bot-Api-Secret-Token` to match `deriveWebhookSecret(token)` (or an
 *     explicit `TELEGRAM_WEBHOOK_SECRET`), compared in constant time.
 *  2. Accepts commands ONLY when both `message.chat.id` and `message.from.id` match
 *     `TELEGRAM_CHAT_ID` (your private DM with the bot). Any other chat or sender is ignored.
 *
 * Commands: `/off`, `/on`, `/status`, `/help`.
 */

import type { FeedbackSwitch } from './control.ts';

export interface WebhookEnv {
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
  /** Optional explicit webhook secret; defaults to SHA-256("tekbloom-tg-webhook:" + TELEGRAM_BOT_TOKEN). */
  TELEGRAM_WEBHOOK_SECRET?: string;
}

export interface WebhookOptions {
  control?: FeedbackSwitch;
  fetchFn?: typeof fetch;
  now?: () => number;
}

interface TelegramUpdate {
  message?: {
    text?: string;
    chat?: { id?: number | string };
    from?: { id?: number | string };
  };
}

/** Deterministic 64-char hex secret used by both the Worker and `signal/set-webhook.mjs`. */
export async function deriveWebhookSecret(botToken: string): Promise<string> {
  const bytes = new TextEncoder().encode(`tekbloom-tg-webhook:${botToken.trim()}`);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Handles incoming Telegram Bot webhook updates on `POST /telegram/webhook`. */
export async function handleTelegramWebhook(
  request: Request,
  env: WebhookEnv,
  opts: WebhookOptions = {},
): Promise<Response> {
  const token = env.TELEGRAM_BOT_TOKEN?.trim();
  const ownerId = env.TELEGRAM_CHAT_ID?.trim();
  if (!token || !ownerId || !opts.control) {
    return new Response('not configured', { status: 503 });
  }

  const expectedSecret = env.TELEGRAM_WEBHOOK_SECRET?.trim() || (await deriveWebhookSecret(token));
  const providedSecret = request.headers.get('X-Telegram-Bot-Api-Secret-Token') ?? '';
  if (!providedSecret || !timingSafeEqual(providedSecret, expectedSecret)) {
    return new Response('forbidden', { status: 403 });
  }

  let update: TelegramUpdate;
  try {
    update = (await request.json()) as TelegramUpdate;
  } catch {
    return new Response('bad json', { status: 400 });
  }

  const msg = update.message;
  const text = typeof msg?.text === 'string' ? msg.text.trim() : '';
  const chatId = msg?.chat?.id !== undefined ? String(msg.chat.id) : '';
  const fromId = msg?.from?.id !== undefined ? String(msg.from.id) : '';

  // Silently return 200 for non-owner chats or non-text updates so Telegram never retries them.
  if (!text || chatId !== ownerId || fromId !== ownerId) {
    return jsonOk();
  }

  const cmd = parseCommand(text);
  const now = (opts.now ?? Date.now)();
  let reply: string;

  if (cmd === 'off') {
    await opts.control.setDisabled(true, now);
    reply = '🛑 Feedback is now OFF.\nPlayers trying to send feedback will be told it is temporarily disabled.\nSend /on to turn it back on.';
  } else if (cmd === 'on') {
    await opts.control.setDisabled(false, now);
    reply = '✅ Feedback is now ON.\nPlayers can send bug reports and feedback again.';
  } else if (cmd === 'status') {
    const state = await opts.control.getState();
    if (state.disabled) {
      const since = state.updatedAt ? ` (since ${new Date(state.updatedAt).toISOString()})` : '';
      reply = `🛑 Feedback is currently OFF${since}.\nSend /on to re-enable.`;
    } else {
      reply = '✅ Feedback is currently ON.\nSend /off to pause it.';
    }
  } else {
    reply = [
      'TekBloom feedback controls:',
      '/off — pause in-game feedback immediately',
      '/on — re-enable in-game feedback',
      '/status — check whether feedback is ON or OFF',
    ].join('\n');
  }

  const fetchFn = opts.fetchFn ?? fetch;
  await fetchFn(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: ownerId,
      text: reply,
      link_preview_options: { is_disabled: true },
    }),
  }).catch(() => {});

  return jsonOk();
}

/** Extracts the base slash command (`/off`, `/on@MyBot`, `/status`) or null. */
export function parseCommand(text: string): 'off' | 'on' | 'status' | 'help' | null {
  const first = text.trim().split(/\s+/)[0].toLowerCase().replace(/@[a-z0-9_]+$/i, '');
  if (first === '/off' || first === '/disable' || first === '/pause' || first === '/stop') return 'off';
  if (first === '/on' || first === '/enable' || first === '/resume') return 'on';
  if (first === '/status') return 'status';
  if (first === '/help' || first === '/start') return 'help';
  return null;
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function jsonOk(): Response {
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}
