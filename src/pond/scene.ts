/**
 * Static scene layers, rebuilt whenever the viewport size changes.
 *  - bg:  water gradient, streaks, reflections, rings and every drop shadow
 *  - fg:  props that sit above the koi (ledge, bamboo, cairn, stones, reeds,
 *         lily pads, sakura branch)
 * All props are pinned to a viewport edge or corner by absolute pixel
 * offsets, so they hug the frame at any size and leave the centre open.
 */
import {
  BAYER4, blendPx, clamp, composite, drawSprite, ellipsePixels, getPx, hash2, mulberry32, pack, setPx,
  shadePx, surface, type Surface,
} from './pixel';
import { cairnSprite, cattailSprite, lotusSprite, padSprite, steppingStoneSide, steppingStoneSprite, stoneSprite } from './sprites';

/** `hard` obstacles also push koi out if they ever end up inside (the project stones). */
export interface Circle { x: number; y: number; r: number; hard?: boolean }

/** A project marker request: which margin, and where in it (both 0..1). */
export interface MarkerSpec { id: string; side: 'left' | 'right'; across: number; down: number }
/** A placed marker, in canvas pixels. */
export interface PondMarker { id: string; x: number; y: number; rx: number; ry: number }

export interface MarkerLayout {
  specs: MarkerSpec[];
  /** open water (canvas px) left and right of the content column */
  gutterL: number;
  gutterR: number;
}
export interface Streak { x: number; y: number; len: number; phase: number; period: number }

export interface Scene {
  W: number;
  H: number;
  bg: Surface;
  fg: Surface;
  fgList: Int32Array;
  pool: { x: number; y: number; rx: number; ry: number };
  fall: { x0: number; x1: number; y0: number; y1: number };
  blossoms: { x: number; y: number }[];
  obstacles: Circle[];
  swim: { x0: number; y0: number; x1: number; y1: number };
  streaks: Streak[];
  cairnBase: { x: number; y: number; r: number };
  markers: PondMarker[];
}

/* teal-turquoise → deep jade, light to dark */
const WATER = ['#a6eedb', '#7fe0cb', '#5ccdbb', '#41b7a8', '#2f9e93', '#24867e', '#1b6f69', '#155a56', '#104846', '#0b3837'];
const HL = pack('#c8fff2');

/**
 * @param top      rows hidden behind the sticky header; top-edge props start
 *                 just under it so they stay visible on any device.
 * @param layout   project markers to place in the margins beside the content
 *                 column; skipped entirely if any of them would not fit.
 */
export function buildScene(W: number, H: number, top = 0, layout?: MarkerLayout): Scene {
  const rnd = mulberry32(20260427);
  const m = Math.min(W, H);
  const sc = clamp(m / 180, 0.8, 1.3);

  /* ---------- layout anchors ---------- */
  const LW = clamp(Math.round(W * 0.3), 64, 118);
  const LH = clamp(Math.round(H * 0.17), 22, 36) + top;
  const fallW = clamp(Math.round(LW * 0.1), 6, 10);
  const fx = W - Math.round(LW * 0.5);
  const lipY = Math.round(top + (LH - top) * 0.8);
  const fallLen = clamp(Math.round(H * 0.11), 14, 28);
  const poolR = fallW * 1.8 + 4;
  const pool = { x: fx, y: lipY + fallLen + 3, rx: poolR, ry: poolR * 0.45 };
  const fall = { x0: fx - Math.floor(fallW / 2), x1: fx + Math.ceil(fallW / 2), y0: lipY, y1: lipY + fallLen };
  const obstacles: Circle[] = [{ x: fx, y: pool.y - 4, r: fallW + 6 }];

  const bg = surface(W, H);
  const ground = surface(W, H); // props at water level
  const over = surface(W, H);   // overhanging branch (casts a longer shadow)

  /* ---------- 1. water: depth gradient with pixel banding + dithering ---------- */
  const ramp = WATER.map((c) => pack(c));
  const edgeBand = 0.2 * m;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const edgeD = Math.min(x, W - x, y * 1.3, H - y);
      const edgeDark = Math.pow(clamp(1 - edgeD / edgeBand, 0, 1), 2) * 0.32;
      const px = (x - pool.x) / (poolR * 3.2), py = (y - pool.y) / (poolR * 2.2);
      const poolLight = Math.exp(-(px * px + py * py)) * 0.5;
      let v = 0.36 + 0.3 * (y / H) - 0.06 * (x / W) + edgeDark - poolLight;
      v += 0.03 * Math.sin(y * 0.12 + Math.sin(x * 0.02) * 3);
      v = clamp(v, 0, 0.999) * (ramp.length - 1);
      const i = Math.floor(v);
      const th = (BAYER4[y & 3][(x >> 1) & 3] + 0.5) / 16;
      bg.px[y * W + x] = ramp[Math.min(ramp.length - 1, i + (v - i > th ? 1 : 0))];
    }
  // still horizontal streaks
  for (let s = 0, n = Math.round((W * H) / 650); s < n; s++) {
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * H), len = 3 + Math.floor(rnd() * 8);
    const light = rnd() < 0.55;
    for (let i = 0; i < len; i++) light ? blendPx(bg, x + i, y, HL, 0.12) : shadePx(bg, x + i, y, 0.9);
  }
  // animated shimmer streaks (drawn per frame)
  const streaks: Streak[] = Array.from({ length: Math.round((W * H) / 900) }, () => ({
    x: Math.floor(rnd() * W), y: Math.floor(rnd() * H), len: 2 + Math.floor(rnd() * 6),
    phase: rnd() * Math.PI * 2, period: 40 + Math.floor(rnd() * 80),
  }));
  // foam ring round the waterfall pool
  ellipsePixelsEach(pool.x, pool.y, pool.rx * 0.8, pool.ry * 0.8, (x, y) => blendPx(bg, x, y, HL, 0.45));
  ellipsePixelsEach(pool.x, pool.y, pool.rx * 1.25, pool.ry * 1.25, (x, y) => ((x + y) & 1) === 0 && blendPx(bg, x, y, HL, 0.3));

  /* ---------- 2. bamboo along the far-right bank ---------- */
  const bambooTop = Math.round(top + (LH - top) * 0.4);
  [[W - 4, 0.012], [W - 11, -0.01], [W - 17, 0.018]].forEach(([bx, lean], si) => {
    const seg = 10 + Math.floor(rnd() * 4);
    const off = Math.floor(rnd() * seg);
    const bottom = H - 4 - si * 3;
    for (let y = bambooTop + si * 6; y < bottom; y++) {
      const x = Math.round(bx + (y - bambooTop) * lean);
      const node = (y + off) % seg === 0;
      const ring = (y + off) % seg === 1;
      setPx(ground, x, y, node ? pack('#2f5220') : ring ? pack('#c7e68a') : pack('#a6d266'));
      setPx(ground, x + 1, y, node ? pack('#2f5220') : ring ? pack('#a6d266') : pack('#6ea23c'));
      setPx(ground, x + 2, y, node ? pack('#2f5220') : pack('#3f6b2a'));
      if (node && rnd() < 0.55 && y > LH && y < bottom - 20) {
        const len = 7 + Math.floor(rnd() * 6);
        for (let i = 1; i <= len; i++) {
          const lx = x - i, ly = y + i * 0.35 + i * i * 0.03;
          setPx(ground, lx, ly, pack(i < len - 1 ? '#5a9a3a' : '#8cc95a'));
          if (i < len * 0.6) setPx(ground, lx, ly + 1, pack('#3a6e2a'));
        }
      }
    }
  });

  /* ---------- 3. rocky ledge (top-right) + waterfall lip ---------- */
  const nB = Math.round(LW / 12) + 2;
  const back: [number, number, number][] = [];
  for (let i = 0; i < nB; i++) back.push([W - LW + (i / (nB - 1)) * (LW + 6), top * 0.6 + (LH - top) * 0.12 + rnd() * 4, 12 + rnd() * 8]);
  const front: [number, number, number][] = [];
  for (let i = 0; i < nB; i++) {
    const t = i / (nB - 1);
    front.push([W - LW - 4 + t * (LW + 8) + (rnd() - 0.5) * 4, top + (LH - top) * (0.32 + 0.5 * t * t), 9 + rnd() * 7]);
  }
  for (let y = top * 0.6 - 14; y > -14; y -= 12)
    for (let i = 0; i < nB; i++) back.unshift([W - LW + (i / (nB - 1)) * (LW + 6) + (rnd() - 0.5) * 6, y, 12 + rnd() * 6]);
  [...back, ...front].forEach(([cx, cy, r], i) => {
    const w = Math.round(r * 2), h = Math.round(r * 1.45);
    drawSprite(ground, stoneSprite(w, h, 100 + i, 0.75), Math.round(cx - w / 2), Math.round(cy - h / 2));
  });
  front.forEach(([cx, cy, r]) => obstacles.push({ x: cx, y: cy, r: r * 0.9 }));
  // lip stone the water pours over
  const lipW = fallW + 8;
  drawSprite(ground, stoneSprite(lipW, 7, 77, 0.2), fx - Math.round(lipW / 2), lipY - 6);

  /* ---------- 4. stacked cairn beside the pool ---------- */
  const cairn = cairnSprite(clamp(m / 260, 0.5, 0.78));
  const cbx = Math.round(pool.x - pool.rx - cairn.w * 0.5 - 4);
  const cby = Math.round(pool.y + 3);
  const cx0 = cbx - Math.round(cairn.w / 2), cy0 = cby - Math.round(cairn.h * 0.86);
  for (let y = -12; y <= 12; y++)
    for (let x = -cairn.w; x <= cairn.w; x++) {
      const d = Math.hypot(x / (cairn.w * 0.6), y / (cairn.w * 0.2));
      if (d < 0.75 || (d < 1 && ((x + y) & 1) === 0)) shadePx(bg, cbx + 2 + x, cby + 3 + y, 0.62);
    }
  [[0.66, 0.24, 0.5, 1], [0.82, 0.31, 0.34, 1], [1.0, 0.38, 0.26, 2]].forEach(([kx, ky, a, every]) =>
    ellipsePixelsEach(cbx, cby, cairn.w * kx, cairn.w * ky, (x, y) => (x + y) % every === 0 && blendPx(bg, x, y, HL, a)),
  );
  drawSprite(ground, cairn, cx0, cy0);
  const cairnBase = { x: cbx, y: cby, r: cairn.w * 0.6 };
  obstacles.push({ x: cbx, y: cby - 4, r: cairn.w * 0.55 });

  /* ---------- 5. bottom corners: wet shore, reeds, mossy stones ---------- */
  const shoreR = 58 * sc;
  for (let y = Math.floor(H - shoreR); y < H; y++)
    for (let x = 0; x < W; x++) {
      const d = Math.min(Math.hypot(x, H - y), Math.hypot(W - x, H - y)) / shoreR;
      if (d < 0.8 || (d < 1 && (BAYER4[y & 3][x & 3] / 16) > (d - 0.8) * 5)) shadePx(bg, x, y, 0.86);
    }
  const reedH = Math.round(clamp(H * 0.3, 44, 80));
  drawSprite(ground, cattailSprite(reedH, 3), 2, H - reedH + 2);
  drawSprite(ground, cattailSprite(Math.round(reedH * 0.8), 8), 26, H - Math.round(reedH * 0.8) + 4, true);
  drawSprite(ground, cattailSprite(reedH, 5), W - 40 - 16, H - reedH + 2, true);

  const stones: [number, number, number, number][] = [
    [-4, 6, 22, 16], [14, 2, 16, 12], [29, 0, 13, 10], [-3, 22, 14, 11], [42, -2, 10, 8], [5, 16, 12, 9],
  ];
  stones.forEach(([dx, dy, w0, h0], i) => {
    const w = Math.round(w0 * sc), h = Math.round(h0 * sc);
    const y = Math.round(H - dy * sc - h);
    drawSprite(ground, stoneSprite(w, h, 300 + i, 0.6), Math.round(dx * sc), y);
    drawSprite(ground, stoneSprite(w, h, 400 + i, 0.6), Math.round(W - dx * sc - w), y);
  });
  obstacles.push({ x: 0, y: H, r: 46 * sc }, { x: W, y: H, r: 46 * sc });

  /* ---------- 6a. project markers: mossy stepping stones in the margins ---------- */
  const markers = placeMarkers(W, H, top, sc, layout);

  /* ---------- 6b. lily pads (+ a few lotus), kept clear of the markers ---------- */
  const bigPad = (n: number) => padSprite(Math.round(17 * sc), Math.round(12 * sc), n);
  const smallPad = (n: number) => padSprite(Math.round(12 * sc), Math.round(9 * sc), n);
  const pads: [number, number, 'big' | 'small', 'pink' | 'white' | null][] = [
    [62 * sc, H - 30 * sc, 'big', 'pink'],
    [40 * sc, H - 58 * sc, 'small', null],
    [88 * sc, H - 14 * sc, 'small', 'white'],
    [W - 76 * sc, H - 34 * sc, 'big', 'white'],
    [W - 50 * sc, H - 62 * sc, 'small', null],
    [14 * sc, H * 0.52, 'big', null],
    [28 * sc, H * 0.52 + 13 * sc, 'small', 'pink'],
    [W - 34 * sc, H * 0.5, 'small', null],
  ];
  pads.forEach(([x, y, size, flower], i) => {
    if (markers.some((mk) => Math.hypot(mk.x - x, (mk.y - y) * 1.4) < 30 * sc)) return;
    const pad = size === 'big' ? bigPad(i * 1.7) : smallPad(i * 2.3);
    const px = Math.round(x - pad.w / 2), py = Math.round(y - pad.h / 2);
    drawSprite(ground, pad, px, py);
    if (flower) {
      const lotus = lotusSprite(flower === 'pink', size === 'small');
      drawSprite(ground, lotus, px + Math.round((pad.w - lotus.w) / 2), py + Math.round((pad.h - lotus.h) / 2) - 1);
    }
  });

  markers.forEach((mk, i) => {
    const w = mk.rx * 2, h = mk.ry * 2;
    const x0 = mk.x - mk.rx, y0 = mk.y - mk.ry;
    // wet halo where the stone meets the water
    ellipsePixelsEach(mk.x, mk.y + mk.ry * 0.55, mk.rx + 2, mk.ry * 0.6 + 1.5, (x, y) => ((x + y) & 1) === 0 && blendPx(bg, x, y, HL, 0.35));
    drawSprite(ground, steppingStoneSprite(w, h, 520 + i * 13), x0, y0);
    // carved pips (1, 2, 3 …) match the row numbers in the Projects list
    const n = i + 1;
    const py = Math.round(y0 + (h - steppingStoneSide(h)) / 2 - 1);
    for (let k = 0; k < n; k++) {
      const px = Math.round(mk.x - 1 - (n - 1) * 2 + k * 4);
      setPx(ground, px, py, PIP);
      setPx(ground, px + 1, py, PIP);
      setPx(ground, px, py + 1, PIP_LIP);
      setPx(ground, px + 1, py + 1, PIP_LIP);
    }
    obstacles.push({ x: mk.x, y: mk.y, r: mk.rx + 3, hard: true });
  });

  /* ---------- 7. sakura branch overhanging the top-left ---------- */
  const blossoms = drawSakura(over, W, sc, rnd, Math.round(top * 0.75));

  /* ---------- shadows, then flatten props into fg ---------- */
  softShadow(bg, ground, 1, 2);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) if (over.px[y * W + x]) shadePx(bg, x + 5, y + 9, ((x + y) & 1) === 0 ? 0.7 : 0.78);
  const fg = surface(W, H);
  composite(fg, ground);
  composite(fg, over);
  const list: number[] = [];
  for (let i = 0; i < fg.px.length; i++) if (fg.px[i]) list.push(i);

  return {
    W, H, bg, fg, fgList: Int32Array.from(list), pool, fall, blossoms, obstacles, streaks, cairnBase, markers,
    swim: { x0: 14, y0: top + 8, x1: W - 26, y1: H - 12 },
  };
}

const PIP = pack('#f5f0e6');
const PIP_LIP = pack('#1b2421');

function placeMarkers(W: number, H: number, top: number, sc: number, layout?: MarkerLayout): PondMarker[] {
  if (!layout || !layout.specs.length || H < 110) return [];
  const rx = Math.round(11 * sc), ry = Math.round(8 * sc);
  const out: PondMarker[] = [];
  for (const sp of layout.specs) {
    const g = sp.side === 'left' ? layout.gutterL : layout.gutterR;
    if (g < rx * 2 + 6) return []; // all or nothing: a partial set would be confusing
    const off = clamp(g * sp.across, rx + 3, g - rx - 3);
    out.push({
      id: sp.id,
      x: Math.round(sp.side === 'left' ? off : W - off),
      y: Math.round(clamp(top + (H - top) * sp.down, top + ry + 8, H * 0.68)),
      rx, ry,
    });
  }
  return out;
}

function ellipsePixelsEach(cx: number, cy: number, rx: number, ry: number, fn: (x: number, y: number) => unknown) {
  const p = ellipsePixels(cx, cy, rx, ry);
  for (let i = 0; i < p.length; i += 2) fn(p[i], p[i + 1]);
}

/** Two-step pixel shadow: solid near offset + dithered far offset. */
function softShadow(dst: Surface, src: Surface, dx: number, dy: number) {
  const { w, h } = src;
  const mark = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (!src.px[y * w + x]) continue;
      const a = [x + dx, y + dy], b = [x + dx + 2, y + dy + 2];
      for (const [sx, sy] of [a, b]) {
        if (sx < 0 || sy < 0 || sx >= w || sy >= h) continue;
        const i = sy * w + sx;
        const lvl = sx === a[0] ? 2 : ((sx + sy) & 1) === 0 ? 1 : 0;
        if (lvl > mark[i]) mark[i] = lvl;
      }
    }
  for (let i = 0; i < mark.length; i++) if (mark[i]) shadePx(dst, i % w, (i / w) | 0, mark[i] === 2 ? 0.66 : 0.82);
}

const BARK = { out: pack('#2a1716'), dk: pack('#3f2423'), mid: pack('#6b3f36'), lt: pack('#8f5d4a') };
const PETALS = ['#fff2f6', '#ffd3df', '#ffb5c8', '#f492b2', '#d6688d'].map((c) => pack(c));
const PETAL_EDGE = pack('#b44f75');
const FLOWER = pack('#ffffff');
const FLOWER_EYE = pack('#ffd166');

function drawSakura(s: Surface, W: number, sc: number, rnd: () => number, top: number) {
  const BL = clamp(W * 0.36, 70, 150);
  const blossoms: { x: number; y: number }[] = [];

  const limb = (x: number, y: number, a: number, len: number, th0: number, depth: number) => {
    const pts: [number, number, number][] = [];
    for (let i = 0; i < len; i++) {
      a += (rnd() - 0.5) * 0.06 + 0.002;
      x += Math.cos(a);
      y += Math.sin(a);
      const th = Math.max(1, th0 * (1 - (i / len) * 0.75));
      pts.push([x, y, th]);
      const r = th / 2;
      for (let oy = -Math.ceil(r); oy <= Math.ceil(r); oy++)
        for (let ox = -Math.ceil(r); ox <= Math.ceil(r); ox++) {
          const d = Math.hypot(ox, oy);
          if (d > r + 0.2) continue;
          const rel = oy / Math.max(1, r);
          const c = d > r - 0.6 && r > 1 ? BARK.out : rel < -0.35 ? BARK.lt : rel > 0.35 ? BARK.dk : BARK.mid;
          setPx(s, x + ox, y + oy, c);
        }
    }
    if (depth < 2) {
      [0.3, 0.52, 0.72, 0.88].forEach((f) => {
        if (depth === 1 && rnd() < 0.5) return;
        const [bx, by, th] = pts[Math.floor(len * f)];
        const dir = rnd() < 0.6 ? 1 : -1;
        limb(bx, by, a + dir * (0.5 + rnd() * 0.5), len * (0.28 + rnd() * 0.12), th * 0.65, depth + 1);
      });
    }
    // blossoms along the limb and at its tip
    for (let i = Math.floor(len * 0.25); i < len; i += 7 + Math.floor(rnd() * 5)) {
      if (rnd() < 0.6) cluster(pts[i][0] + (rnd() - 0.5) * 5, pts[i][1] + (rnd() - 0.5) * 4, (2.5 + rnd() * 3) * sc);
    }
    const tip = pts[pts.length - 1];
    cluster(tip[0], tip[1], (3 + rnd() * 2.5) * sc);
  };

  const cluster = (cx: number, cy: number, r: number) => {
    blossoms.push({ x: cx, y: cy });
    const seed = Math.floor(rnd() * 1000);
    for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++)
      for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
        const dx = (x - cx) / r, dy = (y - cy) / (r * 0.85);
        const d = Math.hypot(dx, dy) * (1 + (hash2(x, y, seed) - 0.5) * 0.5);
        if (d > 1 || hash2(x, y, seed + 1) > 0.93) continue;
        const v = -(dx * 0.5 + dy * 0.8) + (hash2(x, y, seed + 2) - 0.5) * 0.6;
        let c = v > 0.6 ? PETALS[0] : v > 0.15 ? PETALS[1] : v > -0.3 ? PETALS[2] : v > -0.7 ? PETALS[3] : PETALS[4];
        if (d > 0.82 && dy > 0.2) c = PETAL_EDGE;
        setPx(s, x, y, c);
      }
    // a few crisp five-pixel flowers on top
    const n = Math.max(1, Math.round(r / 2));
    for (let i = 0; i < n; i++) {
      const fx = Math.round(cx + (rnd() - 0.5) * r * 1.2), fy = Math.round(cy + (rnd() - 0.6) * r);
      if (!getPx(s, fx, fy)) continue;
      [[0, -1], [-1, 0], [1, 0], [0, 1]].forEach(([ox, oy]) => setPx(s, fx + ox, fy + oy, FLOWER));
      setPx(s, fx, fy, FLOWER_EYE);
    }
  };

  // canopy mass tucked into the corner, then the main limb reaching out
  for (let i = 0; i < 6; i++) cluster(rnd() * BL * 0.45, top + rnd() * 6 - 1, (6 + rnd() * 4) * sc);
  limb(-6, top + 3, 0.34, BL, 6 * sc, 0);
  for (let i = 0; i < 3; i++) cluster(rnd() * BL * 0.3, top + 4 + rnd() * 8, (4 + rnd() * 3) * sc);
  return blossoms;
}
