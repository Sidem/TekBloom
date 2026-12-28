// Counts the bytes of the big downloads (engine, textures, models) as they arrive, for the loading bar. Bytes are counted
// unpacked, so a host that compresses files needs no special case: the whole is `__DOWNLOAD_BYTES__` (vite.config.ts), the
// files' sizes on disk. To put another file on the bar: fetch it with `fetchCounted` and add it to that sum.

let received = 0;

/** Bytes received so far by every `fetchCounted`. */
export const downloaded = (): number => received;

/** `fetch` whose body is counted while it streams in. */
export async function fetchCounted(url: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(url, init);
  if (!response.ok || !response.body) return response;
  const count = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, out) {
      received += chunk.byteLength;
      out.enqueue(chunk);
    },
  });
  // The headers go along: WebAssembly's streaming compiler and `createImageBitmap` go by the content type.
  return new Response(response.body.pipeThrough(count), { status: response.status, headers: response.headers });
}
