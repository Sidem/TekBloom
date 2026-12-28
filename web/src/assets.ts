// Everything a world needs that is the same for every world: the engine, the art pack and the models. `loadAssets` starts all
// three at once when the page opens, so they arrive behind the title screen and picking a world waits only for the rest.

import { downloaded, fetchCounted } from './download';
import { type ArtPack, loadArtPack } from './render/art-pack';
import { prepareMeshIcons } from './ui/item-icon';
import init, { type InitOutput } from './wasm/engine.js';
import wasmUrl from './wasm/engine_bg.wasm?url';

declare const __DOWNLOAD_BYTES__: number;

export interface Assets {
  wasm: InitOutput;
  /** Rejected when the pack can't be read: `composeTextures` then keeps the engine's own textures and says so. */
  art: Promise<ArtPack>;
}

/** Resolves once everything is here; rejects only when the engine can't start, since a world opens without the rest. */
export async function loadAssets(): Promise<Assets> {
  const art = loadArtPack();
  const [wasm] = await Promise.all([init({ module_or_path: fetchCounted(wasmUrl) }), prepareMeshIcons(), art.catch(() => null)]);
  return { wasm, art };
}

/** How much of the downloads is here, 0 to 1. */
export function downloadedShare(): number {
  return Math.min(1, downloaded() / Math.max(1, __DOWNLOAD_BYTES__));
}
