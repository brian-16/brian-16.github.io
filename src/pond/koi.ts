/**
 * Koi steering. Each fish blends a few forces into a desired heading, then
 * turns toward it at a capped angular rate (no snapping):
 *   seek        → wander target near its home spot, or an offset slot on a
 *                 ring around the cursor (its own angle + radius, so fish
 *                 surround the cursor instead of stacking on it)
 *   separation  → pushes away from other koi's head / body / tail points
 *   bounds      → keeps them inside the open water
 *   obstacles   → steers round rocks, the cairn and the waterfall
 *   scatter     → brief flee + speed burst after a click or fast flick
 * Positions are floats; the renderer rounds everything to whole pixels.
 */
import { clamp, mulberry32, type Sprite, type Surface, setPx } from './pixel';
import type { Circle, Scene } from './scene';
import { koiSprite, type KoiVariant } from './sprites';

interface Pt { x: number; y: number }

export interface Cursor {
  x: number;
  y: number;
  engaged: boolean; // pointer is over the page and moved recently
  paused: boolean;  // pointer has been still for a moment → curious orbit
}

export interface Koi {
  spr: Sprite;
  len: number;
  x: number;
  y: number;
  heading: number;
  speed: number;
  baseSpeed: number;
  trail: Pt[];
  phase: number;
  home: Pt;
  target: Pt;
  wanderTimer: number;
  ringAngle: number;
  ringRadius: number;
  orbitDir: number;
  scatter: number;
  shy: number;
  flee: Pt;
}

const VARIANTS: KoiVariant[] = ['kohaku', 'gold', 'calico', 'orange', 'kohaku', 'gold', 'calico', 'orange'];
const TAU = Math.PI * 2;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/* tuning */
const SEP_R = 18;          // personal space, px
const CURIOUS_R = 95;      // how far away a koi notices the cursor
const MAX_CURIOUS = 4;     // nearest N koi respond to the cursor
const TURN = 0.075;        // rad / tick normal turn-rate cap
const TURN_FAST = 0.2;     // rad / tick while scattering
const ORBIT = 0.03;        // rad / tick ring rotation while cursor rests

export function createKoi(scene: Scene, count: number): Koi[] {
  const rnd = mulberry32(4242);
  const homes = spreadPoints(scene, count, rnd);
  return homes.map((home, i) => {
    const len = 32 + Math.floor(rnd() * 10);
    const heading = rnd() * TAU;
    const k: Koi = {
      spr: koiSprite(len, VARIANTS[i % VARIANTS.length], 11 + i * 17),
      len,
      x: home.x,
      y: home.y,
      heading,
      speed: 0.3,
      baseSpeed: 0.3 + rnd() * 0.12,
      trail: [],
      phase: rnd() * TAU,
      home,
      target: { ...home },
      wanderTimer: 0,
      ringAngle: (i / count) * TAU + rnd() * 0.4,
      ringRadius: 14 + (i % 3) * 9 + rnd() * 4,
      orbitDir: i % 2 ? 1 : -1,
      scatter: 0,
      shy: 0,
      flee: { x: 0, y: 0 },
    };
    for (let d = 0; d <= len + 6; d++) k.trail.push({ x: k.x - Math.cos(heading) * d, y: k.y - Math.sin(heading) * d });
    return k;
  });
}

/** Best-candidate sampling: homes spread evenly over open water. */
function spreadPoints(scene: Scene, n: number, rnd: () => number): Pt[] {
  const { swim } = scene;
  const pts: Pt[] = [];
  const pad = 18;
  for (let i = 0; i < n; i++) {
    let best: Pt | null = null;
    let bestD = -1;
    for (let c = 0; c < 30; c++) {
      const p = { x: swim.x0 + pad + rnd() * (swim.x1 - swim.x0 - pad * 2), y: swim.y0 + pad + rnd() * (swim.y1 - swim.y0 - pad * 2) };
      if (insideObstacle(p, scene.obstacles, 14)) continue;
      const d = pts.reduce((m, q) => Math.min(m, Math.hypot(p.x - q.x, p.y - q.y)), Infinity);
      if (d > bestD) { bestD = d; best = p; }
    }
    pts.push(best ?? { x: (swim.x0 + swim.x1) / 2, y: (swim.y0 + swim.y1) / 2 });
  }
  return pts;
}

const insideObstacle = (p: Pt, obs: Circle[], margin: number) => obs.some((o) => Math.hypot(p.x - o.x, p.y - o.y) < o.r + margin);

function trailPoint(tr: Pt[], d: number): Pt {
  let rem = d;
  for (let i = 0; i < tr.length - 1; i++) {
    const a = tr[i], b = tr[i + 1];
    const L = Math.hypot(b.x - a.x, b.y - a.y);
    if (L >= rem && L > 0) {
      const t = rem / L;
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    }
    rem -= L;
  }
  return tr[tr.length - 1];
}

/** Scare koi near (x, y): they dart away briefly and ignore the cursor for a bit. */
export function scatterKoi(koi: Koi[], x: number, y: number, radius: number): void {
  for (const k of koi) {
    const d = Math.hypot(k.x - x, k.y - y);
    if (d > radius) continue;
    k.scatter = Math.round(14 + (1 - d / radius) * 14);
    k.shy = k.scatter + 30;
    k.flee = { x, y };
  }
}

export function updateKoi(koi: Koi[], scene: Scene, cursor: Cursor, rnd: () => number): void {
  const { swim, obstacles } = scene;

  // which koi are curious: nearest few within range
  const curious = new Set<Koi>();
  if (cursor.engaged) {
    koi
      .filter((k) => k.shy <= 0 && Math.hypot(k.x - cursor.x, k.y - cursor.y) < CURIOUS_R)
      .sort((a, b) => Math.hypot(a.x - cursor.x, a.y - cursor.y) - Math.hypot(b.x - cursor.x, b.y - cursor.y))
      .slice(0, MAX_CURIOUS)
      .forEach((k) => curious.add(k));
  }

  // body sample points for separation (head, mid, tail)
  const bodies = koi.map((k) => [trailPoint(k.trail, 0), trailPoint(k.trail, k.len * 0.4), trailPoint(k.trail, k.len * 0.8)]);

  koi.forEach((k, ki) => {
    let fx = 0, fy = 0;
    let wantSpeed = k.baseSpeed;

    /* seek */
    let tx: number, ty: number;
    if (curious.has(k)) {
      if (cursor.paused) k.ringAngle += ORBIT * k.orbitDir;
      tx = cursor.x + Math.cos(k.ringAngle) * k.ringRadius;
      ty = cursor.y + Math.sin(k.ringAngle) * k.ringRadius * 0.8;
      wantSpeed = k.baseSpeed * 1.35;
    } else {
      if (--k.wanderTimer <= 0 || Math.hypot(k.target.x - k.x, k.target.y - k.y) < 8) {
        for (let tries = 0; tries < 8; tries++) {
          const a = rnd() * TAU, r = 10 + rnd() * 45;
          const p = { x: clamp(k.home.x + Math.cos(a) * r, swim.x0 + 6, swim.x1 - 6), y: clamp(k.home.y + Math.sin(a) * r * 0.8, swim.y0 + 6, swim.y1 - 6) };
          if (!insideObstacle(p, obstacles, 10)) { k.target = p; break; }
        }
        k.wanderTimer = 80 + Math.floor(rnd() * 120);
      }
      tx = k.target.x;
      ty = k.target.y;
    }
    const dx = tx - k.x, dy = ty - k.y;
    const dist = Math.hypot(dx, dy) || 1;
    fx += dx / dist;
    fy += dy / dist;
    wantSpeed *= clamp(dist / 26, 0.5, 1); // ease in on arrival but never stop

    /* separation from every other koi's body */
    const head = bodies[ki][0];
    for (let j = 0; j < koi.length; j++) {
      if (j === ki) continue;
      for (const q of bodies[j]) {
        const sx = head.x - q.x, sy = head.y - q.y, d = Math.hypot(sx, sy);
        if (d > 0.01 && d < SEP_R) {
          const f = (1 - d / SEP_R) * 3;
          fx += (sx / d) * f;
          fy += (sy / d) * f;
        }
      }
    }

    /* soft bounds */
    const edge = 14;
    if (k.x < swim.x0 + edge) fx += ((swim.x0 + edge - k.x) / edge) * 2;
    if (k.x > swim.x1 - edge) fx -= ((k.x - (swim.x1 - edge)) / edge) * 2;
    if (k.y < swim.y0 + edge) fy += ((swim.y0 + edge - k.y) / edge) * 2;
    if (k.y > swim.y1 - edge) fy -= ((k.y - (swim.y1 - edge)) / edge) * 2;

    /* obstacles */
    for (const o of obstacles) {
      const ox = k.x - o.x, oy = k.y - o.y, d = Math.hypot(ox, oy) || 1;
      const gap = d - o.r;
      const reach = o.hard ? 16 : 12; // start turning earlier round the big project stones
      if (gap < reach) {
        const f = clamp(1 - gap / reach, 0, 2) * (o.hard ? 2.4 : 1.8);
        fx += (ox / d) * f;
        fy += (oy / d) * f;
      }
    }

    /* scatter burst */
    let turnCap = TURN;
    if (k.scatter > 0) {
      const ax = k.x - k.flee.x, ay = k.y - k.flee.y, d = Math.hypot(ax, ay) || 1;
      fx += (ax / d) * 3.5;
      fy += (ay / d) * 3.5;
      wantSpeed = k.baseSpeed * 3.2;
      turnCap = TURN_FAST;
      k.scatter--;
    }
    if (k.shy > 0) k.shy--;

    /* smooth, rate-limited turn toward the blended heading */
    const desired = Math.atan2(fy, fx);
    const diff = wrap(desired - k.heading);
    k.heading = wrap(k.heading + clamp(diff * 0.35, -turnCap, turnCap));
    k.speed += (wantSpeed - k.speed) * (k.scatter > 0 ? 0.3 : 0.06);

    k.x += Math.cos(k.heading) * k.speed;
    k.y += Math.sin(k.heading) * k.speed;
    k.x = clamp(k.x, 2, scene.W - 2);
    k.y = clamp(k.y, 2, scene.H - 2);
    // never swim through a hard obstacle (project stones): project back onto its edge
    for (const o of obstacles) {
      if (!o.hard) continue;
      const ox = k.x - o.x, oy = k.y - o.y, d = Math.hypot(ox, oy);
      if (d < o.r) {
        const ux = d > 0.01 ? ox / d : Math.cos(k.heading), uy = d > 0.01 ? oy / d : Math.sin(k.heading);
        k.x = o.x + ux * o.r;
        k.y = o.y + uy * o.r;
      }
    }
    k.phase += 0.18 + k.speed * 0.55;

    k.trail.unshift({ x: k.x, y: k.y });
    let total = 0;
    for (let i = 1; i < k.trail.length; i++) {
      total += Math.hypot(k.trail[i].x - k.trail[i - 1].x, k.trail[i].y - k.trail[i - 1].y);
      if (total > k.len + 6) { k.trail.length = i + 1; break; }
    }
  });
}

/**
 * Draws a koi bent along its trail. In shadow mode it only marks a mask
 * (offset down-right) so overlapping samples darken the water just once.
 */
export function drawKoi(s: Surface, k: Koi, shadow: { mask: Uint8Array; list: number[] } | null): void {
  const { spr } = k;
  const L = spr.w, R = spr.h, C = (R - 1) / 2;
  const pts: Pt[] = [];
  for (let u = -1; u <= L + 1; u += 0.5) pts.push(trailPoint(k.trail, Math.max(0, u)));
  const eyes: number[] = [];
  for (let u = 0; u < L; u += 0.5) {
    const i = (u + 1) * 2;
    const p = pts[i], pa = pts[i - 2], pb = pts[i + 2];
    let tx = pa.x - pb.x, ty = pa.y - pb.y;
    const len = Math.hypot(tx, ty) || 1;
    tx /= len;
    ty /= len;
    const nx = -ty, ny = tx, t = u / L;
    const wig = Math.sin(k.phase - u * 0.22) * 1.6 * t * t;
    const col = u | 0;
    for (let v = 0; v < R; v += 0.5) {
      const c = spr.data[(v | 0) * L + col];
      if (!c) continue;
      const o = v - C - 0.25 + wig;
      const x = Math.round(p.x + nx * o), y = Math.round(p.y + ny * o);
      if (shadow) {
        const sx = x + 2, sy = y + 4;
        if (sx >= 0 && sy >= 0 && sx < s.w && sy < s.h) {
          const idx = sy * s.w + sx;
          if (!shadow.mask[idx]) { shadow.mask[idx] = 1; shadow.list.push(idx); }
        }
      } else if (spr.chars[v | 0][col] === 'k') eyes.push(x, y, c);
      else setPx(s, x, y, c);
    }
  }
  for (let i = 0; i < eyes.length; i += 3) setPx(s, eyes[i], eyes[i + 1], eyes[i + 2]);
}
