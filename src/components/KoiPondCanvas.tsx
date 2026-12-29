/**
 * Full-bleed animated pixel koi pond, fixed behind the page.
 *
 * The pond renders into a low-res canvas (≈190 px on the short side) that is
 * scaled up with `image-rendering: pixelated`. Layers per frame:
 *   water bg → caustics/shimmer → ripples → koi shadows → koi → floating
 *   petals → waterfall → props (fg) → falling petals
 *
 * Scene layout lives in ../pond/scene.ts, koi steering in ../pond/koi.ts,
 * animated effects in ../pond/effects.ts.
 *
 * Top-edge props start below the element marked `data-pond-top-inset`
 * (the sticky header), so they are never hidden behind it.
 *
 * Project markers (mossy stepping stones) sit in the margins beside the
 * element marked `data-pond-dock`. Hover/selection state and ripple pulses
 * flow through ../pond/link.ts.
 */
import { useEffect, useRef } from 'react';
import { projects } from '../data/projects';
import { useReducedMotion } from '../hooks/useReducedMotion';
import {
  addBurst, addRipple, drawCaustics, drawPetals, drawRipples, drawShimmer, drawWaterfall, stepPetals, stepRipples,
  type Petal, type Ripple,
} from '../pond/effects';
import { createKoi, drawKoi, scatterKoi, updateKoi, type Cursor, type Koi } from '../pond/koi';
import { pondLink, type Rect } from '../pond/link';
import { blendPx, clamp, ellipsePixels, mulberry32, pack, setPx, shadeIdx, type Surface } from '../pond/pixel';
import { buildScene, type MarkerLayout, type Scene } from '../pond/scene';

const TICK_MS = 1000 / 20;   // fixed simulation + render rate
const FLICK_SPEED = 2.4;     // screen px per ms that counts as a "fast" cursor move
const IDLE_MS = 6000;        // cursor ignored after this long without movement
const PAUSE_MS = 450;        // still this long → koi orbit curiously

const RING_HOVER = pack('#c8fff2');
const RING_SELECT = pack('#ff6b35');

interface PondEngine {
  setAnimated(on: boolean): void;
  destroy(): void;
}

function createPond(canvas: HTMLCanvasElement, probe: HTMLElement): PondEngine {
  const ctx = canvas.getContext('2d')!;
  const rnd = mulberry32(99);
  let S = 1, W = 0, H = 0, lastVW = 0, lastVH = 0;
  let scene: Scene;
  let koi: Koi[] = [];
  let img: ImageData;
  let frame: Surface;
  let mask: Uint8Array;
  let ripples: Ripple[] = [];
  let petals: Petal[] = [];
  let tick = 0;

  const cursor: Cursor = { x: 0, y: 0, engaged: false, paused: false };
  let pointerIn = false, lastMove = -1e9, lastBurst = 0, lastSX = 0, lastSY = 0, lastT = 0;

  function resize(force = false): boolean {
    const vw = Math.max(window.innerWidth, document.documentElement.clientWidth || 0);
    const vh = Math.max(window.innerHeight, probe.offsetHeight || 0);
    if (!force && vw === lastVW && Math.abs(vh - lastVH) < 4) return false;
    lastVW = vw;
    lastVH = vh;
    S = Math.max(2, Math.round(Math.min(vw, vh) / 190));
    W = Math.ceil(vw / S);
    H = Math.ceil(vh / S);
    canvas.width = W;
    canvas.height = H;
    canvas.style.width = `${W * S}px`;
    canvas.style.height = `${H * S}px`;
    img = ctx.createImageData(W, H);
    frame = { w: W, h: H, px: new Uint32Array(img.data.buffer) };
    mask = new Uint8Array(W * H);
    const header = document.querySelector<HTMLElement>('[data-pond-top-inset]');
    scene = buildScene(W, H, header ? Math.round(header.offsetHeight / S) : 0, markerLayout());
    koi = createKoi(scene, clamp(Math.round(W / 50) + 1, 4, 8));
    ripples = [];
    petals = [];
    pondLink.setMarkers(
      scene.markers.map((m) => ({ id: m.id, x: m.x * S, y: m.y * S, w: (m.rx * 2 + 4) * S, h: (m.ry * 2 + 4) * S })),
    );
    return true;
  }

  function markerLayout(): MarkerLayout | undefined {
    const dock = document.querySelector<HTMLElement>('[data-pond-dock]');
    if (!dock) return undefined;
    const r = dock.getBoundingClientRect();
    return { specs: projects.map((p) => ({ id: p.id, ...p.marker })), gutterL: r.left / S, gutterR: W - r.right / S };
  }

  /** Ripple that skips from the hovered element toward its marker, then rings out round it. */
  function pulse(id: string, from?: Rect) {
    if (!running) return;
    const m = scene.markers.find((mk) => mk.id === id);
    if (!m) {
      // markers hidden (narrow screen): ring out at the element's edge instead
      if (from) {
        const x = from.left / S, y = (from.top + from.bottom) / 2 / S;
        addRipple(ripples, x, y, 9);
        addRipple(ripples, x, y, 14, 4);
      }
      return;
    }
    let lead = 0;
    if (from) {
      const sx = clamp(m.x * S, from.left, from.right) / S;
      const sy = clamp(m.y * S, from.top, from.bottom) / S;
      const dx = m.x - sx, dy = m.y - sy, dist = Math.hypot(dx, dy);
      const steps = Math.min(7, Math.floor(dist / 10));
      for (let i = 1; i <= steps; i++) {
        const t = i / (steps + 1);
        addRipple(ripples, sx + dx * t, sy + dy * t, 3 + t * 2, i * 2);
      }
      lead = steps * 2;
    }
    addRipple(ripples, m.x, m.y, m.rx + 9, lead + 1);
    addRipple(ripples, m.x, m.y, m.rx + 15, lead + 5);
  }

  /**
   * Hovered stone: a soft foam ring at the waterline (plus expanding ripples
   * spawned in step()). Selected stone: a marching koi-orange ring.
   */
  function drawMarkerRings(animated: boolean) {
    const { hovered, selected } = pondLink.get();
    for (const m of scene.markers) {
      const wx = m.x, wy = m.y + m.ry * 0.45; // waterline centre
      if (m.id === selected) {
        const p = ellipsePixels(wx, wy, m.rx + 3, m.ry * 0.75 + 2);
        const march = animated ? tick >> 2 : 0;
        for (let i = 0; i < p.length; i += 2) if (((i >> 1) + march) % 3 !== 0) setPx(frame, p[i], p[i + 1], RING_SELECT);
      }
      if (m.id === hovered) {
        const grow = m.id === selected ? 2 : 0;
        const a = ellipsePixels(wx, wy, m.rx + 4 + grow, m.ry * 0.75 + 3 + grow);
        for (let i = 0; i < a.length; i += 2) if (((a[i] + a[i + 1]) & 1) === 0) blendPx(frame, a[i], a[i + 1], RING_HOVER, 0.6);
      }
    }
  }

  function burst(x: number, y: number) {
    addBurst(ripples, x, y);
    scatterKoi(koi, x, y, 60);
  }

  function step() {
    tick++;
    if (tick % 20 === 0 && resize()) return;
    const now = performance.now();
    cursor.engaged = pointerIn && now - lastMove < IDLE_MS;
    cursor.paused = now - lastMove > PAUSE_MS;
    updateKoi(koi, scene, cursor, rnd);
    ripples = stepRipples(ripples);
    petals = stepPetals(petals, scene, tick, ripples);
    const hov = pondLink.get().hovered;
    if (hov && tick % 16 === 0) {
      const m = scene.markers.find((mk) => mk.id === hov);
      if (m) addRipple(ripples, m.x, m.y + m.ry * 0.45, m.rx + 10);
    }
    if (tick % 70 === 0) ripples.push({ x: scene.cairnBase.x, y: scene.cairnBase.y, r: 1, max: scene.cairnBase.r * 1.6, delay: 0 });
  }

  function render(animated: boolean) {
    frame.px.set(scene.bg.px);
    if (animated) {
      drawCaustics(frame, scene, tick);
      drawShimmer(frame, scene, tick);
    }
    drawRipples(frame, ripples);
    const shadow = { mask, list: [] as number[] };
    for (const k of koi) drawKoi(frame, k, shadow);
    for (const i of shadow.list) { shadeIdx(frame.px, i, 0.66); mask[i] = 0; }
    for (const k of koi) drawKoi(frame, k, null);
    drawMarkerRings(animated);
    drawPetals(frame, petals, true, tick);
    drawWaterfall(frame, scene, tick, animated ? ripples : []);
    const { fg, fgList } = scene;
    for (let j = 0; j < fgList.length; j++) { const i = fgList[j]; frame.px[i] = fg.px[i]; }
    drawPetals(frame, petals, false, tick);
    ctx.putImageData(img, 0, 0);
  }

  /* ---------- input ---------- */
  const onMove = (e: PointerEvent) => {
    const now = performance.now();
    const speed = Math.hypot(e.clientX - lastSX, e.clientY - lastSY) / Math.max(1, now - lastT);
    lastSX = e.clientX; lastSY = e.clientY; lastT = now;
    cursor.x = e.clientX / S;
    cursor.y = e.clientY / S;
    pointerIn = true;
    lastMove = now;
    if (e.pointerType === 'mouse' && speed > FLICK_SPEED && now - lastBurst > 350) {
      lastBurst = now;
      burst(cursor.x, cursor.y);
    }
  };
  const onDown = (e: PointerEvent) => {
    cursor.x = e.clientX / S;
    cursor.y = e.clientY / S;
    pointerIn = true;
    lastMove = performance.now();
    burst(cursor.x, cursor.y);
  };
  const onLeave = () => { pointerIn = false; };
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerdown', onDown, { passive: true });
  document.documentElement.addEventListener('mouseleave', onLeave);

  let resizeTimer = 0;
  const onResize = () => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => { if (resize() && !running) render(false); }, 150);
  };
  window.addEventListener('resize', onResize);

  const offPulse = pondLink.onPulse(pulse);
  // hover / selection changed while paused (reduced motion) → redraw the rings once
  const offLink = pondLink.subscribe(() => { if (!running && frame) render(false); });

  /* ---------- loop ---------- */
  let raf = 0, running = false, last = 0, acc = 0;
  const loop = (now: number) => {
    acc += Math.min(now - last, 500);
    last = now;
    if (acc >= TICK_MS) {
      while (acc >= TICK_MS) { step(); acc -= TICK_MS; }
      render(true);
    }
    raf = requestAnimationFrame(loop);
  };

  resize();
  render(false);
  // header height can change once web fonts swap in → re-measure the top inset
  let alive = true;
  document.fonts?.ready.then(() => { if (alive && resize(true) && !running) render(false); });

  return {
    setAnimated(on) {
      if (on && !running) {
        running = true;
        last = performance.now();
        acc = 0;
        raf = requestAnimationFrame(loop);
      } else if (!on && running) {
        running = false;
        cancelAnimationFrame(raf);
        ripples = [];
        petals = [];
        render(false);
      }
    },
    destroy() {
      alive = false;
      running = false;
      cancelAnimationFrame(raf);
      clearTimeout(resizeTimer);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('resize', onResize);
      document.documentElement.removeEventListener('mouseleave', onLeave);
      offPulse();
      offLink();
      pondLink.setMarkers([]);
    },
  };
}

export default function KoiPondCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const probeRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<PondEngine | null>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const engine = createPond(canvasRef.current!, probeRef.current!);
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setAnimated(!reduced);
  }, [reduced]);

  return (
    <>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed left-0 top-0 z-0 [image-rendering:pixelated]"
      />
      {/* readability veil: a touch darker at the top and bottom */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[1] bg-[linear-gradient(180deg,rgba(4,22,20,0.32)_0%,rgba(4,22,20,0.06)_35%,rgba(4,22,20,0.06)_65%,rgba(4,22,20,0.38)_100%)]"
      />
      <div ref={probeRef} aria-hidden="true" className="pointer-events-none invisible fixed top-0 h-lvh w-0" />
    </>
  );
}
