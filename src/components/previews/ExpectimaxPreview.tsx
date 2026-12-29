import { useEffect, useMemo, useState } from 'react';
import { mulberry32 } from '../../pond/pixel';
import { canMove, DIR_NAMES, newBoard, scoreMoves, slide, spawn, type Board, type Dir } from './game2048';
import { MiniButton } from './MiniButton';

const TILE: Record<number, string> = {
  2: '#f5f0e6', 4: '#ffe8d6', 8: '#ffc29a', 16: '#ff9a5a', 32: '#ff6b35', 64: '#e8502a',
  128: '#ffd166', 256: '#ffb627', 512: '#7fd8c9', 1024: '#8cc95a', 2048: '#5f9e44',
};

interface Game { board: Board; score: number; seed: number; rnd: () => number }

function freshGame(seed: number): Game {
  const rnd = mulberry32(seed);
  return { board: newBoard(rnd), score: 0, seed, rnd };
}

/** Depth-2 expectimax playing 2048, with the expected value of each move shown live. */
export default function ExpectimaxPreview() {
  const [game, setGame] = useState(() => freshGame(481));
  const [auto, setAuto] = useState(false);

  const scores = useMemo(() => scoreMoves(game.board), [game.board]);
  const best = scores.reduce<number>((bi, s, i) => (s !== null && (bi < 0 || s > (scores[bi] ?? -Infinity)) ? i : bi), -1);
  const over = best < 0 || !canMove(game.board);
  const maxTile = Math.max(...game.board);

  const step = () =>
    setGame((g) => {
      const s = scoreMoves(g.board);
      let d = -1;
      s.forEach((v, i) => { if (v !== null && (d < 0 || v > (s[d] ?? -Infinity))) d = i; });
      if (d < 0) return g;
      const r = slide(g.board, d as Dir);
      return { ...g, board: spawn(r.board, g.rnd), score: g.score + r.gained };
    });

  useEffect(() => {
    if (!auto || over) return;
    const t = window.setInterval(step, 160);
    return () => window.clearInterval(t);
  }, [auto, over]);

  const valid = scores.filter((s): s is number => s !== null);
  const lo = Math.min(...valid), hi = Math.max(...valid);

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
      <div
        role="img"
        aria-label={`2048 board, highest tile ${maxTile}`}
        className="grid w-[168px] shrink-0 grid-cols-4 gap-1 border border-ink bg-[rgba(11,31,26,0.7)] p-1"
      >
        {game.board.map((v, i) => (
          <div
            key={i}
            className="flex aspect-square items-center justify-center font-pixel leading-none text-ink"
            style={{ background: v ? TILE[v] ?? '#3f7a35' : 'rgba(127,216,201,0.08)', fontSize: v >= 1000 ? 7 : v >= 100 ? 8 : 10 }}
          >
            {v || ''}
          </div>
        ))}
      </div>

      <div className="min-w-0 flex-1">
        <dl className="mb-3 flex gap-5 text-[19px] leading-none">
          <div><dt className="inline text-stone">score </dt><dd className="inline text-cream">{game.score}</dd></div>
          <div><dt className="inline text-stone">best tile </dt><dd className="inline text-cream">{maxTile}</dd></div>
        </dl>
        <ul aria-label="Expected value per move" className="mb-4 space-y-1.5">
          {scores.map((s, i) => (
            <li key={i} className="flex items-center gap-2 text-[17px] leading-none">
              <span className={`w-12 font-pixel text-[8px] ${i === best ? 'text-koi' : 'text-foam'}`}>{DIR_NAMES[i]}</span>
              <span className="h-2.5 flex-1 border border-ink bg-[rgba(11,31,26,0.6)]">
                {s !== null && (
                  <span
                    className={`block h-full ${i === best ? 'bg-koi' : 'bg-foam/70'}`}
                    style={{ width: `${hi > lo ? 12 + ((s - lo) / (hi - lo)) * 88 : 100}%` }}
                  />
                )}
              </span>
              <span className="w-14 text-right text-stone">{s === null ? 'blocked' : s.toFixed(1)}</span>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2">
          <MiniButton onClick={step} disabled={over || auto}>STEP</MiniButton>
          <MiniButton onClick={() => setAuto((a) => !a)} disabled={over} pressed={auto}>AUTO</MiniButton>
          <MiniButton onClick={() => { setAuto(false); setGame((g) => freshGame(g.seed + 1)); }}>RESET</MiniButton>
        </div>
        {over && <p className="mt-2 text-[18px] text-lotus">No moves left. Reset to deal a new board.</p>}
      </div>
    </div>
  );
}
