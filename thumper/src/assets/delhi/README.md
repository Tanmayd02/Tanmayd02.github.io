# Map of Delhi, packed

`net.bin` holds the roads, `b00.bin` to `b88.bin` the buildings and land use of one block each, two kilometres wide.

Made by `tools/ride/delhi.py` and then `tools/ride/town.py` from two open data sets:

- [Shivanshxsharma/vays-maps](https://github.com/Shivanshxsharma/vays-maps) (commit 273c60c): roads, parks, water and named places
- [vaibhavgupta5/CarWala-Delhi](https://github.com/vaibhavgupta5/CarWala-Delhi) (commit eb45cfe): building outlines and land use of the centre and of Hauz Khas

Both were made from:

- © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)
- [Overture Maps Foundation](https://docs.overturemaps.org/attribution/), for some of the places

These files are a database derived from that data. They are available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/), not under the terms of the rest of this repository.

What was changed:

- Only the main parts are in. Every street round Saket, Paryavaran Complex, Mehrauli, Hauz Khas, AIIMS, Lodhi, India Gate, Connaught Place and the Red Fort; between them only the main roads.
- Roads that lead nowhere on this smaller map are left out, and so are long tunnels.
- Kartavya Path is closed to motor traffic on the map. Here it is open.
- Flyover ramps are given heights: 5 in 100, or 10 in 100 where they would still lie over the road beside them.
- Places are rounded to 20 cm and houses that stood on a road are trimmed back to its edge.

What is made up: 69,991 of the 85,399 buildings. Neither data set has outlines for Saket and Paryavaran Complex, so houses are set along the real streets there. Most heights are estimates.
