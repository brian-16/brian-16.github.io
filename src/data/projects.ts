/**
 * ✏️ Projects: edit freely. Order here = order of the rows and of the pond markers.
 *
 *  role     one line: what you did / the context
 *  overview a short paragraph for the Overview tab
 *  notes    a few bullets for the Notes tab (decisions, results, lessons)
 *  preview  which mini-demo the Preview tab hosts (see src/components/previews);
 *           leave it out and the tab is disabled
 *  gallery  screenshots (files under public/), shown by previews that offer a
 *           gallery and used as their fallback
 *  source / live   leave undefined and the button shows as unavailable
 *  marker   where the project's stepping stone sits in the pond:
 *             side   which margin beside the content column
 *             across 0 = screen edge … 1 = edge of the content column
 *             down   0 = top … 1 = bottom of the viewport
 *           Markers only appear when both margins are wide enough (≈1200 px+ screens).
 */

/**
 * ✏️ Your GitHub username. Every `githubRepo('name')` link below is built from it:
 * double-check it matches github.com/<username>/<repo> for each project.
 */
export const GITHUB_USER = 'brian-16';
export const githubRepo = (repo: string) => `https://github.com/${GITHUB_USER}/${repo}`;

export type PreviewKind = 'expectimax' | 'koi-steering' | 'apothecary';

export interface Project {
  id: string;
  title: string;
  role: string;
  stack: string[];
  overview: string;
  notes: string[];
  preview?: PreviewKind;
  gallery?: { src: string; caption: string }[];
  source?: string;
  live?: string;
  marker: { side: 'left' | 'right'; across: number; down: number };
}

export const projects: Project[] = [
  {
    id: 'expectimax-2048',
    title: '2048 Expectimax AI',
    role: 'CPSC 481 search agent & heuristics',
    stack: ['Python', 'NumPy', 'Tkinter', 'pytest'],
    overview:
      'Depth-3 expectimax agent for 2048, built as a CPSC 481 team project. It scores boards on empty cells, monotonicity, smoothness and a snake-pattern weight matrix, and reached the 2048 tile in 8 of 30 benchmark games; a one-move greedy baseline peaked at 512.',
    notes: [
      'Reached 2048 in 8/30 benchmark games; the greedy baseline never passed 512.',
      'Expectimax: max nodes pick moves, chance nodes average over tile spawns.',
      'Heuristic blends empty cells, monotonicity, smoothness and snake-pattern weights.',
      'The Preview tab runs a smaller depth-2 port right in the browser.',
    ],
    preview: 'expectimax',
    source: githubRepo('2048-expectimax'),
    marker: { side: 'left', across: 0.42, down: 0.3 },
  },
  {
    id: 'last-apothecary',
    title: 'The Last Apothecary',
    role: 'Godot 4 potion shop management sim',
    stack: ['Godot 4', 'GDScript', 'JSON data', 'Python tools'],
    overview:
      'A 2D pixel-art potion shop game. Grow herbs, fuse seeds and brew potions, serve a queue of odd customers, then hire them as staff until the shop runs itself. The Store and the Garden are simulated all the time, so workers keep harvesting out back while you serve at the counter.',
    notes: [
      'Data-driven: recipes, prices, spawn curves, wages and traits live in JSON behind a Config autoload.',
      'Only three autoloads hold global state, so New Game is just a reset plus a scene load.',
      'Workers run a job state machine on a staggered think tick and share per-frame answers, keeping a big staff cheap.',
      'A single Ledger records every gold movement, so the End of Day summary always balances.',
      'Python build scripts slice sprite sheets into SpriteFrames, tilesets and character rosters.',
    ],
    preview: 'apothecary',
    gallery: [
      { src: 'projects/last-apothecary/store.webp', caption: 'The Store right before closing' },
      { src: 'projects/last-apothecary/garden.webp', caption: 'Workers tending the Garden' },
      { src: 'projects/last-apothecary/book.webp', caption: "The Cauldron's recipe Book" },
      { src: 'projects/last-apothecary/placement.webp', caption: 'Painting garden plots in placement mode' },
      { src: 'projects/last-apothecary/ledger.webp', caption: 'End of Day ledger' },
      { src: 'projects/last-apothecary/workers.webp', caption: 'End of Day summary of workers' },
      { src: 'projects/last-apothecary/title.webp', caption: 'Title screen' },
    ],
    source: githubRepo('last-apothecary'),
    marker: { side: 'left', across: 0.4, down: 0.62 },
  },
];
