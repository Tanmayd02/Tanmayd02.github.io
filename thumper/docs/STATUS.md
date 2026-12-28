# Status

## Done
- **Milestone 1:** Vite build, modules, router, lifecycle, frame loop, asset manager, versioned storage, unit and browser tests.

## Before Milestone 2
- [ ] Try the live site on a real phone and in Safari and Firefox. Tests run only in Chrome with software drawing.

## Known limits
- Real frame rate has not been measured. Test machines here have no graphics card.
- Bikes are drawn from dimensions and photos, not scanned. No licensed high-detail CB350RS, Meteor 350 or Scrambler 400 X model has been found (see Milestone 3).
- The five extra bikes use maker figures from general knowledge. Their gear ratios, and the Scrambler's, are estimates. Values do not carry source labels yet (Milestone 7).
- Section code is split but still dense. The largest files are `models/procedural/models.js` and `features/ride/scene.js`.
- The linter reports leftover unused variables in the moved code. They are warnings, not faults.
- Milestone 1 stops at finding, not fixing, simulator accuracy and accessibility gaps (Milestones 6 and 8).

## Blocked
- **High-detail models (Milestone 3):** needs a licensed file. The CB350RS DLX Pro on Sketchfab shows no licence, so its author has to be asked.
