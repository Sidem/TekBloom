// The browser of the scripted new player (scripts/new-player.mjs): serves a build, starts headless Chrome with a throwaway
// profile and talks to it over the DevTools protocol. Real mouse and key events come from the protocol, so the page's own
// handlers, buttons and rules about clicks run as for a player.
//
// Pointer lock is simulated inside the page (`LOCK`): a real one makes headless Chrome hold the mouse of whoever sits at
// this computer. It keeps the browser's rules the game depends on: a lock needs a recent click unless the page itself let go,
// Escape lets go and is not passed on, and while it holds every click goes to the canvas.

import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';

const CHROME = process.env.CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.opus': 'audio/ogg', '.json': 'application/json' };

export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const LOCK = `(() => {
  let held = null, byEscape = false;
  const changed = () => document.dispatchEvent(new Event('pointerlockchange'));
  Object.defineProperty(Document.prototype, 'pointerLockElement', { configurable: true, get: () => held });
  Element.prototype.requestPointerLock = async function () {
    if (byEscape && !navigator.userActivation.isActive) throw new DOMException('needs a click', 'NotAllowedError');
    [held, byEscape] = [this, false];
    changed();
  };
  Document.prototype.exitPointerLock = () => { if (held) { held = null; queueMicrotask(changed); } };
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !held) return;
    e.stopImmediatePropagation();
    [held, byEscape] = [null, true];
    changed();
  }, true);
  for (const type of ['mousedown', 'mouseup', 'click', 'contextmenu', 'pointerdown', 'pointerup']) {
    window.addEventListener(type, (e) => {
      if (!held || e.target === held) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      held.dispatchEvent(new e.constructor(type, e));
    }, true);
  }
  window.__look = (x, y) => held && document.dispatchEvent(new MouseEvent('mousemove', { movementX: x, movementY: y, bubbles: true }));
})()`;

export async function open(dist, { width, height }) {
  const server = http.createServer((req, res) => {
    const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html';
    try {
      const body = readFileSync(path.join(dist, rel));
      res.writeHead(200, { 'content-type': TYPES[path.extname(rel)] ?? 'application/octet-stream' }).end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const profile = mkdtempSync(path.join(tmpdir(), 'new-player-'));
  spawn(CHROME, ['--remote-debugging-port=0', `--user-data-dir=${profile}`, '--headless=new', '--no-first-run', '--no-default-browser-check',
    '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
    `--window-size=${width},${height}`, '--use-angle=d3d11', '--ignore-gpu-blocklist', 'about:blank'], { stdio: 'ignore' });
  let target;
  for (let i = 0; !target; i++) {
    if (i > 80) throw new Error('no browser');
    // Chrome picks a free port and writes it into the profile, so two runs at once never meet.
    target = await Promise.resolve().then(() => readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0])
      .then((port) => fetch(`http://127.0.0.1:${port}/json`)).then((r) => r.json()).then((l) => l.find((p) => p.type === 'page')).catch(() => null);
    if (!target) await wait(400);
  }
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((ok, no) => ((ws.onopen = ok), (ws.onerror = no)));

  const pending = new Map();
  /** What the page complained about: { at (ms), kind, text }. */
  const complaints = [];
  let nextId = 0;
  const send = (method, params = {}) => new Promise((r) => { const n = ++nextId; pending.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });
  const note = (kind, text) => complaints.push({ at: Date.now(), kind, text: String(text).slice(0, 400) });
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) return void (pending.get(d.id)?.(d), pending.delete(d.id));
    const p = d.params;
    if (d.method === 'Runtime.exceptionThrown') note('exception', p.exceptionDetails.exception?.description ?? p.exceptionDetails.text);
    else if (d.method === 'Runtime.consoleAPICalled' && ['error', 'warning', 'assert'].includes(p.type)) note(p.type, p.args.map((a) => a.value ?? a.description ?? a.type).join(' '));
    else if (d.method === 'Log.entryAdded' && ['error', 'warning'].includes(p.entry.level)) note(`log ${p.entry.level}`, `${p.entry.text} ${p.entry.url ?? ''}`);
    else if (d.method === 'Page.javascriptDialogOpening') {
      note('dialog', `${p.type}: ${p.message}`);
      void send('Page.handleJavaScriptDialog', { accept: true });
    }
  };
  for (const domain of ['Page', 'Runtime', 'Log']) await send(`${domain}.enable`);
  await send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: LOCK });

  return {
    url: `http://127.0.0.1:${server.address().port}/`,
    send,
    complaints,
    run: async (expression) => {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (r.result?.exceptionDetails || r.error) throw new Error(JSON.stringify(r.result?.exceptionDetails ?? r.error).slice(0, 600));
      return r.result.result.value;
    },
    shot: async () => Buffer.from((await send('Page.captureScreenshot', { format: 'jpeg', quality: 80 })).result.data, 'base64'),
    close: async () => {
      ws.close();
      // By the profile's name, not a process id: Chrome's first process hands over to others.
      spawnSync('powershell', ['-NoProfile', '-Command', `Get-CimInstance Win32_Process | ? { $_.CommandLine -like '*${path.basename(profile)}*' -and $_.Name -ne 'powershell.exe' } | % { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`]);
      server.close();
      await wait(1000);
      try { rmSync(profile, { recursive: true, force: true, maxRetries: 3 }); } catch { /* the OS clears its temp folder */ }
    },
  };
}
