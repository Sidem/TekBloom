// Shared immutable Sculta asset request: the world renderer and inventory/wiki icons use the same bytes.
import { fetchCounted } from '../download.ts';

const PACK_URL = new URL('../art/hybrid-meshes.bin', import.meta.url).href;
let loading: Promise<ArrayBuffer> | undefined;
export function fetchMeshPack(): Promise<ArrayBuffer> {
  return loading ??= fetchCounted(PACK_URL).then((response) => {
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.arrayBuffer();
  });
}
