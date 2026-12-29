import { CHAI, DHABA } from './names.js';

/* where you can stop for chai. at: latitude, longitude. face: which way the front looks, in degrees from north */
export const STALLS = {
  s31: { at: [28.45342, 77.051164], kind: 'stall', board: CHAI, clear: 7, wide: 7.6, deep: 4.4 },
  dhaba: { at: [28.4117, 77.042105], kind: 'dhaba', board: DHABA, clear: 14, wide: 16.5, deep: 8 },
};

/* Where a stall can stand near a point on the map: its front to a road, all of it clear of the tarmac, on the left of a
   one-way road, because that is the side you stop on. Gives { x, z, h, road }, road being the place on the road before it */
export function roomFor(net, x, z, { wide, deep }) {
  const near = net.nearest(x, z, { reach: 60 }),
    free = (px, pz, a) => {
      const f = [Math.cos(a), Math.sin(a)]; // towards the road
      for (const i of [-1, -0.5, 0, 0.5, 1])
        for (const j of [3.6, 0, -deep / 2, -deep])
          if (net.edge(px + f[0] * j - f[1] * i * (wide / 2 + 0.6), pz + f[1] * j + f[0] * i * (wide / 2 + 0.6)).e < 0.2) return false;
      return true;
    },
    facing = (px, pz, on) => Math.atan2(on.z - pz, on.x - px);
  let a = facing(x, z, near);
  if (near.d > 3 && free(x, z, a)) return { x, z, h: a - Math.PI / 2, road: near };
  let best = null;
  const roads = new Set();
  net.each(x, z, (r, i, t, d) => d < 45 && r.rank > 1 && r.rank < 8 && roads.add(r), 60);
  for (const r of roads)
    for (let go = -40; go <= 40; go += 8) {
      const on = net.nearest(x + Math.cos(near.h) * go, z + Math.sin(near.h) * go, { reach: 60, fit: q => q === r });
      if (!on) continue;
      for (const e of r.one ? [-1] : [-1, 1]) {
        const d = e * (r.w / 2 + 4.6),
          px = on.x - Math.sin(on.h) * d,
          pz = on.z + Math.cos(on.h) * d,
          cost = Math.hypot(px - x, pz - z);
        a = facing(px, pz, on);
        if ((!best || cost < best.cost) && free(px, pz, a)) best = { cost, x: px, z: pz, h: a - Math.PI / 2, road: on };
      }
    }
  return best || { x, z, h: a - Math.PI / 2, road: near };
}
