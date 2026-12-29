# csportfolio

React + TypeScript + Tailwind portfolio over an animated pixel-art koi pond.

## Run it

```bash
npm install       # first time only
npm run dev       # dev server with hot reload → http://localhost:5173
```

Use `npm run dev` while working. **VS Code Live Server can't run this project from source**:
the browser can't load `.tsx` files or Tailwind directly, so opening `index.html` with
Live Server gives a blank page. Vite compiles them on the fly in dev mode.

## Build and preview the static site

```bash
npm run build     # type-check, then write the static site to dist/
npm run preview   # serve dist/ → http://localhost:4173
```

`dist/` is plain HTML/CSS/JS. `vite.config.ts` sets `base: './'`, so asset paths are
relative and the build works from any folder:

- **Live Server:** after `npm run build`, right-click `dist/index.html` → *Open with Live Server*.
  (Opening the file straight from disk with `file://` won't work; browsers block module scripts there.)
- **Vercel:** import the repo. Build command `npm run build`, output directory `dist`.
- **GitHub Pages:** publish the contents of `dist/` (e.g. with the `actions/deploy-pages` workflow,
  or push `dist/` to a `gh-pages` branch). Works for both `user.github.io` and `user.github.io/repo/`.

## Editing

- **Projects** (rows, Field Notes tabs, links, pond marker positions): `src/data/projects.ts`
- **Project previews** (the mini demos in the Preview tab): `src/components/previews/`;
  register new ones in `previews/index.ts`. They're lazy-loaded, so each one's code only
  downloads when its Preview tab is opened.
- **Project screenshots:** put images under `public/projects/<id>/` and list them in the
  project's `gallery` field.
- **The Last Apothecary cauldron data:** generated from the game's JSON. After rebalancing the game, run
  `python scripts/sync-apothecary-data.py <path to last-apothecary>`. Only numbers are copied: the
  game's art packs don't allow redistributing their files, so the preview draws its own bottles.
- **Hero, contact links, photo path:** `src/config.ts`
- **Photo:** drop a square image at `public/me.jpg` (falls back to a pixel placeholder)
- **Resume:** save it as `public/resume.pdf` (the Resume section shows an empty state until it exists).
  The *Upload PDF* tool only appears under `npm run dev`, for checking a PDF before you publish it.
  It previews in your own browser tab; nothing is uploaded or saved. The live build leaves it out,
  so commit `public/resume.pdf` and rebuild to change the published resume.
- **GitHub links:** `GITHUB_USER` at the top of `src/data/projects.ts` builds every project's Source link.
- **Pond scene layout** (props pinned to edges/corners, project stepping stones): `src/pond/scene.ts`
- **Koi physics** (tuning constants at the top): `src/pond/koi.ts`
- **Animated effects** (ripples, waterfall, petals, caustics): `src/pond/effects.ts`
- **Canvas component / loop / input / marker rings:** `src/components/KoiPondCanvas.tsx`
- **Pond ↔ UI link** (hovered/selected project, ripple pulses): `src/pond/link.ts`

The stepping-stone markers only appear when there's room in the margins beside the content
(roughly 1200 px+ wide screens). On narrower screens the project rows do everything on their own.
