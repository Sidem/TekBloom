// Contact sheets for a Sculta family: tile each recipe's iso PNG into one RGB picture.
// Columns are tiers, Mk1 first. Rows are parts, the body first. No font: the order is the label.
// Node has no PNG library here, so this decodes and encodes 8-bit RGB only (what art:build exports).
import assert from 'node:assert/strict';
import {deflateSync, inflateSync} from 'node:zlib';

const SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const CELL = 160;
const GAP = 4;
const IVORY = [0xfb, 0xf2, 0xdc];

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), 8 + data.length);
  return out;
}

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  return (pa <= pb && pa <= pc) ? a : pb <= pc ? b : c;
}

/** 8-bit non-interlaced RGB png bytes to `{w, h, rgb}`. */
export function decodePng(buf) {
  const b = Buffer.from(buf);
  assert(b.subarray(0, 8).equals(SIG), 'not a png');
  let o = 8;
  let w = 0;
  let h = 0;
  const idat = [];
  while (o + 8 <= b.length) {
    const len = b.readUInt32BE(o);
    const type = b.toString('ascii', o + 4, o + 8);
    const data = b.subarray(o + 8, o + 8 + len);
    if (type === 'IHDR') {
      w = data.readUInt32BE(0);
      h = data.readUInt32BE(4);
      assert.equal(data[8], 8, 'png bit depth');
      assert.equal(data[9], 2, 'png must be RGB');
      assert.equal(data[12], 0, 'interlaced png');
    } else if (type === 'IDAT') {
      idat.push(data);
    } else if (type === 'IEND') {
      break;
    }
    o += 12 + len;
  }
  assert(w > 0 && h > 0 && idat.length, 'png missing image');
  const raw = inflateSync(Buffer.concat(idat));
  const stride = w * 3;
  assert.equal(raw.length, h * (stride + 1), 'png size');
  const rgb = Buffer.alloc(h * stride);
  let prev = Buffer.alloc(stride);
  for (let y = 0; y < h; y++) {
    const filter = raw[y * (stride + 1)];
    const row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const out = rgb.subarray(y * stride, (y + 1) * stride);
    for (let x = 0; x < stride; x++) {
      const left = x >= 3 ? out[x - 3] : 0;
      const up = prev[x];
      const ul = x >= 3 ? prev[x - 3] : 0;
      let v = row[x];
      if (filter === 1) v += left;
      else if (filter === 2) v += up;
      else if (filter === 3) v += (left + up) >> 1;
      else if (filter === 4) v += paeth(left, up, ul);
      else assert.equal(filter, 0, 'png filter');
      out[x] = v & 255;
    }
    prev = Buffer.from(out);
  }
  return {w, h, rgb};
}

function encodePng(w, h, rgb) {
  const stride = w * 3;
  const raw = Buffer.alloc(h * (stride + 1));
  for (let y = 0; y < h; y++) {
    raw[y * (stride + 1)] = 0;
    rgb.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([SIG, chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

function fit(src, sw, sh, cell) {
  const out = Buffer.alloc(cell * cell * 3);
  for (let y = 0; y < cell; y++) {
    const y0 = Math.floor(y * sh / cell);
    const y1 = Math.max(y0 + 1, Math.floor((y + 1) * sh / cell));
    for (let x = 0; x < cell; x++) {
      const x0 = Math.floor(x * sw / cell);
      const x1 = Math.max(x0 + 1, Math.floor((x + 1) * sw / cell));
      let r = 0;
      let g = 0;
      let b = 0;
      let n = 0;
      for (let yy = y0; yy < y1; yy++) {
        for (let xx = x0; xx < x1; xx++) {
          const i = (yy * sw + xx) * 3;
          r += src[i];
          g += src[i + 1];
          b += src[i + 2];
          n++;
        }
      }
      const o = (y * cell + x) * 3;
      out[o] = Math.round(r / n);
      out[o + 1] = Math.round(g / n);
      out[o + 2] = Math.round(b / n);
    }
  }
  return out;
}

/** `entries` are `{part, tier, png}` iso views. Body row first, then parts; one column per tier. */
export function contactSheet(entries) {
  assert(entries.length > 0, 'contact sheet has no views');
  const parts = [];
  for (const e of entries) if (!parts.includes(e.part)) parts.push(e.part);
  const rank = (part) => part === 'body' ? 0 : 1;
  parts.sort((a, b) => rank(a) - rank(b) || (a < b ? -1 : a > b ? 1 : 0));
  const tiers = Math.max(...entries.map((e) => e.tier)) + 1;
  const w = tiers * CELL + (tiers + 1) * GAP;
  const h = parts.length * CELL + (parts.length + 1) * GAP;
  const rgb = Buffer.alloc(w * h * 3, 0);
  for (let i = 0; i < rgb.length; i += 3) {
    rgb[i] = IVORY[0];
    rgb[i + 1] = IVORY[1];
    rgb[i + 2] = IVORY[2];
  }
  for (const e of entries) {
    const img = decodePng(e.png);
    const cell = fit(img.rgb, img.w, img.h, CELL);
    const ox = GAP + e.tier * (CELL + GAP);
    const oy = GAP + parts.indexOf(e.part) * (CELL + GAP);
    for (let y = 0; y < CELL; y++) {
      cell.copy(rgb, ((oy + y) * w + ox) * 3, y * CELL * 3, (y + 1) * CELL * 3);
    }
  }
  return encodePng(w, h, rgb);
}
