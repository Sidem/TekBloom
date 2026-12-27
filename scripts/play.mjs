// Serves a finished build of the game as it is now, for playing and reviewing: nothing is watched, so edits (yours, an
// agent's, a wasm build) never reload the page. Run it again to get newer changes. The port is the dev server's, so
// both show the same saved worlds.
//   npm run play                 this computer only
//   npm run play -- --host       also other computers on the local network
//   npm run play -- --no-wasm    keep the wasm that is there (faster when no Rust changed)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, preview } from 'vite';
import { buildWasm } from './build-wasm.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const configFile = path.join(root, 'vite.config.ts');
// Its own folder: `vite build` empties `dist` while somebody plays.
const outDir = path.join(root, 'target', 'play');

if (!process.argv.includes('--no-wasm') && !(await buildWasm())) {
  console.error('The wasm build failed; fix the errors above and run again.');
  process.exit(1);
}
await build({ configFile, logLevel: 'warn', build: { outDir, emptyOutDir: true } });
const port = Number(process.env.PORT) || 5173;
const host = process.argv.includes('--host') || undefined;
const server = await preview({ configFile, build: { outDir }, preview: { port, host, strictPort: true } });
server.printUrls();
