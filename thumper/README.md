# Thumper

An interactive garage built around the Honda CB350RS (Rebel Red), Royal Enfield Meteor 350 (Fireball Grey) and Triumph Scrambler 400 X (Matt Khaki Green). Also in 3D: H'ness CB350, Classic 350, Bullet 350, Hunter 350 and Speed 400.

- **Garage:** 3D bikes with 60 to 70 named parts each. The CB350RS is a detailed model made in Blender. Pull them apart in stages, show only the engine or brakes, turn covers to glass and watch the four strokes, measure them, paint seven areas in four finishes, or load your own `.glb`.
- **Sit on it:** riding position worked out from your height.
- **Ride:** first-person simulator using each bike's torque, gearing, weight and suspension travel. Three roads, four times of day, monsoon, traffic, and a scored 3 km run to a chai stall.
- **Sound:** engine notes synthesised from real firing orders, plus a guess-the-engine game.
- **Which bike are you?**, 24 more bikes, sales figures, manual lookup, service planner, history and wallpapers.

## Work on it

Needs Node 22.12 or newer.

    cd thumper
    npm install
    npm run dev        # http://localhost:5173, reloads as you edit src/

| Command | What it does |
|---|---|
| `npm test` | Unit tests |
| `npm run build` | Builds `index.html` and `assets/` |
| `npm run preview` | Serves the build at http://localhost:4173/thumper/, like GitHub Pages |
| `npm run test:e2e` | Browser tests on the build. Run `npx playwright install chromium` once first |
| `npm run thumbs` | Redraws the small bike pictures from the models |
| `npm run models` | Compresses the Blender models into the site. See [docs/MODELS.md](docs/MODELS.md) |
| `npm run measure` | Download size, triangles and graphics memory of the build |
| `npm run verify` | All of the above, plus the linter |

**To publish:** run `npm run verify`, commit everything including `index.html` and `assets/`, and push to `main`. **To undo a release:** `git revert` that commit and push.

Edit only `src/`. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/STATUS.md](docs/STATUS.md).

The free-form manual Q&A uses Claude when the site is opened as a Claude artifact. Anywhere else it answers from the stored manual data in `src/data`.

## Notes

Fan project, not connected to Honda, Royal Enfield or Triumph. The 3D models are made for this site from published dimensions and by looking at pictures. None is scanned or copied from another model, and makers' logos are left off. Triumph's internal gear ratios and the five extra bikes' gear ratios are estimated. Check safety-critical figures against the printed manual.

Studio lighting: `studio` HDRI from [pmndrs/assets](https://github.com/pmndrs/assets) (CC0). Sketchfab models and YouTube clips are shown in their own players and are not copied here.

3D by [three.js](https://threejs.org) (MIT, licence in `src/assets`). Models are packed and unpacked with [meshoptimizer](https://github.com/zeux/meshoptimizer) (MIT, licence in `src/assets`).

Font: [Archivo](https://github.com/Omnibus-Type/Archivo) (OFL, licence in `src/assets/font`).
