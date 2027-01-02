# Pluck

Stretch strings in the air and play them with your hands. Live at <https://tanmayd02.github.io/pluck/>.

Run it locally: `python3 -m http.server 8000` in this folder, then open <http://localhost:8000>. Test it: `node --test`.

| File | What it does |
|---|---|
| `music.js` | Notes, scales and songs. Add a tune to `SONGS`, a jam to `LOOPS` or a drum pattern to `BEATS` |
| `strings.js` | The strings: tuning, plucking, songs and jams |
| `hands.js` | Hand positions into pinches, sweeps and new strings. The settings are at the top |
| `hand-worker.js` | Hand tracking (MediaPipe), off the main thread |
| `sound.js` | Piano, guitar, synth, harp, sitar, bass and drums, all made in code |
| `draw.js` | Everything you see |
| `app.js`, `style.css` | Camera, touch, buttons, recording |

Video is processed in the browser and is not uploaded. The hand tracker is downloaded from jsDelivr and its model from Google.

The idea comes from [Air Strings](https://github.com/AlapanMondal/air-strings) by Alapan Mondal; the code here is written from scratch. Hand tracking is Google's [MediaPipe](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker). Fonts are Dela Gothic One and Instrument Sans (SIL Open Font License).
