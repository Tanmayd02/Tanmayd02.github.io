# Thumper

An interactive garage built around the Honda CB350RS (Rebel Red), Royal Enfield Meteor 350 (Stellar Matt Grey) and Triumph Scrambler 400 X (Matt Khaki Green). Also in 3D: H'ness CB350, Classic 350, Bullet 350, Hunter 350 and Speed 400.

- **Garage:** 3D bikes with 60 to 73 named parts each. All eight are detailed models made in Blender. Pull them apart in stages, show only the engine or brakes, turn covers to glass, pick a gear and follow the power from piston to tyre, measure them, paint seven areas in four finishes, or load your own `.glb`.
- **Blueprint:** the three engines drawn to one scale, long stroke next to short stroke. How the clutch, gears, chain and tyre connect, with real tooth counts, and what makes each of the eight bikes different.
- **Sit on it:** riding position worked out from your height.
- **Ride:** first-person simulator using each bike's torque, gearing, weight and suspension travel. You steer, change gear and stop yourself, and you can crash. An easy setting holds the lane for you. Gurgaon is the real one: 21,000 roads and 135,000 building outlines from open map data, at full size. Ride to Sector 31 market or Shri Ram Dhaba on Sohna Road, or roam free and pick any place on the map. Delhi has its main parts, from Paryavaran Complex and Saket to India Gate, Connaught Place and the Red Fort. Three more roads, four times of day, monsoon and traffic.
- **Sound:** engine notes synthesised from real firing orders, plus a guess-the-engine game.
- **Graphics:** three levels of quality and an automatic one, and a speed test for your own phone or laptop.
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
| `python3 tools/ride/town.py <city folder> src/assets/town` | Packs a map again. Needs numpy, Pillow and shapely. For Delhi run `delhi.py` first, see its first lines |
| `npm run measure` | Download size, triangles and graphics memory of the build |
| `npm run verify` | All of the above, plus the linter |

**To publish:** run `npm run build`, commit everything including `index.html` and `assets/`, and push to `main`. GitHub then runs the linter, unit tests, build and browser tests ([site.yml](../.github/workflows/site.yml)) and only puts the site live if all of them pass. This needs Settings > Pages > Source set to "GitHub Actions"; with "Deploy from a branch", GitHub publishes without waiting. Every other branch is tested too, but not published. **To undo a release:** `git revert` that commit and push.

Edit only `src/`. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/STATUS.md](docs/STATUS.md) and [docs/PERFORMANCE.md](docs/PERFORMANCE.md).

The free-form manual Q&A uses Claude when the site is opened as a Claude artifact. Anywhere else it answers from the stored manual data in `src/data`.

## Notes

Fan project, not connected to Honda, Royal Enfield or Triumph. The 3D models are made for this site from published dimensions and by looking at pictures. None is scanned or copied from another model, and makers' logos are left off: the metal names on the bikes are set in this site's own font. Tooth counts say whether they are published, worked out or only drawn. Check safety-critical figures against the printed manual.

**Map data:** © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [Overture Maps Foundation](https://docs.overturemaps.org/attribution/), through the city pack of [karanb192/gurgaon](https://github.com/karanb192/gurgaon) for Gurgaon, and through [Shivanshxsharma/vays-maps](https://github.com/Shivanshxsharma/vays-maps) and [vaibhavgupta5/CarWala-Delhi](https://github.com/vaibhavgupta5/CarWala-Delhi) for Delhi. The packed files in `src/assets/town` and `src/assets/delhi` are under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/); see the notes there. Roads, flyovers, outlines and land use come from the map. Most building heights are estimates. What a house looks like, shop signs, trees, lamps, parked cars and traffic are made up, and so are most houses in the south of Delhi. Every picture and vehicle in the ride is made by the scripts in `tools/ride`. No Google Maps or Google Earth material is used.

Studio lighting: `studio` HDRI from [pmndrs/assets](https://github.com/pmndrs/assets) (CC0). Sketchfab models and YouTube clips are shown in their own players and are not copied here.

3D by [three.js](https://threejs.org) (MIT, licence in `src/assets`). Models are packed and unpacked with [meshoptimizer](https://github.com/zeux/meshoptimizer) (MIT, licence in `src/assets`).

Font: [Archivo](https://github.com/Omnibus-Type/Archivo) (OFL, licence in `src/assets/font`).
