# How Thumper is put together

Written for Milestone 1 (December 2026). The first half records what was found before anything moved. The second half is how it works now.

## What was there before

One page, `js/main.js`, held nine sections and shared five variables between them. Thirteen modules, no build step, no tests.

| Section (`#route`) | What it does | Depended on |
|---|---|---|
| `garage` (home) | Eight bikes: pull apart, see inside, start, paint, part cards, save and load `.glb`, owner reports | garage, models, data, sound, stage |
| `sit` | Riding position from your height | sit, models, stage |
| `ride` | Three roads, four times of day, monsoon, traffic, scored chai run | ride, physics, sound, stage |
| `sound` | Engine sounds, firing dial, guessing game | sound |
| `match` | Eight-question quiz | data, sound, wallpaper renderer |
| `bikes` | Compare three, drag strip, sales, encyclopedia | physics, data, wallpaper renderer |
| `manual` | Questions, planner, fluids, fault finder | data, Claude if present |
| `history` | The 1885 riding car, timeline | first, stage |
| `wallpapers` | Seven scenes, five sizes | walls, stage |

**Rendering.** One renderer, made once. The frame loop re-queued itself forever, even with no 3D view on screen or with the tab hidden. Fixed.

**Listeners outside `#main`.** `hashchange` (app), `keydown` (ride setup), `keydown` and `keyup` (while the ride view is open), `click` (garage menu), one `ResizeObserver` (renderer), one `MutationObserver` (garage), one `IntersectionObserver` (wallpapers), and OrbitControls on the canvas (one set per 3D view, made once). Each section removed its own by hand.

**Saved data.** Loose `localStorage` keys with no version: `thumper-bike`, `-cm`, `-paint`, `-three`, `-plan-<bike>`, `-best-<road>[-wet]`. Two files wrote them.

**Hidden dependencies found on the way**
- Five of the eight bikes were added to `BIKES` as a side effect of loading the encyclopedia data. They now live in `data/bikes.js`.
- The throttle cover was filed under a system that does not exist, so it was missing from the parts list. Fixed.
- Built bikes were kept forever, and a loaded `.glb` was never freed. Both are now handled.

## How it works now

```text
thumper/
  index.html, assets/   the published build. Do not edit: `npm run build` replaces them
  src/
    index.html          the source page
    app/                main (start-up), router, sections (route table), state, debug
    core/               renderer, loop, lighting, scenery, camera, assets, storage, lifecycle, host
    features/<name>/    one folder per section: index.js is the page, scene.js its 3D view
    models/             bikes (cache), glb (import and export), procedural/ (the engineering models)
    data/ physics/ audio/ ui/ assets/
  tests/unit, tests/e2e
  scripts/build.js, scripts/serve.js
```

**Router.** `#name` opens a section. The old one is fully closed before the new one opens. Code loads on first use. If several are chosen quickly, only the last opens. A section that fails is cleaned up and explained; the rest of the site keeps working.

**Lifecycle.** A section is `{ id, nav, mount(scope), leave?() }`. Anything that outlives a click goes through the scope: `scope.listen()`, `scope.timeout()`, `scope.observe()`, `scope.onLeave()`. Leaving undoes all of it. A 3D view is `{ scene, camera, update(dt, t), enter?, leave?, resize? }`, shown with `S.show(view, element)`.

**Frames.** `core/loop.js` runs only while a view is shown, its box is in the window and the tab is visible. Otherwise nothing is queued.

**Assets.** `core/assets.js` owns built bikes and the studio light: one build per key, shared requests, retry after failure, and freeing. Each view says which bike it shows; others beyond four are freed when you change section.

**Storage.** One record, `localStorage.thumper = { v: 2, data }`. Old keys are copied in once and left in place, so an older build still finds them. To change the format, raise `VERSION` and add a step to `MIGRATIONS`.

## Decisions

- **Source and build both live in `/thumper`.** GitHub Pages serves this branch directly, so the built `index.html` has to be there. The source page is one level down, in `src/`. Switching Pages to a GitHub Actions deployment would remove the build from git, but it changes how the whole site is published.
- **Relative paths, not a fixed base.** The blueprint suggests `/Tanmayd02.github.io/thumper/`. This repository is a user site, which is served from the domain root, so the address is `/thumper/` and that base would have broken every link. Relative paths work in both places.
- **No TypeScript, state library or GSAP yet.** Nothing in this milestone needed them.
- **`#hash` routes stay**, so old links work and Pages needs no redirect rules.
- **The code inside each section is unchanged**, apart from imports, listener handling and formatting. Rewriting it belongs to the milestones that redesign each section.
