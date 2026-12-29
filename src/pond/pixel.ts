/**
 * Low-level pixel helpers. Every layer of the pond is a Surface: a w×h
 * Uint32Array in ImageData's little-endian RGBA layout (0 = transparent).
 */

export interface Surface {
  w: number;
  h: number;
  px: Uint32Array;
}

export interface Sprite {
  w: number;
  h: number;
  data: Uint32Array;
  chars: string[];
}

export type Palette = Record<string, string>;

export const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

export function pack(hex: string, a = 255): number {
  const n = parseInt(hex.slice(1), 16);
  return ((a << 24) | ((n & 255) << 16) | (n & 0xff00) | ((n >> 16) & 255)) >>> 0;
}

export function surface(w: number, h: number): Surface {
  return { w, h, px: new Uint32Array(w * h) };
}

export function setPx(s: Surface, x: number, y: number, c: number): void {
  x = Math.round(x);
  y = Math.round(y);
  if (x < 0 || y < 0 || x >= s.w || y >= s.h) return;
  s.px[y * s.w + x] = c;
}

export function getPx(s: Surface, x: number, y: number): number {
  x = Math.round(x);
  y = Math.round(y);
  if (x < 0 || y < 0 || x >= s.w || y >= s.h) return 0;
  return s.px[y * s.w + x];
}

export function shadeIdx(px: Uint32Array, i: number, f: number): void {
  const c = px[i];
  px[i] =
    ((c & 0xff000000) |
      ((((c >> 16) & 255) * f) << 16) |
      ((((c >> 8) & 255) * f) << 8) |
      ((c & 255) * f)) >>>
    0;
}

export function shadePx(s: Surface, x: number, y: number, f: number): void {
  x = Math.round(x);
  y = Math.round(y);
  if (x < 0 || y < 0 || x >= s.w || y >= s.h) return;
  shadeIdx(s.px, y * s.w + x, f);
}

export function blendPx(s: Surface, x: number, y: number, c: number, a: number): void {
  x = Math.round(x);
  y = Math.round(y);
  if (x < 0 || y < 0 || x >= s.w || y >= s.h) return;
  const i = y * s.w + x;
  const d = s.px[i];
  const k = 1 - a;
  const r = (d & 255) * k + (c & 255) * a;
  const g = ((d >> 8) & 255) * k + ((c >> 8) & 255) * a;
  const b = ((d >> 16) & 255) * k + ((c >> 16) & 255) * a;
  s.px[i] = (0xff000000 | (b << 16) | (g << 8) | r) >>> 0;
}

export function compileSprite(rows: string[], pal: Palette): Sprite {
  const w = rows[0].length;
  const h = rows.length;
  const data = new Uint32Array(w * h);
  const cache: Record<string, number> = {};
  rows.forEach((row, y) => {
    for (let x = 0; x < w; x++) {
      const ch = row[x];
      if (ch === '.' || !pal[ch]) continue;
      data[y * w + x] = cache[ch] ??= pack(pal[ch]);
    }
  });
  return { w, h, data, chars: rows };
}

export function drawSprite(s: Surface, spr: Sprite, x0: number, y0: number, flip = false): void {
  for (let y = 0; y < spr.h; y++)
    for (let x = 0; x < spr.w; x++) {
      const c = spr.data[y * spr.w + x];
      if (c) setPx(s, x0 + (flip ? spr.w - 1 - x : x), y0 + y, c);
    }
}

/** Darkens `s` wherever the sprite is opaque — a hard pixel drop shadow. */
export function spriteShadow(s: Surface, spr: Sprite, x0: number, y0: number, flip: boolean, f: number): void {
  for (let y = 0; y < spr.h; y++)
    for (let x = 0; x < spr.w; x++)
      if (spr.data[y * spr.w + x]) shadePx(s, x0 + (flip ? spr.w - 1 - x : x), y0 + y, f);
}

/** Shades `dst` under every opaque pixel of `src`, offset by (dx, dy). */
export function layerShadow(dst: Surface, src: Surface, dx: number, dy: number, f: number): void {
  for (let y = 0; y < src.h; y++)
    for (let x = 0; x < src.w; x++) if (src.px[y * src.w + x]) shadePx(dst, x + dx, y + dy, f);
}

/** Copies opaque pixels of `src` onto `dst`. */
export function composite(dst: Surface, src: Surface): void {
  const n = dst.px.length;
  for (let i = 0; i < n; i++) if (src.px[i]) dst.px[i] = src.px[i];
}

/** Unique integer pixels on an ellipse outline, as a flat [x0, y0, x1, y1, …] list. */
export function ellipsePixels(cx: number, cy: number, rx: number, ry: number): number[] {
  const seen = new Set<number>();
  const out: number[] = [];
  const n = Math.max(16, Math.ceil((rx + ry) * 4));
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    const x = Math.round(cx + Math.cos(t) * rx);
    const y = Math.round(cy + Math.sin(t) * ry);
    const key = (y + 4096) * 8192 + (x + 4096);
    if (!seen.has(key)) {
      seen.add(key);
      out.push(x, y);
    }
  }
  return out;
}

export function mulberry32(seed: number): () => number {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash2(x: number, y: number, s = 1): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
