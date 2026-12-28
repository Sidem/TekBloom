// @ts-expect-error: the project has no Node types, and only this file runs in Node
import { existsSync, readdirSync, statSync } from 'node:fs';
import { defineConfig } from 'vite';
import pkg from './package.json' with { type: 'json' };

/** What a first visit downloads before a world opens (web/src/assets.ts), unpacked: the whole of the loading bar. */
function downloadBytes(): number {
  const art = (readdirSync('web/src/art') as string[]).filter((name) => /^(pack_.*\.(webp|png)|hybrid-meshes\.bin)$/.test(name));
  const files = ['web/src/wasm/engine_bg.wasm', ...art.map((name) => `web/src/art/${name}`)];
  return files.reduce((sum, file) => sum + (existsSync(file) ? statSync(file).size : 0), 0);
}

export default defineConfig({
  root: 'web',
  // The game's version (rule: docs/DECISIONS.md, "Version numbers"); read in TS as `VERSION` (ui/patch-notes.ts).
  define: { __APP_VERSION__: JSON.stringify(pkg.version), __DOWNLOAD_BYTES__: String(downloadBytes()) },
  // Relative asset URLs, so the build works from any sub-path (e.g. GitHub Pages' /<repo>/).
  base: './',
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    target: 'es2022',
  },
  server: {
    port: 5173,
    strictPort: false,
  },
});
