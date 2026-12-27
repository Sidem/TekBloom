// One-command dev loop: builds the engine, serves the web app with Vite, and rebuilds the wasm
// (followed by a full page reload) whenever anything under crates/ changes.
//   npm run dev            release wasm (recommended; the debug build is too slow to play)
//   npm run dev -- --dev   debug wasm
//   npm run dev -- --host  also open to other computers on the local network (they can read the project's files too)
// To play without reloads while files change: npm run play (scripts/play.mjs).
import { statSync, watch } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { buildWasm } from './build-wasm.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dev = process.argv.includes('--dev');
const host = process.argv.includes('--host') || undefined;

/** When the last build began (ms). */
let began = Date.now();
if (!(await buildWasm({ dev }))) {
  console.error('Initial wasm build failed; fix the errors above and run again.');
  process.exit(1);
}

// PORT overrides the configured port, so several dev servers can run side by side.
const port = Number(process.env.PORT) || undefined;
const server = await createServer({ configFile: path.join(root, 'vite.config.ts'), server: { port, host } });
await server.listen();
server.printUrls();

let timer = null;
let building = false;
let queued = false;

async function rebuild() {
  if (building) {
    queued = true;
    return;
  }
  building = true;
  began = Date.now();
  console.log('\n[tekbloom] Rust changed, rebuilding wasm...');
  const ok = await buildWasm({ dev });
  building = false;
  if (ok) {
    console.log('[tekbloom] wasm rebuilt, reloading page');
    server.ws.send({ type: 'full-reload' });
  }
  if (queued) {
    queued = false;
    rebuild();
  }
}

/** Windows also reports files that were only read, which every build does with all of them: it would build forever. */
function written(file) {
  try {
    return statSync(path.join(root, 'crates', file)).mtimeMs >= began;
  } catch {
    return true; // deleted or renamed
  }
}

watch(path.join(root, 'crates'), { recursive: true }, (_event, file) => {
  if (!file || !/\.(rs|toml)$/.test(file) || !written(file)) return;
  clearTimeout(timer);
  timer = setTimeout(rebuild, 150);
});
