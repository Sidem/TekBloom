// Registers the Telegram Bot webhook + slash commands (/off, /on, /status) for the TekBloom
// feedback kill switch. Uses the exact same derived secret as `signal/src/telegram-webhook.ts`
// (SHA-256 of "tekbloom-tg-webhook:" + bot token), so no extra Worker secret is required.
//   cd signal
//   npm run webhook
//   (or pass a custom Worker URL: npm run webhook -- https://opencraft-signal.<sub >.workers.dev)

import crypto from 'node:crypto';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';

const DEFAULT_BASE = 'https://opencraft-signal.opencraft.workers.dev';
const base = (process.argv[2] ?? DEFAULT_BASE).replace(/\/$/, '');
const webhookUrl = `${base}/telegram/webhook`;

let token = (process.env.TELEGRAM_BOT_TOKEN ?? '').trim();
if (!token) {
  const rl = readline.createInterface({ input, output });
  try {
    token = (await rl.question('Paste your TELEGRAM_BOT_TOKEN (from @BotFather): ')).trim();
  } finally {
    rl.close();
  }
}

if (!/^\d+:[A-Za-z0-9_-]{20,}$/.test(token)) {
  console.error('That does not look like a valid Telegram bot token.');
  process.exit(1);
}

const secretToken = crypto.createHash('sha256').update(`tekbloom-tg-webhook:${token}`).digest('hex');

const hookRes = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    url: webhookUrl,
    secret_token: secretToken,
    allowed_updates: ['message'],
    drop_pending_updates: true,
  }),
});
const hookJson = await hookRes.json();
if (!hookRes.ok || !hookJson.ok) {
  console.error('Failed to register webhook:', hookJson.description ?? hookRes.status);
  process.exit(1);
}
console.log(`ok: webhook registered -> ${webhookUrl}`);

const cmdRes = await fetch(`https://api.telegram.org/bot${token}/setMyCommands`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    commands: [
      { command: 'off', description: 'Pause in-game feedback immediately' },
      { command: 'on', description: 'Re-enable in-game feedback' },
      { command: 'status', description: 'Check whether feedback is ON or OFF' },
    ],
  }),
});
const cmdJson = await cmdRes.json();
if (!cmdRes.ok || !cmdJson.ok) {
  console.error('Warning: could not register slash menu commands:', cmdJson.description ?? cmdRes.status);
} else {
  console.log('ok: slash commands registered (/off, /on, /status)');
}

console.log('Done! Open your bot in Telegram and send /status to test.');
