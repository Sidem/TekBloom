/**
 * Server-signed visual CAPTCHA for `POST /feedback` (`GET /feedback/challenge`).
 * Generates a 4-character code rendered purely as jittered SVG `<path>` strokes (no `<text>` tags,
 * no external script or third-party service) and signs `(nonce, issuedAt, expiresAt, code)` with
 * HMAC-SHA256 derived from the Worker secret. Tokens expire in 5 minutes, require a minimum human
 * solve delay, and nonces are single-use inside the isolate.
 */

const ALPHABET = '23456789ACEFGHKMNPRTUVWXY';
const CODE_LEN = 4;
export const CHALLENGE_TTL_MS = 5 * 60_000;
export const MIN_SOLVE_MS = 1_000;
const MAX_USED_NONCES = 1_024;

/** Each glyph is polylines on a 10×14 coordinate grid (drawn as warped quadratic SVG paths). */
const GLYPHS: Record<string, number[][][]> = {
  '2': [[[1, 3], [5, 1], [9, 3], [9, 6], [1, 13], [9, 13]]],
  '3': [[[1, 2], [5, 1], [9, 3], [8, 6], [4, 7], [9, 9], [8, 12], [5, 13], [1, 12]]],
  '4': [[[8, 13], [8, 1], [1, 9], [10, 9]]],
  '5': [[[9, 1], [2, 1], [1, 6], [6, 5], [9, 8], [8, 12], [4, 13], [1, 12]]],
  '6': [[[8, 2], [4, 1], [1, 5], [1, 11], [5, 13], [9, 11], [9, 8], [5, 6], [1, 8]]],
  '7': [[[1, 1], [9, 1], [4, 13]]],
  '8': [[[5, 7], [2, 5], [2, 2], [5, 1], [8, 2], [8, 5], [5, 7], [1, 9], [1, 12], [5, 13], [9, 12], [9, 9], [5, 7]]],
  '9': [[[9, 6], [5, 8], [1, 6], [1, 3], [5, 1], [9, 3], [9, 9], [6, 13], [2, 13]]],
  A: [[[1, 13], [5, 1], [9, 13]], [[2.5, 9], [7.5, 9]]],
  C: [[[9, 3], [6, 1], [2, 3], [1, 7], [2, 11], [6, 13], [9, 11]]],
  E: [[[9, 1], [1, 1], [1, 13], [9, 13]], [[1, 7], [7, 7]]],
  F: [[[9, 1], [1, 1], [1, 13]], [[1, 7], [7, 7]]],
  G: [[[9, 3], [6, 1], [2, 3], [1, 7], [2, 11], [6, 13], [9, 11], [9, 7], [5, 7]]],
  H: [[[1, 1], [1, 13]], [[9, 1], [9, 13]], [[1, 7], [9, 7]]],
  K: [[[1, 1], [1, 13]], [[9, 1], [1, 7], [9, 13]]],
  M: [[[1, 13], [1, 1], [5, 8], [9, 1], [9, 13]]],
  N: [[[1, 13], [1, 1], [9, 13], [9, 1]]],
  P: [[[1, 13], [1, 1], [7, 1], [9, 3], [9, 6], [7, 8], [1, 8]]],
  R: [[[1, 13], [1, 1], [7, 1], [9, 3], [9, 6], [7, 7], [1, 7]], [[5, 7], [9, 13]]],
  T: [[[1, 1], [9, 1]], [[5, 1], [5, 13]]],
  U: [[[1, 1], [1, 10], [3, 13], [7, 13], [9, 10], [9, 1]]],
  V: [[[1, 1], [5, 13], [9, 1]]],
  W: [[[1, 1], [3, 13], [5, 6], [7, 13], [9, 1]]],
  X: [[[1, 1], [9, 13]], [[9, 1], [1, 13]]],
  Y: [[[1, 1], [5, 7], [9, 1]], [[5, 7], [5, 13]]],
};

const INK = ['#fbf2dc', '#fa9549', '#ffd68a', '#e8eef5'];
const NOISE_INK = ['rgba(250,149,73,0.28)', 'rgba(180,205,220,0.24)', 'rgba(251,242,220,0.2)'];

export interface ChallengeResponse {
  token: string;
  image: string;
  expiresAt: number;
}

/** Bounded nonce store so a solved CAPTCHA token cannot be replayed in the same isolate. */
export class UsedNonces {
  private readonly entries = new Map<string, number>();

  /** Returns false if `nonce` was already used; otherwise records it until `expiresAt`. */
  claim(nonce: string, expiresAt: number, now: number): boolean {
    if (this.entries.has(nonce)) return false;
    if (this.entries.size >= MAX_USED_NONCES) this.prune(now);
    this.entries.set(nonce, expiresAt);
    return true;
  }

  private prune(now: number): void {
    for (const [k, exp] of this.entries) {
      if (exp <= now) this.entries.delete(k);
    }
    while (this.entries.size >= MAX_USED_NONCES) {
      const oldest = this.entries.keys().next().value;
      if (oldest === undefined) break;
      this.entries.delete(oldest);
    }
  }
}

export const defaultNonces = new UsedNonces();

/** Generates a signed CAPTCHA challenge and its path-only SVG data URI. */
export async function generateChallenge(
  secret: string,
  now = Date.now(),
  fixedCode?: string,
): Promise<ChallengeResponse> {
  const code = (fixedCode ?? randomCode()).toUpperCase();
  const nonce = randomHex(12);
  const exp = now + CHALLENGE_TTL_MS;
  const sig = await sign(secret, `${nonce}|${now}|${exp}|${code}`);
  const token = `${nonce}.${now}.${exp}.${sig}`;
  const svg = renderCaptchaSvg(code);
  return { token, image: `data:image/svg+xml;base64,${toBase64(svg)}`, expiresAt: exp };
}

/** Verifies a submitted CAPTCHA token and player answer; returns null when valid, else an error message. */
export async function verifyChallenge(
  secret: string,
  token: string,
  answer: string,
  now = Date.now(),
  nonces: UsedNonces = defaultNonces,
): Promise<string | null> {
  const cleanAnswer = answer.replace(/\s+/g, '').toUpperCase();
  if (cleanAnswer.length !== CODE_LEN) return 'Enter the 4-character security code shown.';

  const parts = token.trim().split('.');
  if (parts.length !== 4) return 'Security check is missing or invalid. Refresh the code and try again.';
  const [nonce, iatRaw, expRaw, sig] = parts;
  const iat = Number(iatRaw);
  const exp = Number(expRaw);
  if (!/^[a-f0-9]{24}$/.test(nonce) || !Number.isFinite(iat) || !Number.isFinite(exp)) {
    return 'Security check is invalid. Refresh the code and try again.';
  }
  if (now > exp) return 'Security code expired. Refresh the code and try again.';
  if (now - iat < MIN_SOLVE_MS) return 'That was too fast — please enter the security code again.';

  const expected = await sign(secret, `${nonce}|${iat}|${exp}|${cleanAnswer}`);
  if (!timingSafeEqual(sig, expected)) return 'Security code did not match. Try again.';
  if (!nonces.claim(nonce, exp, now)) return 'Security code was already used. Refresh the code and try again.';
  return null;
}

/** Renders `code` as a dark-themed SVG using only warped `<path>` strokes and speckles (no `<text>`). */
export function renderCaptchaSvg(code: string): string {
  const w = 176;
  const h = 54;
  const paths: string[] = [];

  // Background speckles.
  for (let i = 0; i < 24; i++) {
    const cx = rand(6, w - 6).toFixed(1);
    const cy = rand(6, h - 6).toFixed(1);
    const r = rand(0.7, 1.8).toFixed(1);
    paths.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="rgba(255,255,255,${rand(0.08, 0.22).toFixed(2)})"/>`);
  }

  // Background interference curves.
  for (let i = 0; i < 3; i++) {
    paths.push(noiseCurve(w, h, NOISE_INK[i % NOISE_INK.length]));
  }

  // Warped vector glyphs.
  const step = 36;
  const startX = 20;
  for (let i = 0; i < code.length; i++) {
    const strokes = GLYPHS[code[i]];
    if (!strokes) continue;
    const ox = startX + i * step + rand(-2.5, 2.5);
    const oy = 11 + rand(-3, 3);
    const scaleX = rand(2.05, 2.35);
    const scaleY = rand(2.0, 2.3);
    const angle = rand(-14, 14) * (Math.PI / 180);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const color = INK[Math.floor(rand(0, INK.length))];
    const width = rand(2.7, 3.4).toFixed(1);

    const mapPt = ([px, py]: number[]): [number, number] => {
      const lx = (px - 5) * scaleX + rand(-0.6, 0.6);
      const ly = (py - 7) * scaleY + rand(-0.6, 0.6);
      return [ox + 11 + lx * cos - ly * sin, oy + 15 + lx * sin + ly * cos];
    };

    const segs: string[] = [];
    for (const stroke of strokes) {
      const pts = stroke.map(mapPt);
      if (pts.length < 2) continue;
      segs.push(`M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`);
      for (let j = 1; j < pts.length; j++) {
        const [x0, y0] = pts[j - 1];
        const [x1, y1] = pts[j];
        const mx = (x0 + x1) / 2 + rand(-0.9, 0.9);
        const my = (y0 + y1) / 2 + rand(-0.9, 0.9);
        segs.push(`Q${mx.toFixed(1)} ${my.toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}`);
      }
    }
    paths.push(
      `<path d="${segs.join(' ')}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`,
    );
  }

  // One subtle foreground crossing curve.
  paths.push(noiseCurve(w, h, 'rgba(250,149,73,0.32)'));

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><rect width="${w}" height="${h}" rx="8" fill="#12161c"/>${paths.join('')}</svg>`;
}

function noiseCurve(w: number, h: number, stroke: string): string {
  const x0 = rand(2, 24).toFixed(1);
  const y0 = rand(6, h - 6).toFixed(1);
  const cx = rand(w * 0.25, w * 0.75).toFixed(1);
  const cy = rand(-4, h + 4).toFixed(1);
  const x1 = rand(w - 24, w - 2).toFixed(1);
  const y1 = rand(6, h - 6).toFixed(1);
  return `<path d="M${x0} ${y0} Q${cx} ${cy} ${x1} ${y1}" fill="none" stroke="${stroke}" stroke-width="${rand(1.1, 1.8).toFixed(1)}" stroke-linecap="round"/>`;
}

function randomCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LEN));
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('');
}

function randomHex(byteCount: number): string {
  const bytes = crypto.getRandomValues(new Uint8Array(byteCount));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function rand(min: number, max: number): number {
  const u = crypto.getRandomValues(new Uint32Array(1))[0] / 0x1_0000_0000;
  return min + u * (max - min);
}

async function sign(secret: string, data: string): Promise<string> {
  const enc = new TextEncoder();
  const keyBytes = await crypto.subtle.digest('SHA-256', enc.encode(`tekbloom-captcha:${secret}`));
  const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(data)));
  return toBase64Url(mac);
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function toBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
