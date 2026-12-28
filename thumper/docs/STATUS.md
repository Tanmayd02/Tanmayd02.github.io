# Status

## Done
- **Milestone 1:** Vite build, modules, router, lifecycle, frame loop, asset manager, versioned storage, unit and browser tests.
- **Milestone 2, Garage 2.0:** new garage layout, studio lighting with a floor mirror and a tint from each bike's colour, animated bike changes, camera flights, keyboard control, full screen, three take-apart stops with a play button, parts tree with hide and show-only, choice of what turns to glass, seven paint areas, four finishes, colour codes, hold to compare, measurements drawn on the bike.

- **Milestone 3, detailed model pipeline (on its own branch, waiting for review):** a Blender-to-site pipeline, a hand-modelled CB350RS with 53 modelled and 18 schematic parts at three levels of detail, a loader that falls back to the drawn bike, checks for manifests and files, and the same bike used in the garage, seating view, ride, wallpapers and comparison pictures.

## Next
- **Meteor 350, then Scrambler 400 X,** through the same pipeline ([MODELS.md](MODELS.md)), once the CB350RS is accepted. The other five after that.
- **Milestone 4:** Anatomy Lab.

## To check by hand
- [ ] Try the live site on a real phone and in Safari and Firefox. Tests run only in Chrome with software drawing, so the real speed of the floor mirror and the bike change is unknown.
- [ ] CB350RS on a real phone: how long the first load takes on mobile data (about 2.2 MB), and how smoothly it turns.
- [ ] CB350RS colours: the black mudguards and silver stripes on Rebel Red are estimates. Compare with the real bike.
- [ ] Listen to the engine start in the garage.

## Known limits
- The garage has no link to the Anatomy Lab yet, because that page arrives in Milestone 4.
- Side panels and mudguards share the tank's finish. Only their colour can differ.
- A `.glb` you load yourself can be pulled apart, but not painted, hidden part by part or turned to glass.
- Real frame rate has not been measured. Test machines here have no graphics card.
- Only the CB350RS is a detailed model. The other seven are drawn from dimensions and photos. None is scanned.
- The detailed CB350RS stands about 25 mm taller at the seat than published. See [MODELS.md](MODELS.md).
- Seventy-one parts can be chosen on the CB350RS. The milestone's goal was 80 to 140: bolts, brackets and hoses are modelled but belong to the part they hold.
- The five extra bikes use maker figures from general knowledge. Their gear ratios, and the Scrambler's, are estimates. Values do not carry source labels yet (Milestone 7).
- Section code is split but still dense. The largest files are `models/procedural/models.js` and `features/ride/scene.js`.
- The linter reports leftover unused variables in the moved code. They are warnings, not faults.
- Milestone 1 stops at finding, not fixing, simulator accuracy and accessibility gaps (Milestones 6 and 8).

## Blocked
- Nothing. Milestone 3 no longer waits for a licensed file, because the model was made from scratch.
