// Tests for in-game feedback and bug reporting: signed SVG CAPTCHA generation/verification
// (`signal/src/captcha.ts`), multipart photo + text Telegram delivery (`signal/src/feedback.ts`),
// and client validation, diagnostics, challenge fetch and FormData upload (`web/src/net/feedback.ts`).

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CHALLENGE_TTL_MS,
  generateChallenge,
  MIN_SOLVE_MS,
  renderCaptchaSvg,
  UsedNonces,
  verifyChallenge,
} from '../../signal/src/captcha.ts';
import {
  detectImageMime,
  FEEDBACK_DISABLED_MSG,
  formatTelegramMessage,
  handleFeedback,
  handleFeedbackChallenge,
  MAX_IMAGE_BYTES,
  MAX_JSON_BYTES,
  parsePayload,
  RateLimiter,
} from '../../signal/src/feedback.ts';
import {
  deriveWebhookSecret,
  handleTelegramWebhook,
  parseCommand,
} from '../../signal/src/telegram-webhook.ts';
import {
  FeedbackDisabledError,
  fetchCaptchaChallenge,
  formatDetails,
  MESSAGE_MAX,
  sendFeedback,
  validateFeedback,
} from '../src/net/feedback.ts';
import { stripExternalUrls, wrapForeignSvg } from '../src/ui/dom-snap.ts';

const SECRET = '123:SECRET_TOKEN';
const ENV = { TELEGRAM_BOT_TOKEN: SECRET, TELEGRAM_CHAT_ID: '987654321' };
const FAKE_JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
const FAKE_PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const FAKE_WEBP = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50]);

function makeJsonReq(body, headers = {}) {
  const raw = typeof body === 'string' ? body : JSON.stringify(body);
  return new Request('https://opencraft-signal.opencraft.workers.dev/feedback', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.10', ...headers },
    body: raw,
  });
}

function makeFormReq(fields, screenshot = null, headers = {}) {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) {
    if (v !== undefined) form.set(k, v);
  }
  if (screenshot) form.set('screenshot', screenshot, 'shot.jpg');
  return new Request('https://opencraft-signal.opencraft.workers.dev/feedback', {
    method: 'POST',
    headers: { 'CF-Connecting-IP': '203.0.113.10', ...headers },
    body: form,
  });
}

test('CAPTCHA renders path-only SVG and never leaks the answer in SVG or token', async () => {
  const svg = renderCaptchaSvg('K7M4');
  assert.ok(svg.startsWith('<svg '));
  assert.ok(svg.includes('<path '));
  assert.ok(!svg.includes('<text'), 'no plaintext <text> nodes');
  assert.ok(!svg.includes('K7M4'));

  const ch = await generateChallenge(SECRET, 1_000_000, 'K7M4');
  assert.ok(ch.image.startsWith('data:image/svg+xml;base64,'));
  assert.ok(!ch.token.includes('K7M4'));
});

test('CAPTCHA verifies valid codes and blocks wrong, too-fast, expired, tampered and replayed tokens', async () => {
  const t0 = 1_000_000;
  const ch = await generateChallenge(SECRET, t0, 'K7M4');
  const nonces = new UsedNonces();

  // Too fast (< MIN_SOLVE_MS).
  assert.match(
    (await verifyChallenge(SECRET, ch.token, 'K7M4', t0 + MIN_SOLVE_MS - 100, nonces)) ?? '',
    /too fast/i,
  );
  // Wrong answer.
  assert.match(
    (await verifyChallenge(SECRET, ch.token, 'AAAA', t0 + 5_000, nonces)) ?? '',
    /did not match/i,
  );
  // Expired.
  assert.match(
    (await verifyChallenge(SECRET, ch.token, 'K7M4', t0 + CHALLENGE_TTL_MS + 1, nonces)) ?? '',
    /expired/i,
  );
  // Tampered timestamp.
  const parts = ch.token.split('.');
  const tampered = `${parts[0]}.${parts[1]}.${Number(parts[2]) + 99999}.${parts[3]}`;
  assert.match(
    (await verifyChallenge(SECRET, tampered, 'K7M4', t0 + 5_000, nonces)) ?? '',
    /did not match/i,
  );
  // Valid (case-insensitive, with whitespace).
  assert.equal(await verifyChallenge(SECRET, ch.token, ' k7m4 ', t0 + 5_000, nonces), null);
  // Replay of the exact same nonce is blocked.
  assert.match(
    (await verifyChallenge(SECRET, ch.token, 'K7M4', t0 + 6_000, nonces)) ?? '',
    /already used/i,
  );
});

test('client validation checks message, contact, kind and 4-char CAPTCHA', () => {
  const base = { kind: 'bug', message: 'Conveyor belt stalled.', contact: '@player', captchaToken: 'tok', captchaAnswer: 'K7M4' };
  assert.equal(validateFeedback(base), null);
  assert.match(validateFeedback({ ...base, message: 'hi' }) ?? '', /at least 5/i);
  assert.match(validateFeedback({ ...base, message: 'a'.repeat(MESSAGE_MAX + 1) }) ?? '', /under/i);
  assert.match(validateFeedback({ ...base, captchaToken: '' }) ?? '', /security code/i);
  assert.match(validateFeedback({ ...base, captchaAnswer: 'AB' }) ?? '', /4-character/i);
});

test('client diagnostics includes machine, GPU, browser and recent errors', () => {
  const atTitle = formatDetails({
    version: '0.31.0',
    host: 'hexlife.itch.io',
    platform: 'Windows',
    browser: 'TestBrowser',
    gpu: 'NVIDIA RTX 4070',
    gpuKind: 'hardware',
    cores: 16,
    memoryGb: 8,
    window: [1280, 720],
    screen: [2560, 1440],
    ratio: 1.25,
    gameReport: '',
    errors: ['TypeError: oops (main.ts:42)'],
  });
  assert.ok(atTitle.includes('Platform: Windows'));
  assert.ok(atTitle.includes('Graphics: NVIDIA RTX 4070 (hardware)'));
  assert.ok(atTitle.includes('Computer: 16 cores, at least 8 GB'));
  assert.ok(atTitle.includes('Recent errors:\n- TypeError: oops (main.ts:42)'));

  const inWorld = formatDetails({
    version: '0.31.0',
    host: 'hexlife.itch.io',
    platform: 'Windows',
    browser: 'TestBrowser',
    gpu: '',
    gpuKind: '',
    cores: 16,
    memoryGb: 8,
    window: [1280, 720],
    screen: [2560, 1440],
    ratio: 1,
    gameReport: 'TekBloom performance report\nGraphics: TestGPU',
    errors: [],
  });
  assert.ok(inWorld.includes('Graphics: TestGPU'));
  assert.ok(inWorld.includes('Platform: Windows'));
});

test('client fetchCaptchaChallenge and sendFeedback upload FormData with screenshot blob', async () => {
  const ch = await fetchCaptchaChallenge(
    async () => new Response(JSON.stringify({ token: 't1', image: 'data:image/svg+xml;base64,AA==', expiresAt: 9999 }), { status: 200 }),
    'https://example.test/feedback/challenge',
  );
  assert.equal(ch.token, 't1');

  let receivedForm = null;
  await sendFeedback(
    {
      kind: 'bug',
      message: 'Belt bends backwards here.',
      contact: '@me',
      version: '0.31.0',
      meta: 'Graphics: RTX',
      captchaToken: 't1',
      captchaAnswer: 'k7m4',
      screenshot: new Blob([FAKE_JPEG], { type: 'image/jpeg' }),
    },
    async (_url, init) => {
      receivedForm = init?.body;
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    },
    'https://example.test/feedback',
  );
  assert.ok(receivedForm instanceof FormData);
  assert.equal(receivedForm.get('captchaAnswer'), 'K7M4');
  assert.equal(receivedForm.get('kind'), 'bug');
  assert.ok(receivedForm.get('screenshot') instanceof File);
});

test('image magic-byte detection accepts JPEG, PNG and WebP and rejects arbitrary files', () => {
  assert.equal(detectImageMime(FAKE_JPEG), 'image/jpeg');
  assert.equal(detectImageMime(FAKE_PNG), 'image/png');
  assert.equal(detectImageMime(FAKE_WEBP), 'image/webp');
  assert.equal(detectImageMime(new TextEncoder().encode('<script>alert(1)</script>')), null);
});

test('Worker forwards short screenshot report in one sendPhoto call', async () => {
  const t0 = 2_000_000;
  const ch = await generateChallenge(SECRET, t0, 'A9C2');
  const calls = [];
  const res = await handleFeedback(
    makeFormReq(
      {
        kind: 'bug',
        message: 'Floating tree near iron vein.',
        contact: '@tester',
        version: '0.31.0',
        meta: 'Graphics: RTX',
        captchaToken: ch.token,
        captchaAnswer: 'a9c2',
      },
      new Blob([FAKE_JPEG], { type: 'image/jpeg' }),
      { Origin: 'https://html-classic.itch.zone' },
    ),
    ENV,
    {
      limiter: new RateLimiter(),
      nonces: new UsedNonces(),
      now: () => t0 + 5_000,
      fetchFn: async (url, init) => {
        calls.push({ url: String(url), body: init?.body });
        return new Response(JSON.stringify({ ok: true, result: { message_id: 77 } }), { status: 200 });
      },
    },
  );

  assert.equal(res.status, 200);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, `https://api.telegram.org/bot${SECRET}/sendPhoto`);
  assert.ok(calls[0].body instanceof FormData);
  assert.equal(calls[0].body.get('chat_id'), '987654321');
  assert.ok(String(calls[0].body.get('caption')).includes('Floating tree near iron vein.'));
  assert.ok(String(calls[0].body.get('caption')).includes('Graphics: RTX'));
});

test('Worker sends sendPhoto + threaded sendMessage when report + system info exceed caption limit', async () => {
  const t0 = 3_000_000;
  const ch = await generateChallenge(SECRET, t0, 'P4W8');
  const calls = [];
  const longMeta = 'Diag line '.repeat(140);
  const res = await handleFeedback(
    makeFormReq(
      {
        kind: 'bug',
        message: 'Stutter after placing 200 miners.',
        version: '0.31.0',
        meta: longMeta,
        captchaToken: ch.token,
        captchaAnswer: 'P4W8',
      },
      new Blob([FAKE_PNG], { type: 'image/png' }),
    ),
    ENV,
    {
      limiter: new RateLimiter(),
      nonces: new UsedNonces(),
      now: () => t0 + 5_000,
      fetchFn: async (url, init) => {
        calls.push({ url: String(url), body: init?.body });
        return new Response(JSON.stringify({ ok: true, result: { message_id: 123 } }), { status: 200 });
      },
    },
  );

  assert.equal(res.status, 200);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].url, `https://api.telegram.org/bot${SECRET}/sendPhoto`);
  assert.equal(calls[1].url, `https://api.telegram.org/bot${SECRET}/sendMessage`);
  const followUp = JSON.parse(String(calls[1].body));
  assert.deepEqual(followUp.reply_parameters, { message_id: 123 });
  assert.ok(followUp.text.includes('--- System & game info ---'));
});

test('Worker enforces invalid image, oversized image, honeypot, challenge endpoint, rate limit and 502 masking', async () => {
  assert.equal((await handleFeedbackChallenge({})).status, 503);
  const chRes = await handleFeedbackChallenge(ENV, { now: () => 5_000_000 });
  assert.equal(chRes.status, 200);
  const chJson = await chRes.json();
  assert.ok(chJson.token && chJson.image.startsWith('data:image/svg+xml;base64,'));

  // Non-image bytes rejected.
  const badImg = await handleFeedback(
    makeFormReq(
      { kind: 'bug', message: 'Valid text here.', captchaToken: chJson.token, captchaAnswer: 'AAAA' },
      new Blob(['not an image'], { type: 'image/jpeg' }),
    ),
    ENV,
    { limiter: new RateLimiter(), nonces: new UsedNonces() },
  );
  assert.equal(badImg.status, 400);

  // Oversized image rejected with 413.
  const bigBytes = new Uint8Array(MAX_IMAGE_BYTES + 16);
  bigBytes.set(FAKE_JPEG);
  const bigRes = await handleFeedback(
    makeFormReq(
      { kind: 'bug', message: 'Valid text here.', captchaToken: chJson.token, captchaAnswer: 'AAAA' },
      new Blob([bigBytes], { type: 'image/jpeg' }),
    ),
    ENV,
    { limiter: new RateLimiter(), nonces: new UsedNonces() },
  );
  assert.equal(bigRes.status, 413);

  // Oversized JSON rejected with 413.
  assert.equal((await handleFeedback(makeJsonReq('x'.repeat(MAX_JSON_BYTES + 10)), ENV)).status, 413);

  // Honeypot returns 200 without calling Telegram or requiring CAPTCHA.
  let called = false;
  const hp = await handleFeedback(
    makeJsonReq({ kind: 'bug', message: 'spam', website: 'http://spam.example' }),
    ENV,
    { fetchFn: async () => ((called = true), new Response('{"ok":true}')) },
  );
  assert.equal(hp.status, 200);
  assert.equal(called, false);

  // Rate limit + Telegram error never leaks token.
  const limiter = new RateLimiter();
  const nonces = new UsedNonces();
  const t0 = 6_000_000;
  const c1 = await generateChallenge(SECRET, t0, 'H2K9');
  const c2 = await generateChallenge(SECRET, t0, 'R5T3');
  const okFetch = async () => new Response(JSON.stringify({ ok: true }), { status: 200 });

  assert.equal(
    (await handleFeedback(
      makeJsonReq({ kind: 'bug', message: 'First bug report.', captchaToken: c1.token, captchaAnswer: 'H2K9' }),
      ENV,
      { limiter, nonces, fetchFn: okFetch, now: () => t0 + 4_000 },
    )).status,
    200,
  );
  assert.equal(
    (await handleFeedback(
      makeJsonReq({ kind: 'bug', message: 'Second too fast.', captchaToken: c2.token, captchaAnswer: 'R5T3' }),
      ENV,
      { limiter, nonces, fetchFn: okFetch, now: () => t0 + 8_000 },
    )).status,
    429,
  );

  const c3 = await generateChallenge(SECRET, t0, 'M6V2');
  const badTg = await handleFeedback(
    makeJsonReq({ kind: 'bug', message: 'Trigger Telegram failure.', captchaToken: c3.token, captchaAnswer: 'M6V2' }),
    ENV,
    {
      limiter: new RateLimiter(),
      nonces: new UsedNonces(),
      now: () => t0 + 5_000,
      fetchFn: async () => new Response('Unauthorized', { status: 401 }),
    },
  );
  assert.equal(badTg.status, 502);
  assert.ok(!(await badTg.text()).includes(SECRET));
});

test('parsePayload and Telegram message formatter handle edge cases safely', () => {
  assert.equal(typeof parsePayload(null), 'string');
  const msg = formatTelegramMessage({ kind: 'bug', message: 'm'.repeat(2500), meta: 'd'.repeat(2500) });
  assert.ok(msg.length <= 4000);
  assert.ok(msg.endsWith('…'));
});

test('DOM screenshot SVG wrapper keeps data URLs, strips external URLs, rewrites :root and escapes CDATA', () => {
  assert.equal(stripExternalUrls('background: url("https://evil.example/a.png")'), 'background: none');
  assert.equal(stripExternalUrls('background: url("data:image/png;base64,AA==")'), 'background: url("data:image/png;base64,AA==")');
  const svg = wrapForeignSvg(1280, 720, ':root { --accent: #fa9549; } .a > .b { content: "]]>"; }', '<body><div id="hud">ok</div></body>');
  assert.ok(svg.includes(':root, html, body { --accent: #fa9549; }'));
  assert.ok(svg.includes(']]]]><![CDATA[>'));
  assert.ok(svg.includes('<html xmlns="http://www.w3.org/1999/xhtml">'));
  assert.ok(svg.includes('<div id="hud">ok</div>'));
});

test('Telegram webhook kill switch authorizes only owner + secret and toggles feedback OFF and ON', async () => {
  let state = { disabled: false, updatedAt: null };
  const control = {
    async getState() {
      return state;
    },
    async setDisabled(disabled, now = Date.now()) {
      state = { disabled, updatedAt: now };
      return state;
    },
  };
  const secret = await deriveWebhookSecret(SECRET);
  const replies = [];
  const captureFetch = async (_url, init) => {
    replies.push(JSON.parse(String(init?.body)));
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  };
  const webhookReq = (update, headerSecret = secret) =>
    new Request('https://opencraft-signal.opencraft.workers.dev/telegram/webhook', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(headerSecret ? { 'X-Telegram-Bot-Api-Secret-Token': headerSecret } : {}),
      },
      body: JSON.stringify(update),
    });

  assert.equal(parseCommand('/OFF@MyBot'), 'off');
  assert.equal(parseCommand('/on'), 'on');
  assert.equal(parseCommand('/status'), 'status');

  // Missing or wrong webhook secret is rejected with 403.
  assert.equal((await handleTelegramWebhook(webhookReq({}, ''), ENV, { control })).status, 403);
  assert.equal((await handleTelegramWebhook(webhookReq({}, 'wrong'), ENV, { control })).status, 403);

  // Someone else's Telegram chat/user ID is ignored without toggling state.
  const intruder = await handleTelegramWebhook(
    webhookReq({ message: { text: '/off', chat: { id: 111 }, from: { id: 111 } } }),
    ENV,
    { control, fetchFn: captureFetch },
  );
  assert.equal(intruder.status, 200);
  assert.equal((await control.getState()).disabled, false);
  assert.equal(replies.length, 0);

  // Owner sends /off -> feedback immediately turns OFF and bot confirms.
  const offRes = await handleTelegramWebhook(
    webhookReq({ message: { text: '/off', chat: { id: 987654321 }, from: { id: 987654321 } } }),
    ENV,
    { control, fetchFn: captureFetch, now: () => 9_000_000 },
  );
  assert.equal(offRes.status, 200);
  assert.equal((await control.getState()).disabled, true);
  assert.match(replies[0].text, /OFF/);

  // While OFF, both challenge and submit endpoints return 503 { disabled: true }.
  const chOff = await handleFeedbackChallenge(ENV, { control });
  assert.equal(chOff.status, 503);
  const chOffBody = await chOff.json();
  assert.equal(chOffBody.disabled, true);
  assert.equal(chOffBody.error, FEEDBACK_DISABLED_MSG);

  let telegramSent = false;
  const subOff = await handleFeedback(
    makeJsonReq({ kind: 'bug', message: 'Valid bug report.', captchaToken: 'x', captchaAnswer: 'AAAA' }),
    ENV,
    { control, fetchFn: async () => ((telegramSent = true), new Response('{"ok":true}')) },
  );
  assert.equal(subOff.status, 503);
  assert.equal((await subOff.json()).disabled, true);
  assert.equal(telegramSent, false);

  // Client surfaces FeedbackDisabledError on both challenge and send.
  await assert.rejects(
    fetchCaptchaChallenge(
      async () => new Response(JSON.stringify({ ok: false, disabled: true, error: FEEDBACK_DISABLED_MSG }), { status: 503 }),
      'https://example.test/feedback/challenge',
    ),
    (err) => err instanceof FeedbackDisabledError && err.message === FEEDBACK_DISABLED_MSG,
  );
  await assert.rejects(
    sendFeedback(
      { kind: 'bug', message: 'Valid message.', contact: '', version: '0.32.3', meta: '', captchaToken: 't', captchaAnswer: 'AAAA' },
      async () => new Response(JSON.stringify({ ok: false, disabled: true, error: FEEDBACK_DISABLED_MSG }), { status: 503 }),
      'https://example.test/feedback',
    ),
    (err) => err instanceof FeedbackDisabledError,
  );

  // Owner sends /status -> reports OFF; sends /on -> re-enables feedback.
  await handleTelegramWebhook(
    webhookReq({ message: { text: '/status', chat: { id: 987654321 }, from: { id: 987654321 } } }),
    ENV,
    { control, fetchFn: captureFetch },
  );
  assert.match(replies[1].text, /currently OFF/);

  await handleTelegramWebhook(
    webhookReq({ message: { text: '/on', chat: { id: 987654321 }, from: { id: 987654321 } } }),
    ENV,
    { control, fetchFn: captureFetch },
  );
  assert.equal((await control.getState()).disabled, false);
  assert.match(replies[2].text, /now ON/);
  assert.equal((await handleFeedbackChallenge(ENV, { control })).status, 200);
});
