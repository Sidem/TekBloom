// Serves the phone test (web/src/phone/) on the local network: a finished build, a start page with the test worlds, and a log
// of what the phone measures. Plain http is enough: nothing the game needs asks for https.
//   npm run phone                          the two bench saves (artifacts/bench, here or in the main checkout)
//   npm run phone -- world.ocworld ...     other worlds
//   npm run phone -- --no-wasm             keep the wasm that is there (faster when no Rust changed)
// The phone's numbers go to target/phone-log.jsonl, one line each. Everyone on the network can open the page and these worlds.
import { execFileSync } from 'node:child_process';
import { appendFileSync, copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, preview } from 'vite';
import { buildWasm } from './build-wasm.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const configFile = path.join(root, 'vite.config.ts');
const outDir = path.join(root, 'target', 'phone');
const logFile = path.join(root, 'target', 'phone-log.jsonl');
const MAX_LOG_BYTES = 64 * 1024;

const given = process.argv.slice(2).filter((a) => !a.startsWith('--')).map((file) => path.resolve(file));
const saves = given.length ? given : benchSaves();
const missing = saves.filter((file) => !existsSync(file));
if (!saves.length || missing.length) {
  console.error(missing.length ? `Not found: ${missing.join(', ')}` : 'No bench saves found; name an .ocworld file.');
  process.exit(1);
}
if (!process.argv.includes('--no-wasm') && !(await buildWasm())) {
  console.error('The wasm build failed; fix the errors above and run again.');
  process.exit(1);
}
await build({ configFile, logLevel: 'warn', build: { outDir, emptyOutDir: true } });
mkdirSync(path.join(outDir, 'saves'), { recursive: true });
const names = saves.map((file) => {
  const name = path.basename(file, '.ocworld').replace(/[^\w-]/g, '_');
  copyFileSync(file, path.join(outDir, 'saves', `${name}.ocworld`));
  return name;
});

const port = Number(process.env.PORT) || 5175;
await preview({
  configFile,
  build: { outDir },
  preview: { port, host: true, strictPort: true },
  plugins: [{ name: 'phone-test', configurePreviewServer: (server) => void server.middlewares.use(answer) }],
});
for (const list of Object.values(networkInterfaces())) {
  for (const a of list ?? []) if (a.family === 'IPv4' && !a.internal) console.log(`On the phone: http://${a.address}:${port}/phone`);
}
console.log(`Numbers: ${logFile}`);

function benchSaves() {
  const git = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: root, encoding: 'utf8' }).trim();
  for (const checkout of [root, path.dirname(git)]) {
    const found = ['factory', 'newray'].map((name) => path.join(checkout, 'artifacts', 'bench', `${name}.ocworld`)).filter((file) => existsSync(file));
    if (found.length) return found;
  }
  return [];
}

/** The start page (the bare address leads there) and the log; the rest is the build's. */
function answer(req, res, next) {
  if (req.url === '/') return res.writeHead(302, { location: '/phone' }).end();
  const { pathname } = new URL(req.url, 'http://x');
  if (pathname === '/phone') return res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(startPage());
  if (pathname !== '/phone-log' || req.method !== 'POST') return next();
  let body = '';
  req.on('data', (part) => {
    body += part;
    if (body.length > MAX_LOG_BYTES) req.destroy();
  });
  req.on('end', () => {
    try {
      const line = { at: new Date().toISOString(), from: req.socket.remoteAddress, ...JSON.parse(body) };
      appendFileSync(logFile, `${JSON.stringify(line)}\n`);
      res.writeHead(204).end();
    } catch {
      res.writeHead(400).end();
    }
  });
}

function startPage() {
  const link = (query, text) => `<a href="/?${query}">${text}</a>`;
  return `<!doctype html><meta name="viewport" content="width=device-width"><title>TekBloom phone test</title>
<style>body{font:18px system-ui;background:#14161d;color:#eef0f4;padding:16px}a{display:block;margin:12px 0;padding:16px;border-radius:10px;background:#2a2f3a;color:#fa9549}</style>
<h1>Phone test</h1>
${names.map((name) => link(`touch&log&save=${name}`, `Play ${name}`)).join('\n')}
<p>If a world crashes while loading, the same with small textures:</p>
${names.map((name) => link(`touch&log&art=off&save=${name}`, `${name}, small textures`)).join('\n')}
<p>Your own world: open the title screen, then Worlds, then Import.</p>
${link('touch&log', 'Title screen')}`;
}
