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

## Milestone 2: the garage

```text
features/garage/
  index.js      the page: controls, side panel, what each button does
  scene.js      the bike in 3D. Knows nothing about buttons; index.js drives it through the object it returns
  studio.js     lights, floor, mirror and backdrop
  looks.js      picked, dimmed, glass and outline versions of any material
  explode.js    where each part goes when the bike comes apart (plain maths)
  panels.js     parts tree, part card, paint, figures, see inside
  swatches.js   colours, finishes and paint areas
  overlay.js    numbers, names and measurements drawn over the bike
  starter.js    engine sound and slowed-down movement
  below.js      the reading below the studio, and .glb save and load
core/flight.js              a camera move that goes round its subject, not through it
data/assemblies.js          assembly -> group -> parts, the show-only sets and the glass layers
data/facts.js               one figure for a part, and the figures sheet, both from the bike's own data
models/procedural/paint.js  finishes, paint areas and the metallic flake
```

- **Three stops on one slider.** 0 is whole, 0.5 is assemblies, 1 is every part. Positions are worked out from the slider each time, never added up, so a bike always goes back together exactly.
- **Bike changes happen in the dark.** The old bike rolls out as the lights drop, the new one is built and swapped in, and it rolls in as they rise. Choosing again on the way only changes which bike arrives. With reduced motion the change is instant.
- **Highlighting is done in the last step of each material's shader**, because chrome and black rubber hardly react to colour or light changes.
- **Paint format.** `paint[bike]` gained `panel`, `guard`, `rim` and `caliper`, all optional. Panels and mudguards follow the tank until they are given their own colour, so paint saved by older versions looks the same. No migration was needed.
- **The mouse wheel scrolls the page** until the bike is clicked, then it zooms. Otherwise nobody could scroll past the studio.
- **The floor mirror is only drawn on devices with a mouse, and only while they keep up.**
- **The font is served from this site** (Archivo, OFL, licence beside it). It needs its width axis for the condensed bike names.
- **Strip pictures are drawn from the models** by `npm run thumbs`. Run it after changing a bike's shape.

## Milestone 3: detailed models

How to make one is in [MODELS.md](MODELS.md). This is how the site uses them.

- **The object handed out for a bike never changes, only what is inside it.** `bike(id)` answers at once with whatever is there. `ready(id)` waits for the middle level. `improve(id)` fetches the finest in the background, on computers only. When a better one arrives it is moved into the same object and `onChange` tells the view on screen, which keeps the paint, hidden parts and slider where they were.
- **It never fails, it falls back.** A file that will not load, or does not match its manifest, leaves the drawn bike and a short message. After eight seconds the garage stops waiting and shows the drawn bike too.
- **Models travel as script files, one per level, loaded on first use.** Claude's viewer lets a page fetch nothing, and a script is the one thing that works both there and on GitHub Pages. Servers compress scripts on the way, so it is no larger to download than the bare file.
- **Unpacked in plain JavaScript,** because some pages forbid WebAssembly. It took about 0.1 seconds per model on the test machine.
- **Baked shadow fades as the parts move apart.** It is right for the whole bike and wrong for a part in mid-air.
- **Mudguards and stripes can have a factory colour of their own** (`factory` in the manifest). Without one they follow the tank as before.
- **Budgets.** `npm run measure`, 28 December 2026:

| | Download | Triangles | Meshes | Geometry | Textures |
|---|---|---|---|---|---|
| CB350RS, phone | 2.1 MB | 155,000 | 227 | 8 MB | 40 MB |
| CB350RS, computer, finest | 4.7 MB | 275,000 | 228 | 12 MB | 152 MB |
| Meteor 350, drawn, computer | 0.7 MB | 417,000 | 191 | 28 MB | 3 MB |

Download is everything the garage needs, compressed. Triangles include the schematic engine and chain. Texture memory is worked out from picture sizes. Frame rate is not here because these machines have no graphics card.

These are the figures from Milestone 3. The current ones are below.

## Milestone 4: blueprint, drivetrain and Gurgaon

```text
data/drivetrain.js              teeth of every gear, where each count comes from, and chainOf(): speed and pull at each step
models/procedural/drivetrain.js crank to output shaft as one connected, moving thing. Also the cushion blocks in the wheel
models/names.js                 maker and model names, laid onto the tank and side panels
models/seal.js                  stops drawing the inside of an engine that is shut
features/blueprint/
  index.js    the page and its controls
  facts.js    the three engine families and what follows from their figures by arithmetic
  engine.js   one engine cut open     power.js   crank to tyre from above     sheets.js   clutch, wheel, gearing chart
  draw.js     small helpers for lines, sizes and hatching
data/gurgaon.js                 starts, finishes, credit
```

The roads, houses and map of that milestone were replaced in 2.1.0, see the end of this page.

- **One set of numbers drives everything.** The 3D gears, the flat drawings, the ride and the tests all read `data/bikes.js` and `data/drivetrain.js`.
- **Shafts are turned by ratio, not by animation.** `drive.turn(crank angle, time, ratios)` returns how far the wheel turns. A browser test turns the crank and measures the wheel in first and fifth.
- **Every tooth count says how it is known:** `published`, `derived` or `drawn`. The page prints that next to it.
- **The Blueprint page is SVG, not 3D.** It stays sharp at any size, works without a graphics card, and only moves while it is on screen.
- **A shut engine is not drawn inside.** Its parts sit on a layer no camera sees until the engine opens, turns to glass, or one is picked. That more than pays for the new gears.
- **Starts are sectors, not addresses.** The site is public.

| `npm run measure`, 28 December 2026 | Download | Triangles drawn | Meshes drawn | Geometry | Textures |
|---|---|---|---|---|---|
| CB350RS, phone | 2.2 MB | 124,000 | 209 | 14 MB | 41 MB |
| CB350RS, computer, finest | 4.8 MB | 228,000 | 210 | 21 MB | 153 MB |
| Meteor 350, drawn, computer | 0.7 MB | 370,000 | 172 | 35 MB | 4 MB |

The Gurgaon ride drew 90,000 to 190,000 triangles then. Milestone 5 has the figures of today.

## Milestone 5: a real ride

```text
features/ride/
  handling.js   the bike on two wheels: lean, steering, grip, sliding, falling. No drawing, so tests run it alone
  solids.js     circles and boxes you can hit, seen from above, and how fast you closed on them
  tumble.js     the bike as one stiff body, the rider as a limp one
  fall.js       a crash from first touch to standing up: sparks, marks, broken parts, sound
  looks.js      shared textures and materials, one big batch per stretch of road, trees, sky
  ribbon.js     anything long and flat that follows the road: surface, kerb, footpath, paint
  traffic.js    cars, autos, buses and people, near and far versions
  scene.js      puts it together: physics, camera, traffic, stops
tools/ride/     the Blender and Python scripts that make every picture and vehicle in assets/ride
scripts/pack.js compresses a raw .glb into the site
```

- **The bike has a place, not a distance.** Until now it slid along the road's middle line and could not leave it. Now `handling.js` holds x, z and heading, and `locate()` works out how far along the road that is. Map, score, turns and chai still read the distance.
- **Steering is asking for lean.** More speed needs more lean for the same corner. Lean stops at what the grip gives. Past that the tyre slides, and a slide that is not caught ends on the ground.
- **Easy is the same bike with a hand on the bars.** `follow()` adds steering toward the lane, `clearLine()` moves the lane round what stands in it, and `pace()` limits the speed so that the next bend and whoever is ahead can be managed. Physics does not change.
- **Hitting something is judged by closing speed.** Under 1.2 m/s you lean on it. Above 3.4 m/s you go down. In between you are knocked aside.
- **A fall never leaves anything behind.** `clear()` puts every broken part back, and a test leaves the page in the middle of one.
- **Everything beside the road is drawn in a few batches.** Walls, shops and signs share one picture, so a street costs about 300 draw calls. Cars further than one stretch away use a light version.
- **No map or photo is copied.** Road shapes are OpenStreetMap's. Google's terms do not allow copying or tracing its pictures, so they were not used. All surfaces are made by `tools/ride`.
- **A robot rides the whole way in a test.** It steers, brakes and changes gear with the same three inputs a person has, from Sector 39 to the market, without falling.

| Gurgaon ride, 28 December 2026 | Triangles drawn | Draw calls | Textures |
|---|---|---|---|
| Computer | 143,000 to 351,000 | 281 to 323 in the sectors | 127 MB |
| Phone | 154,000 to 311,000 | | 70 MB |

Opening the ride first downloads 3.8 MB. The CB350RS is 1.5 MB of that, the city 1.6 MB.

## Milestone 6: speed, phones and light

```text
core/quality.js     what each level asks for; Auto, the choice, and what Auto learned. No page in it, so tests run it alone
core/shade.js       how every pixel is finished: the ACES curve, a colour grade per look, haze that takes the sun's colour
core/effects.js     bloom and road blur, laid over the finished picture
core/rest.js        takes a view off the graphics card while another one is on screen
core/meter.js       counts draw calls and graphics memory, for the speed test and the tests
features/graphics/  the page, the speed test and its report
models/join.js      a bike of 300 pieces as about 20, for the road
models/spin.js      a wheel that turns fast, as the soft disc an eye would see
models/procedural/grain.js  cast metal, leather, rubber: texture worked out in the shader
features/ride/glow.js    the glow of every lamp, one draw call
features/ride/ground.js  lamp pools and contact shade, one mesh per stretch of road
features/ride/pond.js    what a wet road mirrors
features/ride/air.js     time, night, rain: values all materials of the road share
```

- **The renderer stays, and so does its direct path to the canvas.** Effects copy the finished picture and add to it. An own HDR buffer would have cost four to ten times the memory, and every material that skips the colour curve would have needed a second version. The price: bloom has to guess how bright a white dot was, by following the curve backwards.
- **When an effect fails, the picture is already there.** The first use of each effect asks WebGL for errors. One error and effects stay off for the visit.
- **Bloom does not decide what a day looks like.** With effects off, garage and noon look the same but for a few glints.
- **The grade travels in the exposure.** three.js gives its colour curve one number. It carries exposure + 16 × look, so every material follows, also ones made later.
- **The bike has a layer of its own** (`near()`), so that it can be drawn after the road has been blurred. The ground has one too, because a road cannot mirror itself. Shadows and reflections ignore the first.
- **Road blur works out distance instead of storing it.** What you see is the road below or the houses beside you. That needs no second drawing of the scene.
- **Lamp light is baked per corner when a stretch is built.** One real light follows you to the nearest lamp for the shine on paint and tarmac. A light per lamp would cost every pixel of every surface.
- **Joined for the road, in pieces for the garage.** `join()` puts pieces together that move together and look alike, and `undo()` gives them back. The garage still takes a bike apart.
- **All bike materials share one shader.** Grain is a set of numbers, and zero for glass. Two versions would have doubled the wait for the first bike.
- **Shaders are prepared together** before the first frame of a view, not one after the other. Since 2.0.1 `prepare()` does it.
- **Plots fit the stretch.** Each 100 metres holds a whole number of plots. They used to run over the end, and two walls in one place flicker.

## 2.0.1: the page comes first

- **Show, then work.** `painted()` in the renderer resolves once the page has had a chance to show what it already has. The router waits for it after a tap, and the loop waits for it after a tab switch.
- **A view is drawn only when it is ready.** `prepare()` lays out shapes bit by bit, asks for all shaders in slices of about 9 ms, sends pictures to the card one at a time and waits until the card says the shaders are done. Until then the loop's `ready` gate is closed and the host has the class `making`. A view can bring its own `lay()` for the slow part.
- **A picture that exists is not drawn again.** `side()` returns the stored thumbnail unless you painted the bike or need it larger.
- **Fingers on a bike belong to the bike.** `.stage` allows scrolling but no zoom. Everywhere else the page can still be zoomed, because people need that to read.

## 2.1.0: the real Gurgaon

Until 2.0.1 the ride followed one line of simplified road, and everything beside it was invented. Sector 31 market was a row of made-up shops at the end of that line. Now the town is the real one, twelve kilometres square, and you can go anywhere in it.

```text
src/assets/town/     the map, packed: net.bin (roads), b00 to b55 (buildings and land use). Under the ODbL
tools/ride/town.py   makes those files
features/ride/town/
  data.js     reads the packed files
  net.js      the road network: which road is here, how far its edge is, the quickest way, the way on without a goal
  way.js      a list of roads -> one smooth line with distance, bends, heights and turns to announce
  build.js    one square of town, 150 metres wide: road, kerbs, paint, houses, shops, towers, flyovers, trees, parked cars
  pile.js     the lists of numbers that build.js fills
  names.js    signs and what is written on them
  places.js   where you can stop for chai, and where there is room for the stall
  worker.js   runs build.js beside the page
  index.js    asks for squares round you, puts one a frame into the scene, answers what is where
  cars.js     traffic that drives from junction to junction
  chart.js    the maps: in the set-up, during the ride, and the small one
features/ride/matte.js   the material of walls, ground, leaves and dry road
```

- **The ride still counts in metres along a line.** `way.js` turns the roads of a plan into the same kind of line the other routes have, so physics, score, turns and Easy did not have to change. Leave that line and `look()` lays a new one from the road you are on. Without a goal the line simply goes on, and Easy takes the next turning on the side you push to.
- **The town is built away from the page.** A worker builds squares; the page only copies the result, one square a frame. Building on the page is what used to stop the picture every 100 metres. If a page may not start a worker, the same code runs on the page in small bites, and a test covers that.
- **Two versions of every square.** Within about 150 metres everything is there. Beyond, houses are plain boxes with a picture of windows, and nothing small is drawn.
- **Hard things have a top and a bottom,** so you can ride over a street and under a flyover.
- **Houses that stand on the tarmac are trimmed, not kept.** Road widths in the data are estimates. 37,788 of 134,861 outlines lost a strip; 175 that stood wholly on a road were left out.
- **Matte things do not look up a picture of the sky.** Walls, ground, leaves and dry road get one soft light from above and one from below, worked out from the colours of the sky. The wet road keeps the mirror.
- **Traffic gives way.** Whoever comes from the side, or turns across you, waits until you are through. In real Gurgaon they would not.
- **A unit test looks at every way** and fails if anything solid stands in your lane, if a bend is tighter than a bike can turn, or if a plan goes the wrong way down a one-way road.

## 2.3.0: Delhi

The town code no longer knows which city it builds. A city is three things: a folder of packed files, a list of starts and goals in `src/data/cities.js`, and a list of what stands there in `places.js`.

```text
src/assets/delhi/        the map, packed the same way, nine by nine blocks. Its README says what is real
tools/ride/delhi.py      open data -> the city pack that town.py reads
src/data/cities.js       both cities: starts, goals, first choice, where the choice is kept, what the page says is real
features/ride/town/
  places.js     SPOTS: chai, monuments, name boards, metro entrances and zones of each city; layOut() puts them on the roads
  monuments.js  India Gate, Qutub Minar and the others, from blocks, arches, domes and turned shapes
```

- **One city at a time.** Choosing the other one ends the worker and frees the memory. A browser test goes there and back twice and compares.
- **Monuments belong to the squares they stand in.** They are built by the same worker, near and far, and need no download. All of them together are 16 KB of source.
- **The view stays open.** A monument can keep trees out of a circle round it and out of a strip in front of it.
- **Pictures are counted from one place for a whole square.** They used to wrap corner by corner at every kilometre, which pressed 200 pictures of ground into one strip. A unit test measures it now.
- **Traffic may not turn off across you while you pass it,** and vehicles that meet squeeze past each other after three seconds. In Easy you creep round something that is waiting for you after four.
- **What it costs:** at Quality the seven starts draw 517,000 to 812,000 triangles in 222 to 313 calls. Gurgaon's draw 477,000 to 867,000 in 267 to 294.

