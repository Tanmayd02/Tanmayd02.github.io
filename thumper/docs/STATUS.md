# Status

## Done
- **Milestone 1:** Vite build, modules, router, lifecycle, frame loop, asset manager, versioned storage, unit and browser tests.
- **Milestone 2, Garage 2.0:** new garage layout, studio lighting with a floor mirror and a tint from each bike's colour, animated bike changes, camera flights, keyboard control, full screen, three take-apart stops with a play button, parts tree with hide and show-only, choice of what turns to glass, seven paint areas, four finishes, colour codes, hold to compare, measurements drawn on the bike.

- **Milestone 3, detailed model pipeline (live since 28 December 2026):** a Blender-to-site pipeline, a hand-modelled CB350RS with 53 modelled and 18 schematic parts (20 since Milestone 4) at three levels of detail, a loader that falls back to the drawn bike, checks for manifests and files, and the same bike used in the garage, seating view, ride, wallpapers and comparison pictures.
- **Milestone 4, blueprint and Gurgaon (live since 28 December 2026):**
  - The drivetrain is joined up on all eight bikes: crank, clutch, input shaft, output shaft, chain, cushion blocks, tyre. Gears turn at their real ratios. You can pick a gear and pull the clutch.
  - A Blueprint section: three engines to one scale, the power path, the clutch, the rear wheel, a gearing chart, a table of what differs, sources and a data download.
  - The Triumphs carry the 349 cc engine sold since April 2026. The 398 cc figures are kept as history.
  - Maker and model names on every bike, in this site's own lettering.
  - A ride through Gurgaon on real road shapes: three starts, two places for chai, a map and turn guidance.
- **Milestone 5, a real ride (live since 28 December 2026):**
  - Nobody steers for you. You steer, change gear, hold your lane and stop at the chai yourself. "Easy" brings the old help back, and the choice is remembered.
  - Grip runs out. Paint, kerb, dust and rain hold less than dry road. Ask for more than there is and the bike slides, then goes down.
  - A real crash: hit a car, wall, pole or kerb, or lean too far, and bike and rider fall as separate bodies. Sparks, scrape marks, broken mirrors and levers. Then you pick it up or stop.
  - Gurgaon rebuilt: worn road, kerbs, footpaths, houses, shops, towers, flyover, lamps, wires, trees, parked cars and traffic that brakes behind you. Two proper places for chai.
  - Names on the bikes are raised metal letters that follow the tank, not flat print.
- **Milestone 6, speed, phones and light (live since 29 December 2026):** figures in [PERFORMANCE.md](PERFORMANCE.md)
  - The ride needs about half the graphics memory and half the draw calls.
  - A Graphics page: Auto, Performance, Balanced, Quality, and a speed test for your own device.
  - The ride fills a phone in both directions, keeps clear of the notch and lets go of the controls when you are interrupted.
  - Lamps glow, the whole street is lit at night, haze takes the colour of the sun, and every time of day has its own colours.
  - Contact shade, drains, ramps, power boxes, water tanks. No more flickering walls.
  - On computers: bloom, a road that blurs with speed, and a wet road that mirrors the street.
- **2.0.1, what an iPhone recording showed (live since 29 December 2026):** the first time the site was seen on a real iPhone. Figures and causes in [PERFORMANCE.md](PERFORMANCE.md)
  - Two fingers or two quick taps no longer zoom the page while you handle a bike.
  - Tapping Ride answers at once. The choices come first and Start waits for the road.
  - After switching tabs, the page appears before the 3D starts again.
  - Easy also slows for bends and for whoever is ahead, and goes round what stands in the way.
  - On phones the bike is clear of its name, every button is on the screen, the menu is a sheet at the bottom, and the rider looks up the road.
  - Pages that only show bikes use stored pictures. Nothing is drawn unless you painted a bike.

- **2.1.0, the real Gurgaon and a lighter site (live since 29 December 2026):** how it works is in [ARCHITECTURE.md](ARCHITECTURE.md), figures in [PERFORMANCE.md](PERFORMANCE.md)
  - Every road, flyover and building outline of a twelve kilometre square, from OpenStreetMap and Overture Maps data. Sector 31 market is where it really is, with its parking loops and shops.
  - Free roam: ride anywhere, choose a start on the map, pick a place during the ride and be led there or put there.
  - Four starts (Sector 32, Sector 39, Sector 31, Cyber City).
  - The ride no longer stops while the road ahead is built.
  - Auto notices slow frames in half a second instead of several, and also when they are slower than 120 ms, which it used to ignore.
  - The set-up fits a laptop window.

- **2.2.0, every bike modelled (live since 30 December 2026):** the same pipeline as the CB350RS, see [MODELS.md](MODELS.md)
  - Meteor 350: live. Fireball Grey at first, Stellar Matt Grey since 2.2.2.
  - Scrambler 400 X, Matt Khaki Green and Fusion White: live. Its chain is on the right and its clutch on the left, as the maker's pictures show; the drawn one had them the wrong way round.
  - Speed 400, Racing Yellow: live. Seat, width and height now follow Triumph India's page (803, 829 and 1096 mm).
  - Classic 350, green with gold lines: live.
  - Bullet 350, black with gold lines: live.
  - Hunter 350, blue and white: live.
  - H'ness CB350, Athletic Blue: live. No picture of it could be measured, so its mudguards, seat, exhaust and tail are estimates built on the CB350RS.
  - On a laptop no bike covers its own name or figures any more. A test checks all eight.
  - CB350RS: red thread in the seat, seen on the owner's own scan of his bike. The scan itself is not in the repository, because it shows a number plate and a person.
- **2.2.1, the owner's scan and his iPhone (live since 30 December 2026):**
  - CB350RS: the graphic on the tank follows the scan. It is a grey panel with two dark stripes, a thin line and RS; before, it was a dark panel with silver lines. The side plate has its white edge and the name inside it.
  - The speed test recommends the right level, see [PERFORMANCE.md](PERFORMANCE.md).
- **2.2.2, colours from the owner's photos (live since 30 December 2026):**
  - CB350RS: a deep maroon instead of a bright red, and a light silver panel with grey stripes on the tank, matched by eye to a daylight photo under the garage lamps. The photo also shows that the front mudguard is black.
  - Meteor 350: Stellar Matt Grey on tank, mudguards and side panels, black lettering, no red lines. Not modelled yet: the metal badge on the tank and the backrest of that version.
  - The photos are not in the repository.
- **2.3.0, Delhi (live since 30 December 2026):** how it works is in [ARCHITECTURE.md](ARCHITECTURE.md).
  - A second real city in the ride: 1,199 km of roads and 85,399 buildings. Seven starts: Paryavaran Complex, Ashutosh Apartments, Saket, Hauz Khas, India Gate, Connaught Place, Red Fort. Free roam, or chai at India Gate or in Saket.
  - India Gate, Qutub Minar, Red Fort with its wall, Jama Masjid, Safdarjung's Tomb, Rashtrapati Bhavan, the domes of the two ministries and the flag at Connaught Place, modelled for this site.
  - Each city keeps its own last start and goal.
  - Fixed in both cities: a strip of smeared ground at every full kilometre and of smeared road at every 1,300 metres; two lorries that met near you stood there for ever; dividers, ramp walls and parked cars that reached into a lane; Easy waited for ever behind something that was waiting for you; traffic turned off across you while you were passing it.
  - All thirteen ways in Delhi were ridden end to end in Easy with the throttle held open: 117 km, all arrived, one fall, against a scooter.

## Next
- **Speed test on a laptop.** The iPhone is done: 60 at every level, and the computer effects stay off on phones by default, see [PERFORMANCE.md](PERFORMANCE.md).
- **Mirrors that show the road behind.** They are plain now. A second drawing of the street is too much for a phone, so this needs a cheap trick.
- **Anatomy Lab.** Much of what it was planned for is now in See inside and Blueprint, so decide first what is still missing.

## To check by hand
- [ ] The list in [PERFORMANCE.md](PERFORMANCE.md): speed test, calls, turning the phone, coming back after ten minutes. Firefox has not been tried.
- [ ] CB350RS on a real phone: how long the first load takes on mobile data (about 2.2 MB), and how smoothly it turns.
- [ ] H'ness CB350: compare with a real one, or with photos from the side, front and rear.
- [ ] Listen to the engine start in the garage.
- [ ] Ride round your own streets and say what does not match: a missing road, a wrong one-way, a building that is not there.
- [ ] Speed test on the laptop that lagged, at Auto. Nobody has measured a real laptop yet.
- [ ] Ride on a real phone: is the steering pad quick enough, and does it stay smooth in the market?
- [ ] On the iPhone again: tap Ride, switch tabs and come back, pinch the bike, open the "..." menu.
- [ ] Listen to the crash and the scraping.
- [ ] Triumph gearbox teeth come from the owner's handbook of the 398 cc bike. Check them against a 2026 handbook.

## Known limits
- The garage has no link to the Anatomy Lab yet, because that page does not exist.
- Side panels and mudguards share the tank's finish. Only their colour can differ.
- A `.glb` you load yourself can be pulled apart, but not painted, hidden part by part or turned to glass.
- Real frame rate is known only from one iPhone recording: 43 to 55 in the ride, about 50 in the garage, 30 while bikes change. No laptop yet. Test machines here have no graphics card.
- Easy is not a guarantee. Hold the throttle open and you can still hit something: once in 117 km in the last test.
- All eight bikes are detailed models, measured from pictures and published figures. None is scanned. How close each is: [MODELS.md](MODELS.md).
- The detailed CB350RS stands about 25 mm taller at the seat than published. See [MODELS.md](MODELS.md).
- Seventy-three parts can be chosen on the CB350RS. The milestone's goal was 80 to 140: bolts, brackets and hoses are modelled but belong to the part they hold.
- The five extra bikes use maker figures from general knowledge. The gear ratios of the H'ness, Classic, Bullet and Hunter are taken from the CB350RS and the Meteor, which share their engines. Values do not carry source labels yet (Milestone 7).
- No maker prints how many plates its clutch has, how long the rod is or how the gears sit along their shafts. Those are drawn, and the page says so.
- Honda's and Royal Enfield's gearbox teeth are worked out from the printed ratios. Only one set of teeth fits, and a test checks that. The first step from crank to clutch is drawn for both.
- Saket and Paryavaran Complex have no building outlines in open data that could be reached from here, so 69,991 of Delhi's 85,399 buildings are made up. Their streets are real.
- Ashutosh Apartments stands in Block E beside the addresses of its neighbours in open data. Its own outline is not mapped, so the spot may be a few houses off.
- Kartavya Path is closed to traffic in real life. In the ride it is open.
- Where the map lays a flyover ramp over the edge of the road beside it, you can ride through the wall of the ramp instead of into it.
- Both cities are flat, and underpasses are drawn at street level. The data has no ground heights.
- Most building heights are estimates, and so are many road widths. Houses, shop signs, trees, lamps, parked cars and people are made up.
- The exact spot of the two stalls is a guess: Shri Ram Dhaba stands on the service road beside Sohna Road, nearest to its place on the map with room for it.
- Nobody checks one-way streets or red lights. Traffic waits for you, which it would not do in real life.
- Google does not allow its map pictures or 3D buildings to be copied or traced, so none are used.
- Grip, lean limits and crash speeds are chosen to feel right. No maker publishes them. The crash is worked out from weights and speeds, but nobody has compared it with a real one.
- Broken parts are for show. The bike rides as before once you pick it up.
- Makers' badges and lettering are not copied. They are trademarks, so the names stay in this site's own font.
- Section code is split but still dense. The largest files are `models/procedural/models.js` and `features/ride/scene.js`.
- The linter reports leftover unused variables in the moved code. They are warnings, not faults.
- Milestone 1 stops at finding, not fixing, accessibility gaps (Milestone 8).

## Blocked
- Nothing. Milestone 3 no longer waits for a licensed file, because the model was made from scratch.
