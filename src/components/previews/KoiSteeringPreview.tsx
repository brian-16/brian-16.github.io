import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { MiniButton } from './MiniButton';

const W = 120, H = 72;
const SEP_R = 9;
const TAU = Math.PI * 2;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

interface Fish { x: number; y: number; heading: number; speed: number; trail: { x: number; y: number }[] }

const makeFish = (): Fish[] =>
  [[20, 18], [100, 20], [24, 56], [96, 54]].map(([x, y], i) => ({
    x, y, heading: i * 1.7, speed: 0.75 + i * 0.07, trail: Array.from({ length: 7 }, () => ({ x, y })),
  }));

/**
 * Four "koi" chasing the pointer, with the two behaviours that matter
 * switchable: separation (no stacking) and the turn-rate cap (no snapping).
 */
export default function KoiSteeringPreview() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [separation, setSeparation] = useState(true);
  const [turnCap, setTurnCap] = useState(true);
  const opts = useRef({ separation, turnCap });
  opts.current = { separation, turnCap };
  const reduced = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    const fish = makeFish();
    const target = { x: W / 2, y: H / 2, live: false };
    let t = 0;

    const step = () => {
      t++;
      if (!target.live) {
        target.x = W / 2 + Math.cos(t * 0.02) * 34;
        target.y = H / 2 + Math.sin(t * 0.04) * 16;
      }
      const { separation: sep, turnCap: cap } = opts.current;
      fish.forEach((f, i) => {
        let fx = target.x - f.x, fy = target.y - f.y;
        const dist = Math.hypot(fx, fy) || 1;
        fx /= dist; fy /= dist;
        if (sep) {
          fish.forEach((o, j) => {
            if (i === j) return;
            const sx = f.x - o.x, sy = f.y - o.y, d = Math.hypot(sx, sy);
            if (d > 0.01 && d < SEP_R) { fx += (sx / d) * (1 - d / SEP_R) * 2.5; fy += (sy / d) * (1 - d / SEP_R) * 2.5; }
          });
        }
        const diff = wrap(Math.atan2(fy, fx) - f.heading);
        f.heading = wrap(f.heading + (cap ? clamp(diff * 0.35, -0.12, 0.12) : diff));
        const v = f.speed * clamp(dist / 12, 0.35, 1);
        f.x = clamp(f.x + Math.cos(f.heading) * v, 1, W - 2);
        f.y = clamp(f.y + Math.sin(f.heading) * v, 1, H - 2);
        f.trail.unshift({ x: f.x, y: f.y });
        f.trail.length = 7;
      });
    };

    const px = (x: number, y: number, c: string) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); };
    const draw = () => {
      ctx.fillStyle = '#155a56';
      ctx.fillRect(0, 0, W, H);
      for (let y = 0; y < H; y += 6) for (let x = (y / 6) % 2 ? 3 : 0; x < W; x += 6) px(x, y, '#1b6f69');
      // target cross
      for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) px(target.x + dx, target.y + dy, '#ffe8d6');
      for (const f of fish) {
        if (opts.current.separation) {
          for (let a = 0; a < TAU; a += TAU / 20) px(f.x + Math.cos(a) * (SEP_R / 2), f.y + Math.sin(a) * (SEP_R / 2), '#2f9e93');
        }
        f.trail.forEach((p, k) => px(p.x, p.y, k < 2 ? '#ff6b35' : k < 5 ? '#f5f0e6' : '#e3dac8'));
        px(f.x + Math.cos(f.heading), f.y + Math.sin(f.heading), '#151515');
      }
    };

    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      target.x = ((e.clientX - r.left) / r.width) * W;
      target.y = ((e.clientY - r.top) / r.height) * H;
      target.live = true;
      if (reduced) { for (let k = 0; k < 4; k++) step(); draw(); }
    };
    const onLeave = () => { target.live = false; };
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerleave', onLeave);

    let raf = 0, last = 0;
    const loop = (now: number) => {
      if (now - last >= 33) { last = now; step(); draw(); }
      raf = requestAnimationFrame(loop);
    };
    if (reduced) draw();
    else raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerleave', onLeave);
    };
  }, [reduced]);

  return (
    <div>
      <canvas
        ref={canvasRef}
        width={W}
        height={H}
        aria-label="Four pixel fish steering toward the pointer"
        role="img"
        className="block aspect-[5/3] w-full max-w-[420px] touch-none border border-ink [image-rendering:pixelated]"
      />
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <MiniButton onClick={() => setSeparation((v) => !v)} pressed={separation}>SEPARATION</MiniButton>
        <MiniButton onClick={() => setTurnCap((v) => !v)} pressed={turnCap}>TURN CAP</MiniButton>
        <span className="text-[18px] text-stone">
          {!separation ? 'they stack on the target' : !turnCap ? 'headings snap and jitter' : 'spaced out, smooth turns'}
        </span>
      </div>
    </div>
  );
}
