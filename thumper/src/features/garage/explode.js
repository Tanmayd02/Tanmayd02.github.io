/* Taking a bike apart, as plain maths. t runs 0 (whole) -> 0.5 (assemblies) -> 1 (every part).
   Exactly 0, 0.5 and 1 give exact positions, so a bike always goes back together perfectly. */
import { assemblyOf } from '../../data/assemblies.js';

export const STOPS = [
  [0, 'Whole'],
  [0.5, 'Assemblies'],
  [1, 'Parts'],
];
const clamp = x => Math.max(0, Math.min(1, x)),
  ease = x => x * x * (3 - 2 * x);
/* turn: which part of the travel belongs to this item, so things leave one after another */
const turn = (t, order, spread) => ease(clamp((t - order * spread) / (1 - spread)));

/* ex: the part's own place when fully apart. rank: 0..1 within its assembly, outside first. chain: which side the chain is on */
export function placeAt(id, ex, t, { rank = 0, chain = 1 } = {}) {
  const a = assemblyOf[id],
    A = a ? a.out : [0, 0, 0],
    z = a?.side ? A[2] * chain : A[2];
  if (t <= 0.5) {
    const k = turn(t * 2, (a?.first ?? 0) / 4, 0.4);
    return [A[0] * k, A[1] * k, z * k];
  }
  const k = turn(t * 2 - 1, rank, 0.45);
  return [A[0] + (ex[0] - A[0]) * k, A[1] + (ex[1] - A[1]) * k, z + (ex[2] - z) * k];
}
/* outside parts first: the further a part has to travel, the earlier it goes */
export function ranks(parts) {
  const by = {};
  for (const [id, ex] of Object.entries(parts)) (by[assemblyOf[id]?.id] ??= []).push([id, Math.hypot(...ex)]);
  const out = {};
  for (const l of Object.values(by)) {
    l.sort((a, b) => b[1] - a[1]);
    l.forEach(([id], i) => (out[id] = l.length > 1 ? i / (l.length - 1) : 0));
  }
  return out;
}
export const nearestStop = t => STOPS.reduce((a, s) => (Math.abs(s[0] - t) < Math.abs(a - t) ? s[0] : a), 0);
