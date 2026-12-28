/* Parts that sit fully inside the closed engine, all in its own assembly. While it is shut nobody can see them, so they are not drawn: they
   move to a layer that no camera looks at. Everything else about them (position, material, visibility) is untouched. */
export const ENCLOSED = [
  'piston',
  'conrod',
  'crankshaft',
  'balancer',
  'camshaft',
  'valves',
  'timing-chain',
  'clutch-pack',
  'gearbox-input',
  'gearbox-output',
  'shift-drum',
];
export function seal(b, shut) {
  if (b.shut === shut) return;
  b.shut = shut;
  for (const id of ENCLOSED) b.parts[id]?.traverse(o => o.layers.set(shut ? 1 : 0));
}
