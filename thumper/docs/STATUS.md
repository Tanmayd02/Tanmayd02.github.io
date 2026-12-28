# Status

## Done
- **Milestone 1:** Vite build, modules, router, lifecycle, frame loop, asset manager, versioned storage, unit and browser tests.
- **Milestone 2, Garage 2.0:** new garage layout, studio lighting with a floor mirror and a tint from each bike's colour, animated bike changes, camera flights, keyboard control, full screen, three take-apart stops with a play button, parts tree with hide and show-only, choice of what turns to glass, seven paint areas, four finishes, colour codes, hold to compare, measurements drawn on the bike.

## Next
- **Milestone 3:** high-detail model pipeline. Not started.

## To check by hand
- [ ] Try the live site on a real phone and in Safari and Firefox. Tests run only in Chrome with software drawing, so the real speed of the floor mirror and the bike change is unknown.
- [ ] Listen to the engine start in the garage.

## Known limits
- The garage has no link to the Anatomy Lab yet, because that page arrives in Milestone 4.
- Side panels and mudguards share the tank's finish. Only their colour can differ.
- A `.glb` you load yourself can be pulled apart, but not painted, hidden part by part or turned to glass.
- Real frame rate has not been measured. Test machines here have no graphics card.
- Bikes are drawn from dimensions and photos, not scanned. No licensed high-detail CB350RS, Meteor 350 or Scrambler 400 X model has been found (see Milestone 3).
- The five extra bikes use maker figures from general knowledge. Their gear ratios, and the Scrambler's, are estimates. Values do not carry source labels yet (Milestone 7).
- Section code is split but still dense. The largest files are `models/procedural/models.js` and `features/ride/scene.js`.
- The linter reports leftover unused variables in the moved code. They are warnings, not faults.
- Milestone 1 stops at finding, not fixing, simulator accuracy and accessibility gaps (Milestones 6 and 8).

## Blocked
- **High-detail models (Milestone 3):** needs a licensed file. The CB350RS DLX Pro on Sketchfab shows no licence, so its author has to be asked.
