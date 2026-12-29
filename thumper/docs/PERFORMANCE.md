# Speed

## 2.1.0: computers

Reported on 29 December 2026: on a computer the ride stops now and then, and the whole site lags. Measured the same day, 2.0.1 against 2.1.0, on a machine without a graphics card. So this shows where time goes. **It is not a frame rate, and no real laptop has been measured yet.**

| Cause | Fix |
|---|---|
| Every 100 metres the page built the next stretch of road and the picture stood still meanwhile | a worker builds the town beside the page; one finished square a frame is put into the scene |
| Auto threw away every frame slower than 120 ms as a hiccup, so on the slowest machines it never did anything | they count, and it reacts within about half a second |
| Every computer started at Quality | Auto starts by the graphics card: laptops with built-in graphics at Balanced |
| Large and sharp screens were painted dot for dot | a limit on dots for each level |
| Shaders were prepared in the middle of a ride | all of them before the first frame |
| Walls, ground, leaves and dry road looked up a picture of the sky for every dot | one soft light instead |

| Ride, script only, 25 seconds of it | 2.0.1 | 2.1.0 |
|---|---|---|
| Longest frame, this machine | 92 ms | 14 ms |
| Longest frame, at a quarter of its speed | 267 ms | 58 ms |
| Frames over 100 ms, at a quarter of its speed | 8 | 0 |
| Middle frame, at a quarter of its speed | 22 ms | 17 ms |

| Drawn in software, window of 1536 × 730 | 2.0.1 | 2.1.0 |
|---|---|---|
| Garage, one picture | 1,042 ms | 592 ms |
| Ride at Quality, four places | 949 to 1,212 ms | 823 to 1,065 ms |
| Ride at Balanced, four places | 870 to 1,190 ms | 630 to 787 ms |

Part of that gain is fewer dots: this machine is so slow that 2.1.0 paints about half as many of them, which 2.0.1 did not do. **Dot for dot the new town costs about the same as the old street:** some less on a main road, up to a quarter more in the market, which now has hundreds of parked cars. The garage is about a third lighter dot for dot.

Opening the ride takes 2.2 to 2.7 seconds instead of 1.4 to 2.1, because the map has to be read. The choices are on screen sooner than before, after 43 ms instead of 100. Memory does not grow: 33 to 40 squares are kept, also after 12.8 km.

| Easy, throttle held open | 2.1.0 |
|---|---|
| All seven ways to the chai, 0.9 to 12.8 km | no fall, all arrive |
| Free roam, four starts, a push on the bars every eight seconds, 27 minutes together | one fall |

## Milestone 6: speed, phones and light

Measured on 29 December 2026 on the build of this milestone, against the version that was live the day before. Same scripts, same places on the road, same screen sizes.

### On a real iPhone

Read from a screen recording made in Chrome on an iPhone, 60 pictures a second, by counting how many of them were new. The version was 2.0.0, at Quality.

| | Frames a second |
|---|---|
| Ride, three stretches | 43, 52 and 55, longest gap 50 ms |
| Crash | 58 |
| Garage, bike turning | 49 |
| Garage, while a new bike comes in | about 30 |

So the ride is inside the goal of 45 to 60 most of the time and just under it in one stretch. A recording costs a little speed itself.

The recording also showed faults that no test had caught. All are fixed in 2.0.1, each with a test:

| Seen | Cause | Fix |
|---|---|---|
| Tapping Ride froze the page for about 5.5 s | the road was built and all shaders were prepared before the page changed | the page changes first; shapes, shaders and pictures are then prepared in small pieces |
| Two fingers or two quick taps zoomed the whole page, and it stayed that way | nothing told Safari that the bike takes those touches | `touch-action` on every 3D view. Text can still be zoomed |
| Black page for about 2.5 s after coming back to the tab | the first 3D frame came before the page itself | the page is shown first, then the loop starts |
| Easy hit a tree at 80 km/h in the first bend | it steered, but the speed was yours | it slows for bends and for whoever is ahead |
| Name and figures over the bike, buttons and menu cut off | the layout had been checked without the browser's own bars | checked at 393 × 688 |
| Empty boxes on All bikes | each picture was drawn in 3D while you scrolled | stored pictures |

| Opening Ride, drawing itself left out | 2.0.0 | 2.0.1 |
|---|---|---|
| Menu closes, Chrome | 456 ms | 10 ms |
| Choices on screen, Chrome | 456 ms | 48 ms |
| Longest freeze, Safari's engine | 715 ms | 303 ms |

These are from a computer, so the real gain on the iPhone is **not known yet**.

| Easy, throttle held open, 5 routes with 4 ways of steering | 2.0.0 | 2.0.1 |
|---|---|---|
| Rides without a fall, bars left alone | 0 of 5 | 5 of 5 |
| Rides without a fall, all | 0 of 20 | 15 of 20 |

The falls that are left happen when the bars are pushed hard one way or shoved about.

### What was and was not measured

- **Measured here:** graphics memory, draw calls, triangles, download, script time per frame, loading time. The machine has no graphics card, so everything is drawn in software.
- **Not measured here: frames a second.** That needs a real device. Open **Graphics**, start the speed test, and copy the report. The goals are 45 to 60 on an iPhone and 60 on a laptop.
- **Checked in Safari's engine** (WebKitGTK 2.52): every section, the ride, bloom, blur and wet roads. That is not the same as a real iPhone.

### Before and after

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

### Levels

| | Performance | Balanced | Quality |
|---|---|---|---|
| Dots per CSS pixel at most, phone / computer | 1.25 / 1 | 1.75 / 1.5 | 2 |
| Dots in the picture at most, in millions, phone / computer | 0.9 / 1.1 | 1.5 / 1.9 | 2.2 / 3.4 |
| Ride shadow map, phone / computer | 1024 | 1536 | 2048 |
| Model of the CB350RS | middle | middle on phones, finest on computers | finest |
| Garage floor mirrors the bike | no | computers | yes |
| Lamps | painted glow | painted glow | painted glow, bloom on computers |
| Motion blur | wheels | wheels | wheels, and the road on computers |
| Wet road mirrors the street | no | no | computers |

Auto starts at Balanced on phones. On computers it goes by the graphics card: Quality with a separate one or an Apple M chip, Balanced with built-in graphics, Performance without one. If frames stay slow it first softens the picture, then steps down one level, and tries again after a week. A phone can try bloom and road blur from the Graphics page. They are off until a real iPhone has shown it can take them.

### Problems found and fixed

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

### Check on a real phone

- [ ] Graphics, speed test at all levels. Send the copied report.
- [ ] The same with "Try the computer effects" on.
- [ ] Ride for five minutes. Does it stay smooth when the phone gets warm?
- [ ] Ride in landscape, both ways round.
- [ ] Hold the throttle and let a call or a notification come in.
- [ ] Leave the ride open, use another app for ten minutes, come back.
- [ ] Night ride through the market: can you read the road?
- [ ] Rain at night on a laptop at Quality.

### Limits

- Frame rate from one iPhone only, read from a recording. None from a laptop.
- Bloom works on the finished picture. A lamp and a sheet of pure white look the same to it, so a few very bright walls glow a little too.
- Road blur does not know how far each dot is. It takes everything for road or houses, so a car right beside you blurs as if it stood still.
- The wet road is mirrored as if it were flat, and the mirror fades out from 45 to 110 metres.
- Lamp light in walls and trees is worked out once. It does not cast shadows.
- The figures above were taken when seven of the eight bikes were still drawn by code. Sizes of the modelled ones are below.

## 2.2.0: eight modelled bikes

Measured on 30 December 2026. File sizes are after compression, as a visitor downloads them.

| | Finest (computers) | Middle (phones) | Far away |
|---|---|---|---|
| Download for one bike | 2.2 to 2.7 MB | 1.2 to 1.5 MB | 0.5 to 0.7 MB |
| Triangles for one bike | 157,000 to 181,000 | 73,000 to 84,000 | 23,000 to 29,000 |

- Only the bike on show is downloaded. A test checks this.
- After showing all eight one by one and going back to the first, the graphics card holds the same 220 shapes and 12 pictures as at the start (Safari's engine on Linux). No leak.
- A detailed bike costs more to draw than the plain one it replaces. How that feels on a real laptop or phone has not been measured, so nothing is claimed here.

## 2.2.1: the first full speed test from an iPhone

Sent by the owner on 30 December 2026, on 2.2.0. iPhone, iOS 27, Chrome, 393 × 852 at 3x. Frames a second on average, slowest moments in brackets.

| | Garage, turning | Garage, taking apart | Ride, sector | Ride, market at night | Graphics memory |
|---|---|---|---|---|---|
| Performance | 55 (20) | 60 (49) | 60 (53) | 60 (50) | 113 MB |
| Balanced | 60 (49) | 60 (48) | 60 (50) | 60 (52) | 141 MB |
| Quality | 60 (54) | 60 (49) | 60 (49) | 60 (49) | 221 MB |

- **The phone holds 60 at every level, with the modelled bikes.** The one stumble was in the first seconds after the page had opened. What caused it is not known.
- **The verdict was wrong.** The test said Performance, because it stopped at the first level with a stumble, and it set Auto to that. It now takes the heaviest level that ran well, waits until a fresh page runs evenly before it counts, and scores old results again, so Auto puts itself right.
- **5.9 seconds to the first bike, from the cache, is slow and not explained yet.** On the test machine the same steps take 1.0 second with the drawing switched off, so the time is probably spent on the graphics side. The report now lists each step. The 5.9 was taken when the bike had stopped rolling; the new figure is the first picture of it.
- The model is now fetched at the same time as the light instead of after it. On a line of 12 Mbit/s the first picture comes after 4.2 seconds instead of 4.5 (middle of five, twice). From the cache there is no difference.

### The same iPhone on 2.2.1, with the computer effects on at Quality

Sent 50 minutes later. Same phone and browser.

| | Garage, turning | Garage, taking apart | Ride, sector | Ride, market at night | Graphics memory |
|---|---|---|---|---|---|
| Performance | 60 (59) | 60 (48) | 60 (50) | 60 (52) | 114 MB |
| Balanced | 60 (52) | 60 (51) | 60 (50) | 60 (49) | 140 MB |
| Quality, without the effects (first test) | 60 (54) | 60 (49) | 60 (49) | 60 (49) | 221 MB |
| Quality, with the effects | 60 (51) | 60 (48) | 53 (34) | 56 (37) | 227 MB |

- **Decision: glow and road blur stay off on phones unless somebody ticks the box.** In the ride they cost 4 to 7 frames a second on average and 12 to 15 in the slowest moments. The garage does not notice them.
- **Opening:** code 0.8 s, light 1.3 s, model 1.4 s, first picture of the bike 1.6 s, bike standing 2.6 s. Compare the last figure with the 5.9 of the first test: both were taken when the bike stood still. What made the first one slow is not proven. One guess is that the phone had to prepare the shaders of the new models for the first time and keeps them now.
- After opening there is one stop of 182 ms, then it runs evenly.
