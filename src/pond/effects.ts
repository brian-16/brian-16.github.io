/** Per-frame animated layers: ripples, waterfall, caustics, shimmer, petals. */
import { blendPx, pack, setPx, type Surface } from './pixel';
import { ellipsePixels } from './pixel';
import type { Scene } from './scene';

const HL = pack('#c8fff2');
const WHITE = pack('#ffffff');

/* ----------------------------------------------------------- ripples */

export interface Ripple { x: number; y: number; r: number; max: number; delay: number }

export function addRipple(list: Ripple[], x: number, y: number, max: number, delay = 0): void {
  if (list.length < 40) list.push({ x: Math.round(x), y: Math.round(y), r: 1, max, delay });
}

/** Big multi-ring splash for clicks and fast flicks. */
export function addBurst(list: Ripple[], x: number, y: number): void {
  addRipple(list, x, y, 20, 0);
  addRipple(list, x, y, 26, 4);
  addRipple(list, x, y, 32, 8);
}

export function stepRipples(list: Ripple[]): Ripple[] {
  for (const r of list) r.delay > 0 ? r.delay-- : (r.r += 0.6);
  return list.filter((r) => r.r < r.max);
}

export function drawRipples(s: Surface, list: Ripple[]): void {
  for (const rp of list) {
    if (rp.delay > 0) continue;
    const life = 1 - rp.r / rp.max;
    const rings: [number, number][] = rp.r > 5 ? [[rp.r, 0.7], [rp.r - 4, 0.35]] : [[rp.r, 0.7]];
    for (const [r, a] of rings) {
      const p = ellipsePixels(rp.x, rp.y, r, r * 0.62);
      for (let i = 0; i < p.length; i += 2) {
        const x = p[i], y = p[i + 1];
        // quantized fade: solid → checker → sparse
        const keep = life > 0.55 || (life > 0.25 ? ((x + y) & 1) === 0 : ((x + y) & 3) === 0);
        if (keep) blendPx(s, x, y, HL, a);
      }
    }
  }
}

/* ------------------------------------------------- shimmer + caustics */

export function drawShimmer(s: Surface, scene: Scene, tick: number): void {
  for (const st of scene.streaks) {
    if ((tick + Math.floor(st.phase * 20)) % st.period > st.period * 0.65) continue;
    const off = Math.round(Math.sin(tick * 0.05 + st.phase) * 2);
    for (let i = 0; i < st.len; i++) blendPx(s, st.x + off + i, st.y, HL, 0.2);
  }
}

export function drawCaustics(s: Surface, scene: Scene, tick: number): void {
  const { pool } = scene;
  const t = Math.floor(tick / 3) * 0.3; // stepped time keeps it pixel-y
  const RX = pool.rx * 3.2, RY = pool.ry * 4;
  for (let y = Math.floor(pool.y - RY); y <= pool.y + RY; y++)
    for (let x = Math.floor(pool.x - RX); x <= pool.x + RX; x++) {
      const d = Math.hypot((x - pool.x) / RX, (y - pool.y) / RY);
      if (d > 1) continue;
      const v = Math.sin(x * 0.45 + t) + Math.sin(y * 0.8 - t * 1.3) + Math.sin((x - y) * 0.33 + t * 0.7);
      if (v > 1.7 + d * 1.1) blendPx(s, x, y, HL, 0.4 * (1 - d * 0.6));
    }
}

/* ----------------------------------------------------------- waterfall */

const FALL = ['#ffffff', '#e4fbf6', '#bff1e8', '#9fe7dc', '#7fd8c9'].map((c) => pack(c));
const FALL_EDGE = pack('#4fb3a6');

export function drawWaterfall(s: Surface, scene: Scene, tick: number, ripples: Ripple[]): void {
  const { fall, pool } = scene;
  for (let x = fall.x0; x < fall.x1; x++) {
    const col = x - fall.x0;
    const edge = x === fall.x0 || x === fall.x1 - 1;
    const period = 5 + ((col * 7) % 4);
    const phase = (col * 13) % period;
    for (let y = fall.y0; y <= fall.y1; y++) {
      if (edge) { setPx(s, x, y, FALL_EDGE); continue; }
      const k = (((y - Math.floor(tick * 1.8) + phase) % period) + period) % period;
      setPx(s, x, y, FALL[Math.min(FALL.length - 1, k < 1 ? 0 : k < 2 ? 1 : 2 + ((col + y) & 1))]);
    }
  }
  // foam at the base
  const fw = fall.x1 - fall.x0;
  for (let i = 0; i < fw * 3; i++) {
    const x = fall.x0 - 3 + Math.floor(Math.random() * (fw + 6));
    const y = fall.y1 - 1 + Math.floor(Math.random() * 5);
    setPx(s, x, y, Math.random() < 0.5 ? WHITE : FALL[2]);
  }
  if (tick % 9 === 0) addRipple(ripples, pool.x + (Math.random() - 0.5) * fw, pool.y + 1, pool.rx * 1.1);
}

/* -------------------------------------------------------------- petals */

export interface Petal {
  x: number; y: number; vx: number; vy: number; landY: number;
  phase: number; floating: boolean; life: number; c: number; wide: boolean;
}
const PETAL_COLS = ['#ffc2d1', '#ffe4ec', '#f492b2', '#ffd3df'].map((c) => pack(c));

export function stepPetals(petals: Petal[], scene: Scene, tick: number, ripples: Ripple[]): Petal[] {
  if (scene.blossoms.length && tick % 7 === 0 && petals.length < 34) {
    const b = scene.blossoms[Math.floor(Math.random() * scene.blossoms.length)];
    petals.push({
      x: b.x, y: b.y, vx: 0.15 + Math.random() * 0.25, vy: 0.22 + Math.random() * 0.12,
      landY: b.y + 10 + Math.random() * 34, phase: Math.random() * 6, floating: false,
      life: 220 + Math.floor(Math.random() * 200), c: PETAL_COLS[Math.floor(Math.random() * PETAL_COLS.length)], wide: Math.random() < 0.4,
    });
  }
  for (const p of petals) {
    p.phase += 0.15;
    if (!p.floating) {
      p.x += p.vx + Math.sin(p.phase) * 0.35;
      p.y += p.vy;
      if (p.y >= p.landY) { p.floating = true; addRipple(ripples, p.x, p.y, 5); }
    } else {
      p.x += p.vx * 0.18 + Math.sin(p.phase * 0.3) * 0.04;
      p.y += 0.03;
      p.life--;
    }
  }
  return petals.filter((p) => p.life > 0 && p.x < scene.W + 2 && p.y < scene.H + 2);
}

/** floating=true draws petals resting on the water, false draws ones in the air. */
export function drawPetals(s: Surface, petals: Petal[], floating: boolean, tick: number): void {
  for (const p of petals) {
    if (p.floating !== floating) continue;
    if (p.life < 40 && (tick & 1)) continue; // dithered fade-out
    setPx(s, p.x, p.y, p.c);
    if (p.wide && (!floating || Math.sin(p.phase) > -0.5)) setPx(s, p.x + 1, p.y, p.c);
  }
}
