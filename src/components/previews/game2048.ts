/**
 * Minimal 2048 rules + a depth-2 expectimax for the in-browser preview.
 * (The real project searches depth 3 with a richer heuristic, in Python.)
 */

export type Board = number[]; // 16 cells, row-major, 0 = empty, else the tile value
export type Dir = 0 | 1 | 2 | 3;
export const DIR_NAMES = ['UP', 'RIGHT', 'DOWN', 'LEFT'] as const;
const DIRS: Dir[] = [0, 1, 2, 3];

/** For each direction, 4 lines of cell indices, listed from the edge tiles slide toward. */
const LINES: number[][][] = DIRS.map((d) =>
  [0, 1, 2, 3].map((a) =>
    [0, 1, 2, 3].map((b) => {
      if (d === 0) return a + b * 4;        // up: column a, top first
      if (d === 2) return a + (3 - b) * 4;  // down
      if (d === 3) return a * 4 + b;        // left: row a, left first
      return a * 4 + (3 - b);               // right
    }),
  ),
);

export function slide(board: Board, d: Dir): { board: Board; moved: boolean; gained: number } {
  const out = board.slice();
  let moved = false, gained = 0;
  for (const line of LINES[d]) {
    const vals = line.map((i) => board[i]).filter(Boolean);
    const merged: number[] = [];
    for (let k = 0; k < vals.length; k++) {
      if (vals[k] === vals[k + 1]) {
        merged.push(vals[k] * 2);
        gained += vals[k] * 2;
        k++;
      } else merged.push(vals[k]);
    }
    line.forEach((cell, j) => {
      const v = merged[j] ?? 0;
      if (board[cell] !== v) moved = true;
      out[cell] = v;
    });
  }
  return { board: out, moved, gained };
}

const empties = (b: Board) => b.reduce<number[]>((acc, v, i) => (v ? acc : (acc.push(i), acc)), []);

export function spawn(b: Board, rnd: () => number): Board {
  const free = empties(b);
  if (!free.length) return b;
  const out = b.slice();
  out[free[Math.floor(rnd() * free.length)]] = rnd() < 0.9 ? 2 : 4;
  return out;
}

export function newBoard(rnd: () => number): Board {
  return spawn(spawn(Array<number>(16).fill(0), rnd), rnd);
}

export const canMove = (b: Board) => DIRS.some((d) => slide(b, d).moved);

/* snake-pattern weights: big tiles snake along the rows from the top-left corner */
const SNAKE_ORDER = [15, 14, 13, 12, 8, 9, 10, 11, 7, 6, 5, 4, 0, 1, 2, 3];
const SNAKE_W = SNAKE_ORDER.map((r) => Math.pow(4, r - 15));

function heuristic(b: Board): number {
  let snake = 0, free = 0;
  for (let i = 0; i < 16; i++) {
    snake += b[i] * SNAKE_W[i];
    if (!b[i]) free++;
  }
  return snake + free * 0.25;
}

function chance(b: Board, depth: number): number {
  const free = empties(b);
  if (!free.length) return maxNode(b, depth);
  let sum = 0;
  for (const i of free) {
    for (const [v, p] of [[2, 0.9], [4, 0.1]] as const) {
      b[i] = v;
      sum += p * maxNode(b, depth);
    }
    b[i] = 0;
  }
  return sum / free.length;
}

function maxNode(b: Board, depth: number): number {
  if (depth === 0) return heuristic(b);
  let best = -Infinity;
  for (const d of DIRS) {
    const r = slide(b, d);
    if (r.moved) best = Math.max(best, chance(r.board, depth - 1));
  }
  return best === -Infinity ? 0 : best; // stuck = worst outcome
}

/** Expected value of each move (null = move does nothing). Two plies of moves, two of spawns. */
export function scoreMoves(b: Board): (number | null)[] {
  return DIRS.map((d) => {
    const r = slide(b, d);
    return r.moved ? chance(r.board, 1) : null;
  });
}
