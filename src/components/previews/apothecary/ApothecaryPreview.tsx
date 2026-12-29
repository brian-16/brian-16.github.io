/**
 * The Last Apothecary: a Cauldron you can run in the browser.
 *
 * Uses the game's real recipes, prices, brew times and trait/luck numbers
 * (./data.ts, generated from the repo's JSON) and mirrors its rules:
 *   - Auto brews the most valuable potion you have ingredients for
 *     (station.gd → pick_auto_recipe / _demand_score)
 *   - a Fast worker brews 1.75x faster
 *   - a Lucky worker has a 35% chance per brew: half the time one potion turns
 *     Lucky (sells for 1.75x), otherwise the batch doubles (lucky.gd → roll_brew)
 * No game art is shipped: bottles and herb dots are drawn here.
 * If anything here throws, the preview falls back to the screenshot gallery.
 */
import { Component, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Project } from '../../../data/projects';
import Gallery from '../Gallery';
import { MiniButton } from '../MiniButton';
import { BREW_SPEED, HERB_CAP, HERBS, LUCKY, RECIPES, type Herb, type Recipe } from './data';

const DEMO_SPEED = 4; // the demo brews 4x faster than the game so it feels snappy

type Trait = keyof typeof BREW_SPEED;
type Pantry = Record<Herb, number>;
interface Brew { key: number; recipe: Recipe; count: number; lucky: boolean; gold: number }
interface Job { recipe: Recipe; start: number; ms: number }

const HERB_COLOR: Record<Herb, string> = {
  Mint: '#6fd18a', Root: '#b07a4a', Bloom: '#f49ab5', Lavender: '#a98be0', Ginger: '#e0b04a', Raspberry: '#e0456a',
  Tea: '#8fbf5a', Coffee: '#8a5a3a', Grape: '#8a5ac0', Hops: '#c8e06a', Pineapple: '#f2cf3a', Rhubarb: '#d4505a', Tulip: '#ff8ac0',
};
const LIQUID: Record<string, string> = {
  potion_red: '#e8433a', potion_orange: '#f28a2e', potion_green: '#6cc04a', potion_purple: '#9a5bd6',
  potion_yellow: '#f2cf3a', potion_pink: '#f27aa8', potion_teal: '#3ec6b8', phoenix_draught: '#ff6b35',
  midnight_brew: '#4a4fc0', vigor_vial: '#d0342c', duality_tonic: '#b04aa0', tulip_charm: '#ff9ec2',
  vintners_philter: '#8a2a5a', golden_ale: '#e6b422',
};

const STARTER: Pantry = Object.fromEntries(HERBS.map((h) => [h, ['Mint', 'Root', 'Bloom'].includes(h) ? 4 : 1])) as Pantry;
const canBrew = (p: Pantry, r: Recipe) => Object.entries(r.inputs).every(([h, n]) => p[h as Herb] >= (n ?? 0));

/** The game's Auto rule: highest price you can make, nudged away from potions already stocked. */
function autoPick(p: Pantry, stocked: Record<string, number>): Recipe | null {
  let best: Recipe | null = null, bestScore = -Infinity;
  for (const r of RECIPES) {
    if (!canBrew(p, r)) continue;
    const score = 1000 + r.price - (stocked[r.id] ?? 0) * 0.01;
    if (score > bestScore) { best = r; bestScore = score; }
  }
  return best;
}

/* ---------- pixel bottle (drawn, not game art) ---------- */
const BOTTLE = ['..ccc..', '..kgk..', '.kgggk.', 'kLLLLLk', 'kLlLLLk', 'kLLLLLk', 'kLLLLLk', '.kLLLk.', '..kkk..'];
function Bottle({ color, lucky = false, size = 3, empty = false }: { color: string; lucky?: boolean; size?: number; empty?: boolean }) {
  const fill: Record<string, string> = { c: '#a0703a', k: '#0b1f1a', g: '#cfe9e4', L: empty ? '#1d3a35' : color, l: empty ? '#24443e' : '#ffffffaa' };
  return (
    <svg viewBox="-1 -1 9 11" width={9 * size} height={11 * size} shapeRendering="crispEdges" aria-hidden="true" className="shrink-0">
      {BOTTLE.flatMap((row, y) => [...row].map((ch, x) => (ch === '.' ? null : <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={fill[ch]} />)))}
      {lucky && [[-1, 2], [7, 4], [0, 8], [6, 0]].map(([x, y]) => <rect key={`s${x}${y}`} x={x} y={y} width={1} height={1} fill="#ffd166" />)}
    </svg>
  );
}

const Dot = ({ herb }: { herb: Herb }) => <span aria-hidden="true" className="inline-block h-2 w-2 shrink-0 border border-ink" style={{ background: HERB_COLOR[herb] }} />;

function Brewer() {
  const [pantry, setPantry] = useState<Pantry>(STARTER);
  const [trait, setTrait] = useState<Trait>('none');
  const [auto, setAuto] = useState(false);
  const [job, setJob] = useState<Job | null>(null);
  const [progress, setProgress] = useState(0);
  const [shelf, setShelf] = useState<Brew[]>([]);
  const [gold, setGold] = useState(0);
  const [log, setLog] = useState('Pick a recipe, or turn on Auto.');
  const keyRef = useRef(0);

  const stocked = shelf.reduce<Record<string, number>>((m, b) => ({ ...m, [b.recipe.id]: (m[b.recipe.id] ?? 0) + b.count }), {});
  const autoChoice = autoPick(pantry, stocked);

  const start = (r: Recipe) => {
    if (job || !canBrew(pantry, r)) return;
    setPantry((p) => {
      const next = { ...p };
      for (const [h, n] of Object.entries(r.inputs)) next[h as Herb] -= n ?? 0;
      return next;
    });
    setJob({ recipe: r, start: performance.now(), ms: ((r.time / BREW_SPEED[trait]) * 1000) / DEMO_SPEED });
    setLog(`Brewing ${r.name}…`);
  };

  // progress + finish
  useEffect(() => {
    if (!job) return;
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - job.start) / job.ms);
      setProgress(t);
      if (t < 1) { raf = requestAnimationFrame(tick); return; }
      const r = job.recipe;
      let count = 1, lucky = false, value = r.price;
      if (trait === 'lucky' && Math.random() < LUCKY.brewChance) {
        if (Math.random() < LUCKY.luckyPotionShare) { lucky = true; value = Math.round(r.price * LUCKY.priceMultiplier); }
        else { count = 2; value = r.price * 2; }
      }
      setShelf((s) => [{ key: ++keyRef.current, recipe: r, count, lucky, gold: value }, ...s].slice(0, 7));
      setGold((g) => g + value);
      setLog(lucky ? `Lucky! A sparkling ${r.name}: ${value}g instead of ${r.price}g.` : count === 2 ? `Lucky! Double batch of ${r.name}: ${value}g.` : `${r.name} sold for ${value}g.`);
      setJob(null);
      setProgress(0);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [job, trait]);

  // Auto: keep the cauldron busy with the best recipe in stock
  useEffect(() => {
    if (!auto || job) return;
    if (!autoChoice) { setLog('Auto: nothing brewable. Restock the pantry.'); return; }
    const t = window.setTimeout(() => start(autoChoice), 250);
    return () => window.clearTimeout(t);
  });

  const bump = (h: Herb, d: number) => setPantry((p) => ({ ...p, [h]: Math.max(0, Math.min(HERB_CAP, p[h] + d)) }));
  const showing = job?.recipe ?? autoChoice;

  return (
    <div className="text-[18px] leading-tight">
      {/* controls */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="font-pixel text-[8px] text-stone">WORKER</span>
        {(['none', 'fast', 'lucky'] as Trait[]).map((t) => (
          <MiniButton key={t} onClick={() => setTrait(t)} pressed={trait === t}>{t.toUpperCase()}</MiniButton>
        ))}
        <span className="mx-1 h-4 w-px bg-cream/20" aria-hidden="true" />
        <MiniButton onClick={() => setAuto((a) => !a)} pressed={auto}>AUTO</MiniButton>
        <span className="ml-auto font-pixel text-[9px] text-[#ffd166]">{gold}g</span>
      </div>

      <div className="grid gap-4 sm:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        {/* pantry */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="font-pixel text-[8px] text-foam">PANTRY</span>
            <span className="flex gap-1.5">
              <MiniButton onClick={() => setPantry(STARTER)}>RESET</MiniButton>
              <MiniButton onClick={() => setPantry(Object.fromEntries(HERBS.map((h) => [h, 5])) as Pantry)}>FILL</MiniButton>
            </span>
          </div>
          <ul className="grid grid-cols-1 gap-x-3 gap-y-0.5 min-[420px]:grid-cols-2 sm:grid-cols-1">
            {HERBS.map((h) => (
              <li key={h} className="flex items-center gap-1.5">
                <Dot herb={h} />
                <span className="min-w-0 flex-1 truncate text-cream">{h}</span>
                <button type="button" aria-label={`Remove ${h}`} onClick={() => bump(h, -1)} className="px-1 font-pixel text-[9px] text-foam hover:text-cream">-</button>
                <span className="w-5 text-right tabular-nums text-lotus">{pantry[h]}</span>
                <button type="button" aria-label={`Add ${h}`} onClick={() => bump(h, 1)} className="px-1 font-pixel text-[9px] text-foam hover:text-cream">+</button>
              </li>
            ))}
          </ul>
        </div>

        {/* cauldron + recipes */}
        <div className="min-w-0">
          <div className="mb-2 flex items-center gap-3 border border-ink bg-[rgba(11,31,26,0.55)] p-2.5">
            <Bottle color={showing ? LIQUID[showing.icon] ?? '#7fd8c9' : '#7fd8c9'} empty={!showing} size={4} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-cream">{showing ? showing.name : 'Nothing brewable'}</p>
              <p className="text-stone">
                {showing
                  ? `${showing.price}g · ${(showing.time / BREW_SPEED[trait]).toFixed(1)}s in game${trait === 'fast' ? ' (Fast)' : ''}`
                  : 'add herbs'}
              </p>
              <div className="mt-1.5 h-2 border border-ink bg-ink" role="progressbar" aria-label="Brewing" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
                <div className="h-full bg-koi" style={{ width: `${progress * 100}%` }} />
              </div>
            </div>
          </div>
          <p aria-live="polite" className="mb-2 min-h-[2.5em] text-lotus">{log}</p>

          <ul aria-label="Cauldron recipes" className="max-h-[210px] overflow-y-auto border-t border-cream/10 pr-1">
            {RECIPES.map((r) => {
              const ok = canBrew(pantry, r);
              const isAuto = autoChoice?.id === r.id;
              return (
                <li key={r.id}>
                  <button
                    type="button"
                    disabled={!ok || !!job || auto}
                    onClick={() => start(r)}
                    className="flex w-full items-center gap-2 border-b border-cream/10 py-1 text-left enabled:hover:bg-[rgba(127,216,201,0.08)] disabled:cursor-default"
                  >
                    <Bottle color={LIQUID[r.icon] ?? '#7fd8c9'} size={2} empty={!ok} />
                    <span className={`min-w-0 flex-1 truncate ${ok ? 'text-cream' : 'text-stone/60'}`}>
                      {r.name}
                      {r.tier === 2 && <span className="ml-1 font-pixel text-[7px] text-[#ffd166]">T2</span>}
                      {isAuto && <span className="ml-1.5 font-pixel text-[7px] text-koi">AUTO</span>}
                    </span>
                    <span className="flex shrink-0 gap-0.5" aria-label={Object.entries(r.inputs).map(([h, n]) => `${n} ${h}`).join(', ')}>
                      {Object.entries(r.inputs).flatMap(([h, n]) => Array.from({ length: n ?? 0 }, (_, k) => <Dot key={`${h}${k}`} herb={h as Herb} />))}
                    </span>
                    <span className="w-9 shrink-0 text-right tabular-nums text-[#ffd166]">{r.price}g</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {/* sold shelf */}
      {shelf.length > 0 && (
        <ul aria-label="Recently sold" className="mt-3 flex flex-wrap items-end gap-3 border-t border-cream/10 pt-3">
          {shelf.map((b) => (
            <li key={b.key} className="flex flex-col items-center gap-0.5">
              <span className="flex">
                {Array.from({ length: b.count }, (_, k) => <Bottle key={k} color={LIQUID[b.recipe.icon] ?? '#7fd8c9'} lucky={b.lucky} size={2} />)}
              </span>
              <span className={`text-[15px] ${b.lucky || b.count > 1 ? 'text-[#ffd166]' : 'text-stone'}`}>+{b.gold}g</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ---------- fallback: if the brewer ever throws, show screenshots instead ---------- */
class Fallback extends Component<{ project: Project; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    return this.state.failed
      ? <Gallery project={this.props.project} note="The interactive preview couldn't start, so here are screenshots instead." />
      : this.props.children;
  }
}

export default function ApothecaryPreview({ project }: { project: Project }) {
  const [view, setView] = useState<'brewer' | 'shots'>('brewer');
  return (
    <div>
      <div className="mb-3 flex items-center gap-2">
        <MiniButton onClick={() => setView('brewer')} pressed={view === 'brewer'}>CAULDRON</MiniButton>
        <MiniButton onClick={() => setView('shots')} pressed={view === 'shots'}>SCREENSHOTS</MiniButton>
        <span className="ml-1 text-[16px] text-stone">real recipes &amp; rules from the repo</span>
      </div>
      {view === 'brewer' ? <Fallback project={project}><Brewer /></Fallback> : <Gallery project={project} />}
    </div>
  );
}
