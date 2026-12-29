# Detailed models

How the eight bikes are made, how close they are, and how to make another. First written for the CB350RS in Milestone 3.

## The idea

A detailed bike is the drawn bike with its **visible parts replaced** by modelled ones. The piston, crank, gears, valves, chain and live dial still come from `src/models/procedural`, because they move and are built from real bore, stroke and tooth counts. Both kinds have the same parts, paint areas and methods, so no page needs to know which one it has. If a file is missing or broken, the drawn bike is used and the visitor is told.

```text
tools/models/kit.py                 shapes: tubes, lathes, lofts, plates, bolts
tools/models/common.py              wheels, brakes, forks, bars, lamps, guards, shocks, silencers, told their sizes
tools/models/enfield.py             the J engine: Meteor, Classic, Bullet, Hunter
tools/models/retro.py               what the Classic and Bullet share: frame, wire wheels, forks, exhaust
tools/models/triumph.py             the TR engine, frame and side panels: Speed 400 and Scrambler 400 X
tools/models/export.py              materials, textures, baked shadow, .glb
tools/models/<bike>/build.py        the bike itself, in millimetres
                    manifest.json   what is in the file and how the site should treat it
                    measurements.json   every size, with where it came from and how sure it is
                    sources.json    who made what, and what may be passed on
                    references/README.md    what was looked at. Never the pictures themselves
scripts/models.js                   slims and compresses into src/assets/models/<bike>
src/models/manifest.js              checks a manifest, and a file against it
src/models/detail.js                turns a file into a bike
src/models/bikes.js                 bike(id), ready(id), improve(id), onChange()
```

## Making or changing one

Needs Python with `bpy` (Blender as a module, 5.x), `numpy` and `pillow`. A normal Blender install is not needed.

    cd tools/models
    python export.py cb350rs --lod 2 --no-bake       # quick look, seconds
    python export.py cb350rs                         # all three levels with baked shadow, about 6 minutes
    cd ../..
    npm run models cb350rs                           # compress into src/assets/models
    npm test                                         # checks parts, paint, budgets and sources
    npm run thumbs && npm run build && npm run measure

## Rules the tests enforce

- **Axes:** glTF's own. Y up, +Z forward, metres. The rider's right is therefore **-X**. The milestone document asked for +X right with +Z forward and +Y up, but those three together are left-handed, which glTF is not, and would have mirrored the bike: chain on the right, exhaust on the left.
- **Names:** `part.<id>` inside `assembly.<id>`, ids from `src/data/assemblies.js`. Every part in the file is in the manifest and the other way round. No duplicates.
- **Paint:** each paint area lists its own materials. No material serves two areas.
- **Budgets:** under 200,000, 90,000 and 35,000 triangles for the three levels.
- **Sources:** every source and asset names its licence.

## For the next bike

1. Copy `tools/models/cb350rs` and keep `manifest.json`, `sources.json` and the reference README as templates.
2. Collect published figures first, then views from every side. Write each size in `measurements.json` as verified, derived, estimated or unknown.
3. Set the scale from the wheelbase and check it with the tyre sizes. If they disagree, the perspective has not been removed.
4. Model big shapes first: wheels, tank, seat, frame, engine outline. Compare every 15 degrees before adding any detail.
5. In the manifest, move the schematic engine to fit with `geometry` (crank, clutch, sprocket, barrel, head, `chain` 1 for the right side, `at` for battery, electronics, air filter and pump). List `shift-drum` and `cush-drive` under `schematic`.
6. Say in the manifest where the names go (`names`), which areas have a factory colour (`factory`) and finish (`finish` for the tank, `how` for the rest), and which drawn parts this bike does not have (`without`).
7. Run the steps above. Nothing in the site's code has to change: a folder in `src/assets/models` is enough.

A `build.py` may set `SURF` (materials in another colour or finish), `DETAIL` (curve quality for each level, to stay inside the budget) and `TREAD = 'block'`. The tank, seat, panels and mudguards have to be made again for each bike.

## How close the eight are

Overall sizes in millimetres, model first, published figure in brackets. The site always shows the published ones.

| | Length | Width | Height without mirrors | Seat | Shape from |
|---|---|---|---|---|---|
| CB350RS | 2,159 (2,171) | 804 (782) | 1,124 (1,097) | 825 (800) | 24-frame turntable |
| Meteor 350 | 2,121 (2,140) | 865 (845) | 1,163 (1,140) | 766 (765) | right side view |
| Scrambler 400 X | 2,118 (2,117) | 914 (901) | 1,183 (1,169) | 848 (835) | right side view, small |
| Speed 400 | 2,086 (2,091) | 825 (829) | 1,090 (1,096) | 823 (803) | 36-frame turntable |
| Classic 350 | 2,150 (2,145) | 814 (785) | 1,152 (1,090) | 826 (805) | 36-frame turntable |
| Bullet 350 | 2,156 (2,110) | 814 (785) | 1,152 (1,125) | 783 (805) | right side view |
| Hunter 350 | 2,049 (2,055) | 831 (800) | 1,066 (1,055) | 782 (790) | 36-frame turntable |
| H'ness CB350 | 2,159 (2,163) | 810 (800) | 1,144 (1,107) | 822 (800) | no picture: CB350RS plus published differences |

- Width is measured over grips and levers. Heights are for a standing bike with nobody on it.
- **Least certain:** the H'ness. Its mudguards, seat, exhaust, tail lamp, bar and pegs follow written descriptions, not pictures.
- **Estimated elsewhere:** left sides, fronts and rears of the Meteor, Bullet and Scrambler (from the bike that shares their frame or engine), the colour layout of the yellow Speed 400, the gold lines and pillion seat of the green Classic, everything under a tank or seat.
- **Left out on purpose:** the makers' badges and logos. Names are set in this site's own font.
- **Schematic on all:** the inside of the engine, apart from bore, stroke and tooth counts.

## Letters, vehicles and streets

Three more scripts use the same Blender module, and their results are committed.

    python tools/models/names.py src/assets/font/archivo.woff2 letters.glb
    node scripts/pack.js letters.glb models/names.glb   # -> src/assets/models/names.glb
    python tools/ride/cars.py raw.glb                # vehicles, people, stall
    node scripts/pack.js raw.glb                     # -> src/assets/ride/cars.glb
    python tools/ride/sky.py src/assets/ride         # and ground.py, walls.py, leaves.py

- **Letters:** the words are cut from Archivo, this site's own font. `src/models/names.js` finds the surface under each word and bends the word to fit. `PLACE` says where it goes.
- **Vehicles:** none copies a real make. The names in `cars.glb` are checked by a unit test.

## CB350RS: what is and is not accurate

| | |
|---|---|
| Matches published figures | Wheelbase, tyres, discs, bore, stroke |
| Close | Length 2,159 mm (published 2,171), width 804 (782) |
| Higher than published | Seat 825 mm (800), lowest point 184 (168), height 1,124 (1,097). Honda's own pictures show the bike standing tall, probably with nobody on it, so this sits halfway |
| From the owner's own scan | The graphic on the tank: grey panel, thin dark line, two dark stripes, RS. White edge and name on the red side plate. Red thread in the seat. The letters are plain strokes drawn for this model |
| Matched by eye to the owner's daylight photo | Maroon, silver panel and grey stripes. The numbers in the files are darker than the paint, because the garage lamps are strong |
| Estimated | Wall thicknesses, frame tubes under the tank |
| Schematic | Everything inside the engine except bore and stroke |
| Left out on purpose | Honda's own lettering and wing. The raised name on the tank is set in this site's font by `src/models/names.js` |

The measurements shown on the site are always the published ones.
