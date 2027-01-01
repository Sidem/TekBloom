// Full-screen in-game screenshot compositor for Feedback (ui/feedback.ts): combines the live
// WebGL2 3D `#game` canvas with TekBloom's visible DOM UI (HUD, inventory, machine panels,
// research, world map, settings, or title screen) using an inline SVG `<foreignObject>` snapshot.
// Works with zero permission prompts and inside itch.io iframes (where `getDisplayMedia` is blocked).
// Pure helpers (`wrapForeignSvg`, `stripExternalUrls`) are exported for `web/test/feedback.test.mjs`.

export interface SnapOptions {
  /** Snapshot of the live WebGL2 `#game` canvas (2D canvas copy made right after `renderer.render`). */
  gameLayer?: HTMLCanvasElement | null;
  /** Omit `#menu` from the captured DOM (so `#hud` shows through when snapping from the Feedback tab). */
  hideMenu?: boolean;
  maxWidth?: number;
  maxHeight?: number;
}

const DEFAULT_MAX_W = 1280;
const DEFAULT_MAX_H = 720;
const SKIP_IDS = new Set(['game', 'loader']);
const SKIP_CLASSES = ['fba-modal', 'fb-snap-bar'];
const bgDataCache = new Map<string, string>();

/** Copies a WebGL2 canvas synchronously onto a 2D canvas (call right after `renderer.render`). */
export function copyWebGlCanvas(src: HTMLCanvasElement, maxW = DEFAULT_MAX_W, maxH = DEFAULT_MAX_H): HTMLCanvasElement | null {
  if (src.width === 0 || src.height === 0) return null;
  const scale = Math.min(1, maxW / src.width, maxH / src.height);
  const out = document.createElement('canvas');
  out.width = Math.max(1, Math.round(src.width * scale));
  out.height = Math.max(1, Math.round(src.height * scale));
  out.getContext('2d', { alpha: false })!.drawImage(src, 0, 0, out.width, out.height);
  return out;
}

/** Composites `gameLayer` (if any) with the visible DOM UI into a single 2D canvas. Never throws. */
export async function captureScreenCanvas(opts: SnapOptions = {}): Promise<HTMLCanvasElement> {
  const vw = Math.max(1, window.innerWidth);
  const vh = Math.max(1, window.innerHeight);
  const maxW = opts.maxWidth ?? DEFAULT_MAX_W;
  const maxH = opts.maxHeight ?? DEFAULT_MAX_H;
  const scale = Math.min(1, maxW / vw, maxH / vh);
  const out = document.createElement('canvas');
  out.width = Math.max(1, Math.round(vw * scale));
  out.height = Math.max(1, Math.round(vh * scale));
  const ctx = out.getContext('2d', { alpha: false })!;

  ctx.fillStyle = '#12181a';
  ctx.fillRect(0, 0, out.width, out.height);
  if (opts.gameLayer && opts.gameLayer.width > 0 && opts.gameLayer.height > 0) {
    ctx.drawImage(opts.gameLayer, 0, 0, out.width, out.height);
  }

  try {
    const css = collectDocumentCss(vw, vh, Boolean(opts.hideMenu));
    const clone = await cloneBodyForSnap(Boolean(opts.hideMenu));
    const bodyMarkup = new XMLSerializer().serializeToString(clone);
    const svg = wrapForeignSvg(vw, vh, css, bodyMarkup);
    const overlay = await loadSvgImage(svg);
    if (overlay) {
      ctx.drawImage(overlay, 0, 0, out.width, out.height);
      // Verify the overlay did not taint the canvas; if it somehow did, revert cleanly to gameLayer.
      if (isTainted(out)) {
        const safe = document.createElement('canvas');
        safe.width = out.width;
        safe.height = out.height;
        const sctx = safe.getContext('2d', { alpha: false })!;
        sctx.fillStyle = '#12181a';
        sctx.fillRect(0, 0, safe.width, safe.height);
        if (opts.gameLayer) sctx.drawImage(opts.gameLayer, 0, 0, safe.width, safe.height);
        return safe;
      }
    }
  } catch {
    // Keep the base 3D canvas cleanly if any browser quirk rejects foreignObject serialization.
  }
  return out;
}

/** Wraps serialized XHTML and CSS inside a self-contained SVG `<foreignObject>`. */
export function wrapForeignSvg(width: number, height: number, css: string, bodyXhtml: string): string {
  const safeCss = stripExternalUrls(css)
    .replace(/:root\b/g, ':root, html, body')
    .replaceAll(']]>', ']]]]><![CDATA[>');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
    `<foreignObject x="0" y="0" width="100%" height="100%">` +
    `<html xmlns="http://www.w3.org/1999/xhtml"><head><style><![CDATA[${safeCss}]]></style></head>` +
    bodyXhtml +
    `</html></foreignObject></svg>`
  );
}

/** Strips any non-data CSS `url(...)` so the SVG never references external resources or taints the canvas. */
export function stripExternalUrls(css: string): string {
  return css.replace(/url\(([^)]+)\)/gi, (match, inner: string) => {
    const clean = inner.trim().replace(/^['"]|['"]$/g, '').trim();
    return clean.toLowerCase().startsWith('data:') ? match : 'none';
  });
}

function collectDocumentCss(vw: number, vh: number, hideMenu: boolean): string {
  const parts: string[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      for (const rule of Array.from(sheet.cssRules)) {
        if (rule.cssText.startsWith('@import')) continue;
        parts.push(rule.cssText);
      }
    } catch {
      // Skip unreadable cross-origin stylesheets if any exist.
    }
  }
  parts.push(
    `html, body { margin: 0 !important; background: transparent !important; width: ${vw}px !important; height: ${vh}px !important; overflow: hidden !important; }`,
    '#game, #loader, .fba-modal, .fb-snap-bar { display: none !important; }',
  );
  if (hideMenu) parts.push('#menu, #resume-hint { display: none !important; }');
  return parts.join('\n');
}

async function cloneBodyForSnap(hideMenu: boolean): Promise<HTMLElement> {
  const root = document.createElement('body');
  root.className = document.body.className;
  root.setAttribute('style', 'margin:0;position:relative;width:100%;height:100%;background:transparent;overflow:hidden;');
  for (const child of Array.from(document.body.children)) {
    const el = child as HTMLElement;
    if (shouldSkip(el, hideMenu)) continue;
    const cloned = await cloneElement(el, hideMenu);
    if (cloned) root.append(cloned);
  }
  return root;
}

function shouldSkip(el: Element, hideMenu: boolean): boolean {
  const tag = el.tagName;
  if (tag === 'SCRIPT' || tag === 'NOSCRIPT' || tag === 'STYLE' || tag === 'LINK') return true;
  if (SKIP_IDS.has(el.id)) return true;
  if (hideMenu && (el.id === 'menu' || el.id === 'resume-hint')) return true;
  for (const cls of SKIP_CLASSES) {
    if (el.classList.contains(cls)) return true;
  }
  // Skip explicitly hidden subtrees (keep #hud when hideMenu is true, because #hud was only hidden by #menu).
  if (!(hideMenu && el.id === 'hud') && el instanceof HTMLElement) {
    if (el.classList.contains('hidden')) return true;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return true;
  }
  return false;
}

async function cloneElement(orig: Element, hideMenu: boolean): Promise<Node | null> {
  if (shouldSkip(orig, hideMenu)) return null;

  // Replace nested 2D canvases (minimap, hotbar/inventory icons, charts, world map) with inline PNGs.
  if (orig instanceof HTMLCanvasElement) {
    const img = document.createElement('img');
    copyAttrs(orig, img);
    try {
      if (orig.width > 0 && orig.height > 0) img.setAttribute('src', orig.toDataURL('image/png'));
    } catch {
      return null;
    }
    return img;
  }

  // Inline loaded <img> elements so external/relative URLs render cleanly inside SVG.
  if (orig instanceof HTMLImageElement) {
    const img = orig.cloneNode(false) as HTMLImageElement;
    const src = orig.getAttribute('src') ?? '';
    if (!src.startsWith('data:')) {
      const dataUrl = imageToDataUrl(orig);
      if (dataUrl) img.setAttribute('src', dataUrl);
      else img.removeAttribute('src');
    }
    return img;
  }

  // SVG elements (icons, diagrams) clone directly as-is.
  if (orig instanceof SVGElement) {
    return orig.cloneNode(true);
  }

  const clone = orig.cloneNode(false) as HTMLElement;

  // Inline CSS background-image URLs (such as `.title-art` on the title screen).
  if (orig instanceof HTMLElement && orig.style.backgroundImage && orig.style.backgroundImage.includes('url(')) {
    const inlined = await inlineBackgroundImage(orig.style.backgroundImage);
    clone.style.backgroundImage = inlined ?? 'none';
  }

  syncFormState(orig, clone);

  const hasScroll = orig instanceof HTMLElement && (orig.scrollTop > 0 || orig.scrollLeft > 0);
  let target: HTMLElement = clone;
  if (hasScroll) {
    const shift = document.createElement('div');
    shift.setAttribute('style', `transform:translate(${-orig.scrollLeft}px,${-orig.scrollTop}px);`);
    clone.append(shift);
    target = shift;
  }

  for (const child of Array.from(orig.childNodes)) {
    if (child.nodeType === Node.TEXT_NODE) {
      target.append(document.createTextNode(child.textContent ?? ''));
    } else if (child.nodeType === Node.ELEMENT_NODE) {
      const next = await cloneElement(child as Element, hideMenu);
      if (next) target.append(next);
    }
  }
  return clone;
}

function copyAttrs(from: Element, to: Element): void {
  for (const attr of Array.from(from.attributes)) {
    if (attr.name === 'width' || attr.name === 'height') continue;
    to.setAttribute(attr.name, attr.value);
  }
  const rect = from.getBoundingClientRect();
  if (rect.width > 0 && rect.height > 0 && to instanceof HTMLElement) {
    to.style.width = `${rect.width}px`;
    to.style.height = `${rect.height}px`;
  }
}

function syncFormState(orig: Element, clone: HTMLElement): void {
  if (orig instanceof HTMLInputElement && clone instanceof HTMLInputElement) {
    if (orig.type === 'checkbox' || orig.type === 'radio') {
      if (orig.checked) clone.setAttribute('checked', '');
      else clone.removeAttribute('checked');
    } else {
      clone.setAttribute('value', orig.value);
    }
  } else if (orig instanceof HTMLTextAreaElement && clone instanceof HTMLTextAreaElement) {
    clone.textContent = orig.value;
  } else if (orig instanceof HTMLOptionElement && clone instanceof HTMLOptionElement) {
    if (orig.selected) clone.setAttribute('selected', '');
    else clone.removeAttribute('selected');
  }
}

function imageToDataUrl(img: HTMLImageElement): string | null {
  if (!img.complete || img.naturalWidth === 0 || img.naturalHeight === 0) return null;
  try {
    const c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    c.getContext('2d')!.drawImage(img, 0, 0);
    return c.toDataURL('image/png');
  } catch {
    return null;
  }
}

async function inlineBackgroundImage(bg: string): Promise<string | null> {
  const m = /url\(\s*(['"]?)([^'")]+)\1\s*\)/i.exec(bg);
  if (!m) return null;
  const url = m[2];
  if (url.startsWith('data:')) return bg;
  const cached = bgDataCache.get(url);
  if (cached) return `url("${cached}")`;
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('load failed'));
      img.src = url;
    });
    const scale = Math.min(1, DEFAULT_MAX_W / Math.max(1, img.naturalWidth), DEFAULT_MAX_H / Math.max(1, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * scale));
    c.height = Math.max(1, Math.round(img.naturalHeight * scale));
    c.getContext('2d', { alpha: false })!.drawImage(img, 0, 0, c.width, c.height);
    const data = c.toDataURL('image/jpeg', 0.82);
    bgDataCache.set(url, data);
    return `url("${data}")`;
  } catch {
    return null;
  }
}

function loadSvgImage(svg: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
}

function isTainted(canvas: HTMLCanvasElement): boolean {
  try {
    canvas.getContext('2d')!.getImageData(0, 0, 1, 1);
    return false;
  } catch {
    return true;
  }
}
