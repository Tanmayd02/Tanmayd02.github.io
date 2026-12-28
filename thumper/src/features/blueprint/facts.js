/* The three engine families and what follows from their printed figures. No drawing in here. */
export const ENGINES = [
  {
    bike: 'cb350rs',
    name: 'Honda 348',
    kind: 'Long stroke',
    draw: {},
    say: 'The longest stroke here, 1.29 times its bore. It makes its best pull at 3,000 rpm and is finished by 5,500. Honda sets the cylinder slightly off the crank’s centre to cut rubbing, and balances it twice: one weight ahead of the crank, one behind on the gearbox shaft.',
  },
  {
    bike: 'meteor350',
    name: 'Royal Enfield J-series',
    kind: 'Long stroke',
    draw: {},
    say: 'Also a long stroke, 1.19 times its bore, so close to the Honda in shape. It pulls hardest at 4,000 rpm. Air cools the fins and oil cools the head. One balance shaft.',
  },
  {
    bike: 'scrambler400x',
    name: 'Triumph TR-series',
    kind: 'Short stroke',
    draw: { liquid: true, twinCam: true },
    say: 'The odd one out: the stroke is only 0.63 of the bore. A wide bore leaves room for four valves, two cams open them, and water carries the heat away. It has to rev, with its best pull at 7,000 rpm. In April 2026 a new crank cut the stroke from 64 mm to get under 350 cc.',
  },
];
/* what follows from the printed figures by arithmetic alone */
export function worked(s) {
  const V = s.cc / 1000;
  return {
    shape: s.stroke / s.bore,
    swept: ((Math.PI / 4) * s.bore * s.bore * s.stroke) / 1000,
    piston: (2 * s.stroke * s.pRpm) / 60000,
    perLitre: s.nm / V,
    ps: s.kw * 1.35962,
    bmep: (4 * Math.PI * s.nm) / (V / 1000) / 1e5,
  };
}
