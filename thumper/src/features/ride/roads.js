/* Turning map points into a road you can ride: metres on the ground, corners rounded, one sample every four metres.
   x is east and z is south, so a right turn on the map is a right turn on the bike. */
const LAT0 = 28.452,
  LON0 = 77.06,
  M_LAT = 110_860,
  M_LON = 111_320 * Math.cos((LAT0 * Math.PI) / 180);
export const metres = ([lon, lat]) => [(lon - LON0) * M_LON, -(lat - LAT0) * M_LAT];

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
/* how tight a corner is ridden, from how far the road turns: bends stay open, junctions are tight */
const radius = turn => (turn < 0.14 ? 500 : turn < 0.45 ? 170 : turn < 0.9 ? 48 : 17);

export function layRoad(points, step = 4) {
  const P = points.map(metres),
    out = [], // [x, z, heading, curvature]
    turns = [];
  let from = P[0],
    h = Math.atan2(P[1][1] - P[0][1], P[1][0] - P[0][0]),
    left = 0, // distance still to go to the next sample
    s = 0;
  const straight = (a, b) => {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      let d = left;
      for (; d < L; d += step) out.push([a[0] + Math.cos(h) * d, a[1] + Math.sin(h) * d, h, 0]);
      left = d - L;
      s += L;
    },
    arc = (a, r, turn) => {
      const L = r * Math.abs(turn),
        k = Math.sign(turn) / r,
        h0 = h;
      let d = left;
      for (; d < L; d += step) {
        const q = h0 + k * d;
        out.push([a[0] + (Math.sin(q) - Math.sin(h0)) / k, a[1] - (Math.cos(q) - Math.cos(h0)) / k, q, k]);
      }
      left = d - L;
      s += L;
      h = h0 + turn;
      return [a[0] + (Math.sin(h) - Math.sin(h0)) / k, a[1] - (Math.cos(h) - Math.cos(h0)) / k];
    };
  const zones = [{ s: 0, kind: points[0][2], name: points[0][3] }];
  for (let i = 1; i < P.length - 1; i++) {
    const a = P[i - 1],
      b = P[i],
      c = P[i + 1],
      h1 = Math.atan2(c[1] - b[1], c[0] - b[0]),
      turn = wrap(h1 - h),
      half = Math.tan(Math.abs(turn) / 2),
      room = Math.min(Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(c[0] - b[0], c[1] - b[1])) * 0.48;
    if (Math.abs(turn) < 0.004) {
      straight(from, b);
      from = b;
    } else {
      const t = Math.min(radius(Math.abs(turn)) * half, room),
        r = t / half,
        e = [b[0] - Math.cos(h) * t, b[1] - Math.sin(h) * t];
      straight(from, e);
      if (Math.abs(turn) > 0.6) turns.push({ s, side: Math.sign(turn), name: points[i][3] });
      from = arc(e, r, turn);
    }
    zones.push({ s, kind: points[i][2] || zones.at(-1).kind, name: points[i][3] });
  }
  straight(from, P.at(-1));
  /* a bike cannot start turning at once, so the curve builds up over a few samples */
  const k = out.map(p => p[3]),
    ease = 2;
  out.forEach((p, i) => {
    let t = 0;
    for (let j = -ease; j <= ease; j++) t += k[Math.min(k.length - 1, Math.max(0, i + j))];
    p[3] = t / (ease * 2 + 1);
  });
  return { pts: out, length: s, zones, turns, step };
}
export const zoneAt = (road, s) => {
  let z = road.zones[0];
  for (const q of road.zones) if (q.s <= s) z = q;
  return z;
};

/* metres of tarmac for your direction, by the kind of road. Streets widen and narrow over forty metres */
export const WIDTH = { sector: 7.6, market: 8, office: 10.4, arterial: 10.6, highway: 14.6, sohna: 10.8, elevated: 10.8 };
export const widthAt = (road, s) => {
  const a = WIDTH[zoneAt(road, s - 20).kind],
    b = WIDTH[zoneAt(road, s + 20).kind];
  if (a === b) return a;
  let c = s;
  for (const z of road.zones) if (z.s > s - 20 && z.s <= s + 20) c = z.s;
  const u = Math.max(0, Math.min(1, (s - c + 20) / 40));
  return a + (b - a) * u * u * (3 - 2 * u);
};
