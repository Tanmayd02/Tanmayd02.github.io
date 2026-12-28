# Thumper

An interactive garage for three single-cylinder motorcycles: Honda CB350RS (Rebel Red), Royal Enfield Meteor 350 (Fireball Grey) and Triumph Scrambler 400 X (Matt Khaki Green).

- **Garage:** 3D bikes with about 60 named parts each. Pull them apart, see inside the running engine, or load your own `.glb`.
- **Sit on it:** riding position worked out from your height.
- **Ride:** first-person simulator using each bike's torque, gearing, weight and suspension travel.
- **Sound:** engine notes synthesised from real firing orders, plus a guess-the-engine game.
- **Which bike are you?**, 24 more bikes, sales figures, manual lookup, service planner, history and wallpapers.

## Run it

It is a static site with no build step. Modules need a server, so:

    python3 -m http.server 8000

Then open http://localhost:8000. It also works as is on GitHub Pages.

The free-form manual Q&A uses Claude when the site is opened as a Claude artifact. Anywhere else it answers from the stored manual data in `js/data.js`.

## Notes

Fan project, not connected to Honda, Royal Enfield or Triumph. The 3D models are drawn from published dimensions, not scanned. Triumph's internal gear ratios are estimated. Check safety-critical figures against the printed manual.

3D by [three.js](https://threejs.org) (MIT, licence in `js/vendor`).
