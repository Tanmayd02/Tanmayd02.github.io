# Milestone 6: speed, phones and light

Measured on 29 December 2026 on the build of this milestone, against the version that was live the day before. Same scripts, same places on the road, same screen sizes.

## What was and was not measured

- **Measured here:** graphics memory, draw calls, triangles, download, script time per frame, loading time. The machine has no graphics card, so everything is drawn in software.
- **Not measured: frames a second.** That needs a real device. Open **Graphics**, start the speed test, and copy the report. The goals are 45 to 60 on an iPhone and 60 on a laptop.
- **Checked in Safari's engine** (WebKitGTK 2.52): every section, the ride, bloom, blur and wet roads. That is not the same as a real iPhone.

## Before and after

Classic 350, first person, noon, dry. Four places on the way from Sector 32 to Sector 31.

| Ride | Before | Now |
|---|---|---|
| Phone, graphics memory | 214 to 226 MB | 104 to 116 MB |
| Phone, draw calls | 340 to 491 | 140 to 206 |
| Phone, triangles | 494,000 to 636,000 | 452,000 to 475,000 |
| Computer, graphics memory | 399 to 411 MB | 215 to 230 MB |
| Computer, draw calls | 388 to 520 | 192 to 254 |
| Computer, triangles | 763,000 to 913,000 | 578,000 to 709,000 |

| Rest of the site | Before | Now |
|---|---|---|
| Phone, memory after opening everything | 321 MB | 57 MB |
| Computer, memory after opening everything | 560 MB | 149 MB |
| The same after 27 bike changes | no growth | no growth |
| Garage, draw calls, phone | 425 | 427 |
| Garage, draw calls, computer | 603 | 617, 10 of them bloom |
| Download, everything, computer | 6.8 MB | 6.8 MB |
| Download, everything, phone | 4.1 MB | 4.1 MB |

| Script per frame, at a quarter of this machine's speed | Before | Now |
|---|---|---|
| Garage, phone and computer | 7.8 and 20.7 ms | 7.4 and 18.7 ms |
| Ride, phone and computer | 16.2 and 19.2 ms | 12.7 and 13.1 ms |

**Loading.** Without the drawing itself, which says nothing here, the garage opens in the same time as before (3.5 s against 3.6 s on a simulated 20 Mbit line). The ride takes about 0.3 s longer, because each stretch of road now works out its lamp light and has more things in it.

**What the effects cost** (computer, Quality)

| | Draw calls | Memory |
|---|---|---|
| Bloom | 10 | one copy of the picture, 5 MB at 1400 × 860, about 20 MB on a sharp laptop screen |
| Road blur | 1, and the bike is drawn after the road instead of with it | shares that copy |
| Wet road, only in the rain | 120 to 220, the street once more | 3 to 12 MB, by screen size |

From behind the bike the count goes up to about 320 in a few places, a little over the 300 that was planned.

## Levels

| | Performance | Balanced | Quality |
|---|---|---|---|
| Dots per CSS pixel, at most | 1.25 | 1.75 | 2 |
| Ride shadow map, phone / computer | 1024 / 1536 | 1536 / 2048 | 2048 / 2560 |
| Model of the CB350RS | middle | middle on phones, finest on computers | finest |
| Garage floor mirrors the bike | no | computers | yes |
| Lamps | painted glow | painted glow, bloom on computers | painted glow, bloom on computers |
| Motion blur | wheels | wheels | wheels, and the road on computers |
| Wet road mirrors the street | no | no | computers |

Auto starts at Balanced on phones and Quality on computers. If frames stay slow it first softens the picture, then steps down one level, and tries again after a week. A phone can try bloom and road blur from the Graphics page. They are off until a real iPhone has shown it can take them.

## Problems found and fixed

| Problem | Where | Fix |
|---|---|---|
| A call or a screen turn left the throttle open | ride, phones | every control is let go when the page loses touch, focus or shape |
| Controls under the notch and the home bar | ride, phones | safe areas, checked with insets in both directions |
| Ride squeezed into a strip in landscape | ride, phones | it fills the screen, from 568 × 270 up |
| Dark or empty picture after the phone took the graphics card away | everywhere | light made on the card is made again |
| Bikes stayed on the graphics card after you left a section | everywhere | what is not on screen is taken off, also after making wallpapers |
| Walls flickered every 100 metres | ride | plots of two stretches overlapped; now a whole number fits |
| Black line round every leaf | ride, Safari and phones | leaf picture sent multiplied by its alpha |
| Moving cars had wheels that stood still | ride | they blur |

## Check on a real phone

- [ ] Graphics, speed test at all levels. Send the copied report.
- [ ] The same with "Try the computer effects" on.
- [ ] Ride for five minutes. Does it stay smooth when the phone gets warm?
- [ ] Ride in landscape, both ways round.
- [ ] Hold the throttle and let a call or a notification come in.
- [ ] Leave the ride open, use another app for ten minutes, come back.
- [ ] Night ride through the market: can you read the road?
- [ ] Rain at night on a laptop at Quality.

## Limits

- No frame rate from a real device yet.
- Bloom works on the finished picture. A lamp and a sheet of pure white look the same to it, so a few very bright walls glow a little too.
- Road blur does not know how far each dot is. It takes everything for road or houses, so a car right beside you blurs as if it stood still.
- The wet road is mirrored as if it were flat, and the mirror fades out from 45 to 110 metres.
- Lamp light in walls and trees is worked out once. It does not cast shadows.
- Seven of the eight bikes are still drawn by code, not modelled.
