import { ASHUTOSH, CHAI, DHABA, GATE_CHAI, METRO, PARYAVARAN, SAKET_CHAI } from './names.js';
import { toWorld } from './data.js';

/* where you can stop for chai. at: latitude, longitude. face: which way the front looks, in degrees from north */
export const STALLS = {
  s31: { at: [28.45342, 77.051164], kind: 'stall', board: CHAI, clear: 7, wide: 7.6, deep: 4.4 },
  dhaba: { at: [28.4117, 77.042105], kind: 'dhaba', board: DHABA, clear: 14, wide: 16.5, deep: 8 },
};

const stall = { kind: 'stall', clear: 7, wide: 7.6, deep: 4.4 },
  metro = (i, lat, lon) => ({ kind: 'metro', at: [lat, lon], board: METRO + i, wide: 11, deep: 7, clear: 8, room: true }),
  EAST = -Math.PI / 2, // the front looks that way
  WEST = Math.PI / 2;
/* What stands in each city beside its houses. stalls: where the chai is. marks: monuments and names of places; clear: metres
   round it where no house is drawn, bare: where no tree is, room: look for a spot by the road. The rest stands where the map has it.
   zones: streets with a look of their own */
export const SPOTS = {
  city: { stalls: STALLS, marks: [], zones: [] },
  delhi: {
    stalls: {
      gate: { ...stall, at: [28.6143, 77.2276], board: GATE_CHAI },
      saket: { ...stall, at: [28.5232, 77.207], board: SAKET_CHAI },
    },
    marks: [
      { kind: 'gate', at: [28.612932, 77.229493], face: EAST, clear: 24, bare: 150 },
      { kind: 'canopy', at: [28.612841, 77.231137], face: WEST, clear: 12, bare: 60 },
      { kind: 'minar', at: [28.52446, 77.18547], face: 0, clear: 20, bare: 128 },
      { kind: 'lahori', at: [28.655896, 77.238725], face: WEST, clear: 40, bare: 70, view: [195, 24] },
      { kind: 'jama', at: [28.650683, 77.233459], face: EAST, clear: 62, bare: 75, view: [130, 20], broad: 80 },
      { kind: 'tomb', at: [28.5893, 77.2106], face: EAST, size: 28, clear: 30, bare: 55, view: [230, 13] },
      { kind: 'cupola', at: [28.615174, 77.206039], face: EAST, on: 30, clear: 0 },
      { kind: 'cupola', at: [28.612921, 77.205908], face: EAST, on: 30, clear: 0 },
      { kind: 'bhavan', at: [28.6143, 77.1997], face: EAST, clear: 100, bare: 110, view: [480, 26], broad: 90 },
      { kind: 'mast', at: [28.6328, 77.2197], face: 0, clear: 4, bare: 24, broad: 30 },
      { kind: 'flats', at: [28.5139, 77.2027], board: ASHUTOSH, wide: 14, deep: 12, clear: 9, bare: 12, room: true },
      { kind: 'board', at: [28.5148, 77.20425], board: PARYAVARAN, wide: 8, deep: 1.2, clear: 5, bare: 7, room: true },
      metro(0, 28.5207, 77.2024),
      metro(1, 28.5285, 77.2055),
      metro(2, 28.5443, 77.2061),
      metro(3, 28.5687, 77.2079),
      metro(4, 28.6149, 77.2119),
      metro(5, 28.6325, 77.2187),
      metro(6, 28.6577, 77.2302),
      /* the wall of the Red Fort as it runs on the map, from the gate round to the river and back */
      {
        kind: 'rampart',
        high: 18,
        clear: 0,
        p: [
          [2505, -8330],
          [2529, -8632],
          [2614, -8711],
          [2667, -8815],
          [2744, -8812],
          [2935, -8692],
          [3016, -8604],
          [3006, -8330],
          [2976, -7950],
        ],
      },
      {
        kind: 'rampart',
        high: 18,
        clear: 0,
        p: [
          [2505, -8274],
          [2486, -7980],
          [2560, -7896],
          [2678, -7888],
          [2890, -7873],
          [2976, -7950],
        ],
      },
    ],
    /* the white colonnades of Connaught Place, and the two ministries on the hill */
    zones: [
      { at: [28.61405, 77.20597], r: 200, kind: 'stone', floors: 9, tint: [1.12, 0.95, 0.76] },
      { at: [28.6328, 77.2197], r: 345, kind: 'shop', floors: 3, tint: [1.12, 1.1, 1.05] },
    ],
  },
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

/* All of a city's spots in metres, on its own roads: { places, marks, zones } */
export function layOut(net, city) {
  const { stalls, marks, zones } = SPOTS[city],
    spot = at => {
      const [x, z] = toWorld(...at, net.map);
      return { x, z };
    },
    places = {};
  for (const [k, s] of Object.entries(stalls)) {
    const { x, z } = spot(s.at);
    places[k] = { ...s, ...roomFor(net, x, z, s) };
  }
  return {
    places,
    marks: marks.map(({ at, face, room, ...m }) => {
      if (!at) return m;
      const p = spot(at);
      if (!room) return { ...m, ...p, h: face };
      const { x, z, h } = roomFor(net, p.x, p.z, m);
      return { ...m, x, z, h };
    }),
    zones: zones.map(({ at, ...o }) => ({ ...o, ...spot(at) })),
  };
}
