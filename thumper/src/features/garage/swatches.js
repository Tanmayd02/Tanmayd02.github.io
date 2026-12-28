/* The colours and finishes on offer, and the areas they go on. No page, no 3D. */
const PAINTS = [
  ['#9d0a14', 'Rebel red'],
  ['#d23a1c', 'Signal orange'],
  ['#c79206', 'Racing yellow'],
  ['#4b4d2c', 'Khaki'],
  ['#1d3a2b', 'Forest'],
  ['#2f7d78', 'Teal'],
  ['#1c4f9c', 'Blue'],
  ['#122744', 'Midnight'],
  ['#5d3a6b', 'Plum'],
  ['#5d6267', 'Gunmetal'],
  ['#e4e1d8', 'Ivory'],
  ['#0f1012', 'Black'],
];
const STRIPES = [
  ['#141416', 'Black'],
  ['#e4e1d8', 'Ivory'],
  ['#b9bec4', 'Silver'],
  ['#c9a24a', 'Gold'],
  ['#9d0a14', 'Red'],
  ['#1c4f9c', 'Blue'],
];
const HIDES = [
  ['#18181a', 'Black'],
  ['#4d3222', 'Brown'],
  ['#7a4a26', 'Tan'],
  ['#3a1416', 'Oxblood'],
  ['#5a5348', 'Stone'],
  ['#8d8577', 'Sand'],
];
const METALS = [
  ['#17181a', 'Black'],
  ['#3b3d41', 'Graphite'],
  ['#8c9096', 'Silver'],
  ['#a07a35', 'Bronze'],
  ['#c9a24a', 'Gold'],
  ['#9d0a14', 'Red'],
  ['#1c4f9c', 'Blue'],
  ['#e4e1d8', 'White'],
];
/* material in the model -> [key in the saved paint, label, swatches, follows the tank until chosen] */
export const ZONE = {
  paint: ['color', 'Tank', PAINTS],
  panel: ['panel', 'Side panels', PAINTS, true],
  guard: ['guard', 'Mudguards', PAINTS, true],
  accent: ['accent', 'Stripe', STRIPES],
  rim: ['rim', 'Wheels', METALS],
  caliper: ['caliper', 'Calipers', METALS],
  seat: ['seat', 'Seat', HIDES],
};
export const FINISHES = [
  ['', 'Factory'],
  ['gloss', 'Gloss'],
  ['metallic', 'Metallic'],
  ['satin', 'Satin'],
  ['matt', 'Matt'],
];
export const hex = n => '#' + (n >>> 0).toString(16).padStart(6, '0');
export const parseHex = s => {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(s.trim());
  if (!m) return null;
  const h = m[1].toLowerCase();
  return '#' + (h.length === 3 ? [...h].map(c => c + c).join('') : h);
};
