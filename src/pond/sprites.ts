/**
 * Pixel-map sprite generators. Every prop is produced as a string grid
 * ('.' = transparent, any other char = palette key) and compiled to a Sprite.
 * Generators are seeded so the scene is identical on every load.
 */
import { compileSprite, hash2, mulberry32, type Palette, type Sprite } from './pixel';

type Grid = string[][];
const grid = (w: number, h: number): Grid => Array.from({ length: h }, () => Array<string>(w).fill('.'));
const rows = (g: Grid) => g.map((r) => r.join(''));

/* ------------------------------------------------------------------ KOI */

export type KoiVariant = 'kohaku' | 'calico' | 'gold' | 'orange';

export const KOI_PALETTES: Record<KoiVariant, Palette> = {
  // red / white
  kohaku: { O: '#b9ad98', w: '#f5f0e6', h: '#ffffff', o: '#ff6b35', r: '#e8502a', R: '#b8381c', k: '#151515', f: '#e3dac8', F: '#ffa077', b: '#2b2b2b' },
  // red / white / black calico
  calico: { O: '#b3a792', w: '#f5f0e6', h: '#ffffff', o: '#f2552c', r: '#d23f22', R: '#a5321a', k: '#151515', f: '#e6ddcc', F: '#c9c0b0', b: '#262626' },
  // metallic gold
  gold: { O: '#a8620f', w: '#ffb627', h: '#ffe08a', o: '#ff9a1f', r: '#f07d12', R: '#b8560c', k: '#151515', f: '#ffd27a', F: '#ffb84d', b: '#e08a12' },
  // orange with cream patches
  orange: { O: '#b0501a', w: '#ff7f2a', h: '#ffb27a', o: '#fff1e0', r: '#ffe0c2', R: '#d9a77c', k: '#151515', f: '#ffc29a', F: '#ff9a5a', b: '#e8661c' },
};

/** Top-down koi, head at column 0. Length L (≈30–42 px). */
export function koiGrid(L: number, variant: KoiVariant, seed: number): string[] {
  const rnd = mulberry32(seed);
  const maxHW = Math.max(3, Math.round(L * 0.105));
  const C = maxHW + 2;
  const R = C * 2 + 1;
  const Lb = Math.round(L * 0.76);
  const Lt = L - Lb;
  const g = grid(L, R);

  // seeded value noise for patch shapes
  const lat: number[][] = Array.from({ length: 12 }, () => Array.from({ length: 6 }, () => rnd()));
  const lat2: number[][] = Array.from({ length: 24 }, () => Array.from({ length: 8 }, () => rnd()));
  const vnoise = (L2: number[][], x: number, y: number) => {
    const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    const v = (i: number, j: number) => L2[Math.min(L2.length - 1, i)][Math.min(L2[0].length - 1, j)];
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    return (v(x0, y0) * (1 - sx) + v(x0 + 1, y0) * sx) * (1 - sy) + (v(x0, y0 + 1) * (1 - sx) + v(x0 + 1, y0 + 1) * sx) * sy;
  };

  const hw = (c: number) => {
    const t = c / Lb;
    if (t < 0.4) return Math.max(1, Math.round(maxHW * Math.min(1, 0.35 + 0.65 * Math.sqrt(t / 0.22))));
    return Math.max(1, Math.round(maxHW * (1 - ((t - 0.4) / 0.6) * 0.82)));
  };
  const eyeCol = Math.round(Lb * 0.1);
  const finA = Math.round(Lb * 0.22), finB = Math.round(Lb * 0.38);
  const pelvic = Math.round(Lb * 0.62);
  const patchCut = variant === 'gold' ? 0.66 : variant === 'orange' ? 0.6 : 0.5;

  for (let c = 0; c < L; c++) {
    for (let r = 0; r < R; r++) {
      const o = r - C, a = Math.abs(o);
      if (c < Lb) {
        const h = hw(c);
        if (a <= h) {
          const n = vnoise(lat, c / 4.2, (o + C) / 2.6);
          const patch = n > patchCut && c > 0;
          if (a === h) g[r][c] = patch ? 'R' : 'O';
          else if (c === eyeCol && a === h - 1) g[r][c] = 'k';
          else if (patch) g[r][c] = n > patchCut + 0.16 ? 'r' : 'o';
          else if (variant === 'calico' && vnoise(lat2, c / 2.2, (o + C) / 1.6) > 0.74) g[r][c] = 'b';
          else if (variant === 'gold' && ((c % 3 === 0 && (o & 1) === 0) || (o === -1 && c > 3 && c < Lb * 0.7))) g[r][c] = 'h';
          else g[r][c] = o === -1 && c > 3 && c < Lb * 0.65 ? 'h' : 'w';
        }
        // pectoral fins, swept back
        if (c >= finA && c <= finB && (a === h + 1 || (a === h + 2 && c > (finA + finB) / 2))) g[r][c] = c === finB ? 'F' : 'f';
        // pelvic fins
        if (c >= pelvic && c <= pelvic + 2 && a === h + 1) g[r][c] = 'f';
      } else {
        const j = c - Lb;
        const tw = Math.round(1 + (j / Math.max(1, Lt - 1)) * (maxHW + 0.6));
        const fork = j >= Lt - 3 ? j - (Lt - 4) : -1;
        if (a <= tw && a > fork) g[r][c] = a === tw || c === L - 1 ? 'O' : a % 2 === 0 ? 'F' : 'f';
      }
    }
  }
  return rows(g);
}

export function koiSprite(L: number, variant: KoiVariant, seed: number): Sprite {
  return compileSprite(koiGrid(L, variant, seed), KOI_PALETTES[variant]);
}

/* ----------------------------------------------------------------- STONE */

export const STONE_PAL: Palette = {
  K: '#1b2421', D: '#36403f', S: '#4a5452', M: '#6b7472', L: '#9aa3a0', H: '#cfd5d1',
  m: '#3f7a35', n: '#5f9e44', N: '#8cc95a',
};

/** Stacked, pagoda-like cairn. scale 1 ≈ 44×48. */
export function cairnSprite(scale: number): Sprite {
  const W = Math.round(44 * scale), H = Math.round(48 * scale);
  const g = grid(W, H);
  const layers = [[22, 38, 20, 9], [21, 28, 15, 8], [23, 19, 11, 7], [21, 11, 7, 6], [21, 5, 4, 4]].map((l) => l.map((v) => v * scale));
  layers.forEach(([cx, cy, rx, ry], li) => {
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
        const wob = 1 + (hash2(Math.round(Math.atan2(dy, dx) * 4), li, 9) - 0.5) * 0.14;
        const d = Math.hypot(dx, dy);
        if (d > wob) continue;
        const edge = d > wob - 0.16 - (1 / Math.min(rx, ry)) * 0.5;
        const light = -(dx * 0.55 + dy * 0.85) + (hash2(x, y, li) - 0.5) * 0.35;
        let ch: string;
        if (edge) ch = dy > -0.2 ? 'K' : 'D';
        else if (dy > 0.55) ch = 'D';
        else if (light > 0.55) ch = 'H';
        else if (light > 0.15) ch = 'L';
        else if (light > -0.35) ch = 'M';
        else ch = 'D';
        if (!edge && dy < -0.45 && hash2(x, y, 31) > 0.72) ch = hash2(x, y, 5) > 0.5 ? 'n' : 'm';
        else if (ch !== 'K' && hash2(x, y, 7) > 0.93) ch = 'S';
        g[y][x] = ch;
      }
  });
  return compileSprite(rows(g), STONE_PAL);
}

/** Single rounded shoreline stone with a mossy top. */
export function stoneSprite(w: number, h: number, seed: number, moss = 0.5): Sprite {
  const g = grid(w, h);
  const cx = w / 2, cy = h / 2 + 0.5, rx = w / 2 - 0.3, ry = h / 2 - 0.3;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
      const wob = 1 + (hash2(Math.round(Math.atan2(dy, dx) * 3), seed, 4) - 0.5) * 0.18;
      const d = Math.hypot(dx, dy);
      if (d > wob) continue;
      const edge = d > wob - 1.3 / Math.min(rx, ry);
      const light = -(dx * 0.5 + dy * 0.9) + (hash2(x, y, seed) - 0.5) * 0.3;
      let ch: string;
      if (edge) ch = dy > -0.3 ? 'K' : 'D';
      else if (dy > 0.5) ch = 'D';
      else if (light > 0.6) ch = 'H';
      else if (light > 0.2) ch = 'L';
      else if (light > -0.3) ch = 'M';
      else ch = 'S';
      const mossy = dy < -0.15 + moss * 0.3 && hash2(x, y, seed + 11) < moss + 0.25 - (dy + 1) * 0.25;
      if (mossy && (ch !== 'K' || dy < -0.6)) ch = light > 0.45 ? 'N' : hash2(x, y, seed + 3) > 0.5 ? 'n' : 'm';
      g[y][x] = ch;
    }
  return compileSprite(rows(g), STONE_PAL);
}

/* -------------------------------------------------------- LILY + LOTUS */

const PAD_PAL: Palette = { G: '#1f5e36', g: '#2f8a4a', l: '#56b862', v: '#287a40' };

export function padSprite(w: number, h: number, notch: number): Sprite {
  const g = grid(w, h);
  const cx = w / 2, cy = h / 2, rx = w / 2 - 0.5, ry = h / 2 - 0.4;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, d = Math.hypot(dx, dy);
      if (d > 1) continue;
      let ang = Math.atan2(dy, dx) - notch;
      ang = Math.atan2(Math.sin(ang), Math.cos(ang));
      if (ang > -0.05 && ang < 0.45 && d > 0.12) continue;
      let ch = 'g';
      if (d > 0.84) ch = 'G';
      else if (dx < -0.2 && dy < -0.1 && d > 0.45) ch = 'l';
      else if (d > 0.25 && [1.3, 2.5, -2.6, -1.4, -0.3].some((a) => Math.abs(ang - a) < 0.09)) ch = 'v';
      g[y][x] = ch;
    }
  return compileSprite(rows(g), PAD_PAL);
}

const LOTUS_LG = ['....W.W....', '..W.WPW.W..', '.WPWWPWWPW.', 'WPWWrRrWWPW', '.WWPrrrPWW.', 'WPWWrRrWWPW', '.WPWWPWWPW.', '..W.WPW.W..', '....W.W....'];
const LOTUS_SM = ['..W.W..', '.WPWPW.', 'WWrRrWW', '.PrrrP.', 'WWrRrWW', '.WPWPW.', '..W.W..'];
const LOTUS_WHITE: Palette = { W: '#fffaf3', P: '#ffe8d6', r: '#ffc94a', R: '#ff8f3a' };
const LOTUS_PINK: Palette = { W: '#ffd6e2', P: '#f49ab5', r: '#ffe07a', R: '#ff9f43' };

export function lotusSprite(pink: boolean, small: boolean): Sprite {
  return compileSprite(small ? LOTUS_SM : LOTUS_LG, pink ? LOTUS_PINK : LOTUS_WHITE);
}

/* ------------------------------------------------------------- CATTAILS */

const CATTAIL_PAL: Palette = { a: '#8fd16a', b: '#2a5e33', c: '#4f9a4a', s: '#4d7a2e', e: '#b9442e', E: '#7f2a1c', p: '#d9664a' };

/** Clump of reeds + cattails anchored to the bottom edge. */
export function cattailSprite(H: number, seed: number): Sprite {
  const W = 40;
  const g = grid(W, H);
  const k = H / 72;
  const rnd = mulberry32(seed);
  const put = (x: number, y: number, c: string) => {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && y >= 0 && x < W && y < H) g[y][x] = c;
  };
  const leaves = [[14, 62, -12, 3], [20, 70, -5, 3], [22, 58, 14, 3], [17, 48, -16, 2], [24, 66, 6, 2], [26, 44, 13, 2], [12, 38, -10, 2], [19, 54, 9, 2]];
  leaves.forEach(([bx, h0, bend, w], i) => {
    const h = h0 * k * (0.85 + rnd() * 0.3);
    for (let t = 0; t <= 1; t += 1 / (h * 2)) {
      const y = H - 1 - t * h;
      const x = bx + bend * t * t;
      const ww = Math.max(1, Math.round(w * (1 - t * 0.6) + 0.3));
      for (let j = 0; j < ww; j++) put(x + j, y, j === 0 ? (i % 2 ? 'a' : 'b') : 'c');
      if (t > 0.93) put(x, y, 'a');
    }
  });
  [[16, 66, -3], [21, 71, 1], [27, 60, 4]].forEach(([bx, h0, lean]) => {
    const h = Math.round(h0 * k);
    const top = H - h;
    for (let y = H - 1; y >= top; y--) {
      const t = (H - 1 - y) / h;
      put(bx + lean * t * t, y, 's');
    }
    const hx = Math.round(bx + lean * 0.72), hy = top + 4;
    const hl = Math.max(6, Math.round(10 * k));
    for (let y = hy; y < hy + hl; y++) {
      put(hx - 1, y, y % 3 === 0 ? 'p' : 'e');
      put(hx, y, 'e');
      put(hx + 1, y, 'E');
    }
    put(hx - 1, hy, '.');
    put(hx + 1, hy, '.');
    put(hx - 1, hy + hl - 1, '.');
    put(hx + 1, hy + hl - 1, '.');
  });
  return compileSprite(rows(g), CATTAIL_PAL);
}

/* ------------------------------------------------------- STEPPING STONE */

/** Height of the dark wet side band under a stepping stone's top face. */
export const steppingStoneSide = (h: number) => Math.max(3, Math.round(h * 0.3));

/**
 * Flat-topped stepping stone seen from above at an angle: crisp outline,
 * lit top face with a moss cap (dripping over the front lip), and a dark
 * wet side band underneath. Pips/labels go at the top face's centre.
 */
export function steppingStoneSprite(w: number, h: number, seed: number): Sprite {
  const g = grid(w, h);
  const side = steppingStoneSide(h);
  const topH = h - side;
  const cx = w / 2, rx = w / 2 - 0.3, cy = topH / 2, ry = topH / 2 - 0.3;
  const rim = 1.25 / Math.min(rx, ry);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const dx = (x + 0.5 - cx) / rx;
      const wob = 1 + (hash2(Math.round(Math.atan2(y - cy, x - cx) * 3), seed, 4) - 0.5) * 0.1;
      const dTop = Math.hypot(dx, (y + 0.5 - cy) / ry);
      const dLow = Math.hypot(dx, (y + 0.5 - cy - side) / ry);
      const n = hash2(x, y, seed);
      let ch: string;
      if (dTop <= wob) {
        const dy = (y + 0.5 - cy) / ry;
        const edge = dTop > wob - rim;
        const light = -(dx * 0.55 + dy * 0.8) + (n - 0.5) * 0.3;
        const mossD = Math.hypot(dx * 1.05, (dy + 0.12) * 1.15) + (hash2(x, y, seed + 7) - 0.5) * 0.45;
        if (edge) ch = dy > 0.25 ? (hash2(x, y, seed + 9) < 0.4 ? 'm' : 'L') : dy < -0.2 && dx < 0.3 ? 'H' : 'K';
        else if (mossD < 0.74) ch = light > 0.45 ? 'N' : light > -0.15 ? 'n' : 'm';
        else ch = light > 0.5 ? 'H' : light > 0.1 ? 'L' : light > -0.35 ? 'M' : 'S';
      } else if (dLow <= wob && y + 0.5 > cy) {
        const edge = dLow > wob - rim || y === h - 1;
        const t = (y + 0.5 - cy) / (h - cy); // 0 at the lip → 1 at the waterline
        if (edge) ch = 'K';
        else if (t < 0.45 && Math.abs(dx) < 0.85 && hash2(x, y, seed + 3) < 0.12) ch = 'm'; // moss drip
        else ch = t > 0.7 ? 'K' : (t > 0.35 && ((x + y) & 1) === 0) || dx > 0.55 ? 'D' : 'S';
      } else continue;
      g[y][x] = ch;
    }
  return compileSprite(rows(g), STONE_PAL);
}
