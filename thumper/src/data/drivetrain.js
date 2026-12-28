/* What turns what, from the crank to the rear tyre. Teeth are [driving, driven].
   `how` says where a count comes from: 'published' is printed by the maker, 'derived' is the only pair of whole
   numbers that gives the ratio the maker prints and fits between the same two shafts as the other gears (a test checks
   both), 'drawn' only looks right. */
const HONDA = {
  family: 'Honda 348',
  primary: { teeth: [42, 88], how: 'drawn' },
  gears: {
    teeth: [
      [14, 43],
      [19, 37],
      [27, 38],
      [30, 33],
      [30, 27],
    ],
    how: 'derived',
  },
  final: { teeth: null, how: 'published' },
  camTeeth: [17, 34],
};
const ENFIELD = {
  family: 'Royal Enfield J-series',
  primary: { teeth: [32, 74], how: 'drawn' },
  gears: {
    teeth: [
      [13, 34],
      [17, 29],
      [20, 26],
      [25, 26],
      [24, 21],
    ],
    how: 'derived',
  },
  final: { teeth: [15, 42], how: 'derived' },
  camTeeth: [17, 34],
};
const TRIUMPH = {
  family: 'Triumph TR-series',
  primary: { teeth: [31, 88], how: 'published' },
  gears: {
    teeth: [
      [12, 34],
      [15, 29],
      [19, 27],
      [21, 24],
      [23, 22],
      [25, 21],
    ],
    how: 'published',
  },
  camTeeth: [17, 34],
};
export const DRIVE = {
  cb350rs: HONDA,
  hness: HONDA,
  meteor350: ENFIELD,
  classic350: ENFIELD,
  bullet350: ENFIELD,
  hunter350: ENFIELD,
  scrambler400x: { ...TRIUMPH, final: { teeth: [14, 43], how: 'published' } },
  speed400: { ...TRIUMPH, final: { teeth: [15, 43], how: 'published' } },
};
/* engine speed in, everything after it out. gear 0 is neutral */
export function chainOf(ratios, gear, rpm, nm, wheelR) {
  const g = gear ? ratios.g[gear - 1] : 0,
    input = rpm / ratios.primary,
    output = g ? input / g : 0,
    wheel = output / ratios.final;
  return {
    crank: { rpm, nm },
    input: { rpm: input, nm: nm * ratios.primary },
    output: { rpm: output, nm: g ? nm * ratios.primary * g : 0 },
    wheel: { rpm: wheel, nm: g ? nm * ratios.primary * g * ratios.final : 0 },
    kmh: (wheel / 60) * 2 * Math.PI * wheelR * 3.6,
    push: g ? (nm * ratios.primary * g * ratios.final) / wheelR : 0,
    total: g ? ratios.primary * g * ratios.final : 0,
  };
}
