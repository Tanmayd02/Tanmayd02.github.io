/* Builds the town, one square of 150 metres at a time, from the real map: every road, and a building on every real plot.
   What the map does not know is made up here: how a house looks, where a car is parked, which tree stands at the kerb.
   The same place always comes out the same.

   build() is a generator: it hands back control after every few buildings, so it can also run in small bites on the page
   when a browser allows no worker. In: plain numbers. Out: plain lists for shapes, see index.js. */
import { LAND } from './data.js';
import { Flat, Pile, Shade, Solid } from './pile.js';
import { KINDS, mason } from './monuments.js';
import { BOARDS, SHOPS } from './names.js';

export const SIZE = 150;
const UP = [0, 1, 0],
  KERB = 0.145,
  FLOOR = 3.1;
export const dice = seed => {
  let q = (Math.floor(Math.abs(Math.sin(seed * 12.9898) * 43758.5453) * 65536) % 2147483000) + 1;
  for (let i = 0; i < 3; i++) q = (q * 16807) % 2147483647;
  return () => (q = (q * 16807) % 2147483647) / 2147483647;
};
const pick = (r, l) => l[Math.min(l.length - 1, Math.floor(r() * l.length))];
const TINTS = [
    [0.98, 0.93, 0.82],
    [1.02, 0.99, 0.94],
    [0.95, 0.8, 0.66],
    [0.88, 0.88, 0.86],
    [1.0, 0.86, 0.7],
    [0.86, 0.79, 0.72],
    [0.8, 0.87, 0.86],
    [1.04, 1.02, 1],
    [0.9, 0.72, 0.6],
  ],
  YELLOW = [0.95, 0.74, 0.12],
  BLACK = [0.16, 0.16, 0.16],
  GREY = [0.86, 0.85, 0.82],
  STEEL = [0.54, 0.56, 0.57],
  GROUND = {
    0: [0.36, 0.31, 0.23],
    [LAND.plots]: [0.33, 0.305, 0.26],
    [LAND.shops]: [0.29, 0.285, 0.275],
    [LAND.park]: [0.17, 0.25, 0.09],
    [LAND.wood]: [0.19, 0.22, 0.1],
    [LAND.golf]: [0.15, 0.27, 0.08],
    [LAND.water]: [0.1, 0.14, 0.14],
    [LAND.pitch]: [0.31, 0.3, 0.17],
    [LAND.works]: [0.35, 0.32, 0.28],
    [LAND.site]: [0.4, 0.33, 0.23],
  };
/* roads with a raised kerb and a footpath; everything smaller runs into the ground beside it */
export const kerbed = r => r.rank <= 4 || (r.rank >= 9 && r.rank <= 13);
const fast = r => r.cls === 'motorway' || r.cls === 'motorway_link';

/* the smallest turned box round a footprint, and how much of it the footprint fills */
export function boxOf(p) {
  const n = p.length / 2;
  let best = null,
    area = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    area += p[i * 2] * p[j * 2 + 1] - p[j * 2] * p[i * 2 + 1];
    const L = Math.hypot(p[j * 2] - p[i * 2], p[j * 2 + 1] - p[i * 2 + 1]);
    if (L < 0.5) continue;
    const c = (p[j * 2] - p[i * 2]) / L,
      s = (p[j * 2 + 1] - p[i * 2 + 1]) / L;
    let a0 = 1e9,
      a1 = -1e9,
      b0 = 1e9,
      b1 = -1e9;
    for (let k = 0; k < n; k++) {
      const a = p[k * 2] * c + p[k * 2 + 1] * s,
        b = -p[k * 2] * s + p[k * 2 + 1] * c;
      a0 = Math.min(a0, a);
      a1 = Math.max(a1, a);
      b0 = Math.min(b0, b);
      b1 = Math.max(b1, b);
    }
    const A = (a1 - a0) * (b1 - b0);
    if (!best || A < best.A) {
      const a = (a0 + a1) / 2,
        b = (b0 + b1) / 2;
      best = { A, c, s, x: a * c - b * s, z: a * s + b * c, hx: (a1 - a0) / 2, hz: (b1 - b0) / 2 };
    }
  }
  area = Math.abs(area) / 2;
  return best && { ...best, area, fill: area / Math.max(0.01, best.A) };
}
/* a flat roof over any footprint: cut off one ear after another */
export function cut(p) {
  const n = p.length / 2,
    left = Array.from({ length: n }, (_, i) => i),
    out = [];
  let turn = 0;
  for (let i = 0; i < n; i++) turn += p[i * 2] * p[((i + 1) % n) * 2 + 1] - p[((i + 1) % n) * 2] * p[i * 2 + 1];
  const S = Math.sign(turn) || 1,
    side = (a, b, c) => ((p[b * 2] - p[a * 2]) * (p[c * 2 + 1] - p[a * 2 + 1]) - (p[b * 2 + 1] - p[a * 2 + 1]) * (p[c * 2] - p[a * 2])) * S;
  for (let guard = 0; left.length > 3 && guard < 4000; guard++) {
    let done = false;
    for (let i = 0; i < left.length; i++) {
      const a = left[(i + left.length - 1) % left.length],
        b = left[i],
        c = left[(i + 1) % left.length];
      if (side(a, b, c) <= 1e-6) continue;
      if (left.some(q => q !== a && q !== b && q !== c && side(a, b, q) >= 0 && side(b, c, q) >= 0 && side(c, a, q) >= 0)) continue;
      out.push(a, b, c);
      left.splice(i, 1);
      done = true;
      break;
    }
    if (!done) left.splice(0, 1);
  }
  if (left.length === 3) out.push(...left);
  return out;
}

/* places: { key: { x, z, kind, board } } where you can stop for chai. marks, zones: see places.js, already in metres.
   block(i, j): what readBlock gave, or null */
export function createBuilder({ net, block, places = {}, marks = [], zones = [] }) {
  const { half, blocks } = net.map,
    side = (2 * half) / blocks,
    blockAt = (x, z) => block(Math.floor((x + half) / side), Math.floor((z + half) / side)),
    landAt = (x, z) => blockAt(x, z)?.land(x, z) ?? 0,
    kept = [...Object.values(places), ...marks.filter(m => m.clear)], // no house here
    bare = marks.filter(m => m.bare),
    /* no trees round a monument, nor in the view it has in front of it: [how far, half as wide] */
    open = (x, z) =>
      bare.some(m => {
        const dx = x - m.x,
          dz = z - m.z;
        if (Math.hypot(dx, dz) < m.bare) return true;
        if (!m.view) return false;
        const c = Math.cos(m.h),
          s = Math.sin(m.h),
          k = dz * c - dx * s;
        return k > 0 && k < m.view[0] && Math.abs(dx * c + dz * s) < m.view[1];
      }),
    /* a wall round a fort, as pieces of about twenty metres */
    ramparts = marks
      .filter(m => m.kind === 'rampart')
      .flatMap(m =>
        m.p.slice(1).flatMap((b, i) => {
          const a = m.p[i],
            L = Math.hypot(b[0] - a[0], b[1] - a[1]),
            n = Math.max(1, Math.round(L / 20)),
            h = Math.atan2(b[1] - a[1], b[0] - a[0]);
          return Array.from({ length: n }, (_, k) => ({
            x: a[0] + ((b[0] - a[0]) * (k + 0.5)) / n,
            z: a[1] + ((b[1] - a[1]) * (k + 0.5)) / n,
            h,
            L: L / n,
            high: m.high,
            tower: k === 0,
          }));
        }),
      ),
    ring = ramparts.reduce(
      (b, p) => [Math.min(b[0], p.x), Math.max(b[1], p.x), Math.min(b[2], p.z), Math.max(b[3], p.z)],
      [Infinity, -Infinity, Infinity, -Infinity],
    ),
    /* the map has that wall as houses too */
    onWall = ({ x, z, hx, hz, c, s }) => {
      const R = Math.hypot(hx, hz);
      if (x + R < ring[0] || x - R > ring[1] || z + R < ring[2] || z - R > ring[3]) return false;
      return ramparts.some(p => Math.abs((p.x - x) * c + (p.z - z) * s) < hx + 5 && Math.abs((p.z - z) * c - (p.x - x) * s) < hz + 5);
    };

  /* ---- buildings by place: which stand in a cell, and is there one here ---- */
  const known = new WeakMap(); // block -> its buildings by square of 30 metres
  const sorted = b => {
    let g = known.get(b);
    if (g) return g;
    known.set(b, (g = new Map()));
    b.buildings.forEach((q, i) => {
      q.box ??= boxOf(q.p);
      q.seed = i + q.p[0] * 0.13 + q.p[1] * 0.37;
      if (!q.box) return;
      const { x, z, c, s, hx, hz } = q.box,
        ex = Math.abs(c) * hx + Math.abs(s) * hz,
        ez = Math.abs(s) * hx + Math.abs(c) * hz;
      for (let i = Math.floor((x - ex) / 30); i <= Math.floor((x + ex) / 30); i++)
        for (let j = Math.floor((z - ez) / 30); j <= Math.floor((z + ez) / 30); j++) {
          const k = i * 4096 + j;
          (g.get(k) || g.set(k, []).get(k)).push(q);
        }
    });
    return g;
  };
  const standing = (x, z) => {
    const b = blockAt(x, z);
    return (b && sorted(b).get(Math.floor(x / 30) * 4096 + Math.floor(z / 30))) || [];
  };
  const built = (x, z, pad = 0, not = null) =>
    standing(x, z).some(q => {
      if (q === not || q.gone) return false;
      const { c, s, hx, hz } = q.box,
        dx = x - q.box.x,
        dz = z - q.box.z;
      return Math.abs(dx * c + dz * s) < hx + pad && Math.abs(-dx * s + dz * c) < hz + pad;
    });

  /* ---- roads as rails of points, no more than ten metres apart, with the way across at each ---- */
  const rails = new Map();
  const rail = r => {
    let l = rails.get(r.i);
    if (l) return l;
    const { p, y } = r,
      Q = [];
    for (let i = 0; i + 3 < p.length; i += 2) {
      const L = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]),
        n = Math.max(1, Math.ceil(L / 10));
      for (let k = 0; k < n; k++) {
        const f = k / n;
        Q.push([p[i] + (p[i + 2] - p[i]) * f, p[i + 1] + (p[i + 3] - p[i + 1]) * f, y ? y[i / 2] + (y[i / 2 + 1] - y[i / 2]) * f : 0]);
      }
    }
    Q.push([p[p.length - 2], p[p.length - 1], y ? y.at(-1) : 0]);
    let s = 0;
    l = Q.map((q, i) => {
      const a = Q[Math.max(0, i - 1)],
        b = Q[Math.min(Q.length - 1, i + 1)],
        L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      let nx = -(b[1] - a[1]) / L,
        nz = (b[0] - a[0]) / L;
      if (i) s += Math.hypot(q[0] - Q[i - 1][0], q[1] - Q[i - 1][1]);
      /* wider on a corner, or the road would be thinner there */
      if (i && i < Q.length - 1) {
        const M = Math.hypot(b[0] - q[0], b[1] - q[1]) || 1,
          k = Math.max(0.6, ((b[0] - q[0]) * nz - (b[1] - q[1]) * nx) / M);
        nx /= k;
        nz /= k;
      }
      return { x: q[0], z: q[1], y: q[2], nx, nz, s };
    });
    if (rails.size > 900) rails.clear();
    rails.set(r.i, l);
    return l;
  };
  /* a point s metres along a road, d metres to the right of its middle */
  const along = (l, s, d = 0) => {
    let i = 0;
    while (i < l.length - 2 && l[i + 1].s < s) i++;
    const a = l[i],
      b = l[i + 1],
      f = Math.max(0, Math.min(1, (s - a.s) / (b.s - a.s || 1))),
      h = Math.atan2(b.z - a.z, b.x - a.x);
    return { x: a.x + (b.x - a.x) * f - Math.sin(h) * d, z: a.z + (b.z - a.z) * f + Math.cos(h) * d, y: a.y + (b.y - a.y) * f, h };
  };
  /* is this spot on the tarmac of another road at the same height */
  /* tall: how far something standing here reaches up; it must not come through the bridge above either */
  const covered = (x, z, y = 0, not = null, pad = 0, tall = 1.6) => {
    let hit = false;
    net.each(x, z, (r, i, t, d, h) => {
      if (r !== not && d < r.w / 2 + pad && h - y > -1.6 && h - y < tall) hit = true;
    });
    return hit;
  };
  /* where the map lays a ramp over the edge of the road beside it, that road has to stay free */
  const over = (x, z, y, not) => {
    let hit = false;
    net.each(x, z, (r, i, t, d, h) => {
      if (r !== not && d < r.w / 2 - 0.5 && h < y && y - h < 4.2) hit = true;
    });
    return hit;
  };
  const roadsIn = (x0, z0, pad = 0) => {
    const out = new Set();
    for (let x = x0 - pad; x <= x0 + SIZE + pad; x += 50)
      for (let z = z0 - pad; z <= z0 + SIZE + pad; z += 50) net.each(x, z, r => out.add(r));
    return [...out].sort((a, b) => b.rank - a.rank || a.i - b.i);
  };

  /* ---- street lamps: worked out per cell, because those next door shine in here too ---- */
  const lampBook = new Map();
  function lampsOf(cx, cz) {
    const k = cx + ',' + cz;
    if (lampBook.has(k)) return lampBook.get(k);
    const x0 = cx * SIZE,
      z0 = cz * SIZE,
      out = [];
    for (const r of roadsIn(x0, z0)) {
      const inside = r.rank === 8 || r.rank === 7; // only where there are shops, as in the market
      const l = rail(r),
        gap = r.rank <= 4 ? 34 : inside ? 24 : 31,
        big = r.rank <= 4;
      for (let s = inside ? 9 : 14; s < l.at(-1).s - 6; s += gap) {
        const off = r.w / 2 + (kerbed(r) ? 0.62 : 0.85),
          p = along(l, s, -off);
        if (p.x < x0 || p.z < z0 || p.x >= x0 + SIZE || p.z >= z0 + SIZE) continue;
        if (inside && landAt(p.x, p.z) !== LAND.shops) continue;
        if (covered(p.x, p.z, p.y, r, 0.4, 10) || built(p.x, p.z, 0.5)) continue;
        const h = big ? 8.3 : 6.2,
          reach = big ? 1.95 : 1.2;
        out.push({
          x: p.x,
          z: p.z,
          y: p.y,
          h: p.h,
          high: h,
          reach,
          lx: p.x - Math.sin(p.h) * reach,
          lz: p.z + Math.cos(p.h) * reach,
          ly: p.y + h - 0.12,
          big,
          road: r,
        });
      }
    }
    if (lampBook.size > 400) lampBook.clear();
    lampBook.set(k, out);
    return out;
  }

  /* Everything in one cell. near: with all that is only seen from close by; otherwise the plain version for the distance */
  function* build(cx, cz, near) {
    const X = cx * SIZE,
      Z = cz * SIZE,
      road = new Flat(),
      paint = new Flat(),
      paving = new Flat(),
      earth = new Flat(),
      boards = new Flat(),
      walls = new Pile(),
      solid = new Solid(),
      shade = new Shade(),
      glow = [], // lamp heads: x, y, z, heading, size
      lamps = [], // x, y, z, glow, light: see glow.js
      wires = [],
      trees = { neem: [], fig: [], ashoka: [], shrub: [] },
      cars = [],
      bikes = [],
      props = [],
      hits = [];
    let high = 12,
      broad = 0;
    /* where the pictures of the ground and the road are counted from: whole pictures away, so that cells join up, and one
       place for the whole cell. Wrapped corner by corner, a kilometre of pictures would be pressed into one strip */
    const lap = (v, n) => Math.floor(v / n) * n,
      soilX = lap(X, 1000),
      soilZ = lap(Z, 1000),
      tarX = lap(X, 1275),
      tarZ = lap(Z, 1275);
    const inside = (x, z) => x >= X && z >= Z && x < X + SIZE && z < Z + SIZE,
      /* high and low: where it ends and begins, so that you can ride under a bridge and over a street */
      box = (x, z, h, hx, hz, kind, high, low = -1) => hits.push([x, z, h, hx, hz, high, kind, low]),
      ring = (x, z, r, kind, high, low = -1) => hits.push([x, z, r, high, kind, low]);
    const around = [];
    if (near) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) around.push(...lampsOf(cx + i, cz + j));
    const shine = (x, y, z, nx, ny, nz) => {
      let e = 0;
      for (const l of around) {
        const dx = l.lx - X - x,
          dz = l.lz - Z - z,
          flat = dx * dx + dz * dz;
        if (flat > 1100) continue;
        const dy = l.ly - y,
          d2 = flat + dy * dy;
        if (d2 > 1100) continue;
        const facing = nx === undefined ? 0.7 : Math.max(0, (dx * nx + dy * ny + dz * nz) / Math.sqrt(d2)) * 0.9 + 0.1;
        e += (facing * (l.big ? 30 : 20) * (1 - d2 / 1100) ** 2) / (26 + d2);
      }
      return e;
    };
    if (near) walls.lamp = shine;

    /* ---- the ground ---- */
    {
      const n = near ? 20 : 10,
        w = SIZE / n,
        rows = [];
      for (let j = 0; j <= n; j++) {
        const row = [];
        for (let i = 0; i <= n; i++) {
          const x = X + i * w,
            z = Z + j * w,
            c = GROUND[landAt(Math.min(X + SIZE - 0.1, x + 0.01), Math.min(Z + SIZE - 0.1, z + 0.01))] || GROUND[0],
            k = 0.88 + 0.24 * (Math.abs(Math.sin(x * 0.171 + z * 0.093) * 43.7) % 1);
          row.push([x - X, -0.05, z - Z, (x - soilX) / 5, (z - soilZ) / 5, 0, 0, c[0] * k, c[1] * k, c[2] * k]);
        }
        rows.push(row);
      }
      earth.band(rows, true);
    }

    /* ---- roads ---- */
    const mine = roadsIn(X, Z);
    for (const r of mine) {
      const l = rail(r),
        w = r.w / 2,
        up = 0.013 - r.rank * 0.0008;
      let run = [],
        s0 = 0;
      const flush = () => {
        if (run.length > 1) road.band(run);
        run = [];
      };
      for (let i = 0; i + 1 < l.length; i++) {
        const a = l[i],
          b = l[i + 1];
        if (!inside((a.x + b.x) / 2, (a.z + b.z) / 2)) {
          flush();
          continue;
        }
        if (!run.length) {
          s0 = lap(a.s, 960);
          run.push(across(a));
        }
        run.push(across(b));
        const y = Math.max(a.y, b.y);
        if (y > 0.3) flyover(r, a, b, w);
      }
      flush();
      function across(q) {
        const row = [];
        for (const e of [-1, 1]) {
          const x = q.x + q.nx * w * e,
            z = q.z + q.nz * w * e;
          row.push([x - X, q.y + up, z - Z, (x - tarX) / 1.7, (z - tarZ) / 1.7, e < 0 ? 0 : 1, (q.s - s0) / 24]);
        }
        return row;
      }
    }
    /* a bridge from the side: parapet, the edge of the deck, legs, or a bank of concrete where it comes down */
    function flyover(r, a, b, w) {
      for (const e of [-1, 1]) {
        const p = q => [q.x + q.nx * (w + 0.1) * e - X, q.z + q.nz * (w + 0.1) * e - Z],
          [ax, az] = p(a),
          [bx, bz] = p(b),
          mid = [(ax + bx) / 2 + X, (az + bz) / 2 + Z],
          y = (a.y + b.y) / 2,
          open = covered(mid[0], mid[1], y, r, 0.1),
          foot = y > 4.2 ? 1.3 : 99,
          lo = q => Math.max(-0.05, q.y - foot),
          hi = q => q.y + (open || q.y < 0.3 ? 0.02 : 0.9),
          A = [ax, lo(a), az],
          B = [bx, lo(b), bz],
          C = [bx, hi(b), bz],
          D = [ax, hi(a), az];
        e > 0 ? solid.face(A, B, C, D, GREY, 4) : solid.face(B, A, D, C, GREY, 4);
        if (!open) {
          /* its inner face */
          const q = 0.22 * e,
            P = [ax - a.nx * q, a.y, az - a.nz * q],
            Q = [bx - b.nx * q, b.y, bz - b.nz * q],
            R = [Q[0], hi(b), Q[2]],
            S = [P[0], hi(a), P[2]];
          e > 0 ? solid.face(Q, P, S, R, GREY, 4) : solid.face(P, Q, R, S, GREY, 4);
          e > 0 ? solid.face(D, C, R, S, GREY, 4) : solid.face(C, D, S, R, GREY, 4);
          if (near && !over(mid[0], mid[1], y, r))
            box(
              mid[0],
              mid[1],
              Math.atan2(b.z - a.z, b.x - a.x),
              Math.hypot(b.x - a.x, b.z - a.z) / 2 + 0.1,
              0.16,
              'the concrete barrier',
              y + 0.9,
              y - 1.2,
            );
        }
      }
      const y = (a.y + b.y) / 2;
      if (y > 4.2) {
        const c = (q, e) => [q.x + q.nx * w * e - X, q.y - 1.25, q.z + q.nz * w * e - Z];
        solid.face(c(a, -1), c(b, -1), c(b, 1), c(a, 1), [0.62, 0.61, 0.59], 4);
        if (Math.floor(a.s / 30) !== Math.floor(b.s / 30)) {
          const x = b.x,
            z = b.z;
          if (!covered(x, z, 0, null, 0.9)) {
            solid.post(x - X, -0.1, z - Z, 0.95, 0.9, b.y - 1.9, GREY, 12);
            solid.box(x - X, b.y - 2, z - Z, Math.atan2(b.z - a.z, b.x - a.x), 1.9, 0.75, Math.min(w * 1.7, 9), GREY, { under: true });
            if (near) ring(x, z, 1, 'a pillar of the flyover', b.y - 1.2);
          }
        }
      }
    }
    /* where roads meet, the corner between their ends is filled */
    for (const r of mine) {
      const l = rail(r);
      for (const q of [l[0], l.at(-1)]) {
        if (!inside(q.x, q.z)) continue;
        const w = r.w / 2,
          rows = [];
        for (let i = 0; i <= 5; i++) {
          const a = (i / 5) * Math.PI,
            x0 = q.x + Math.cos(a) * w,
            z0 = q.z + Math.sin(a) * w,
            x1 = q.x + Math.cos(-a) * w,
            z1 = q.z + Math.sin(-a) * w,
            y = q.y + 0.013 - r.rank * 0.0008 - 0.0004;
          rows.push([
            [x1 - X, y, z1 - Z, (x1 - tarX) / 1.7, (z1 - tarZ) / 1.7, 0.4, (q.s % 960) / 24],
            [x0 - X, y, z0 - Z, (x0 - tarX) / 1.7, (z0 - tarZ) / 1.7, 0.6, (q.s % 960) / 24],
          ]);
        }
        road.band(rows, true);
      }
    }
    yield;

    for (const r of mine) verge(r);
    yield;
    if (near) {
      for (const r of mine) edges(r);
      yield;
      for (const r of mine) beside(r);
      yield;
    }
    /* trees along a road. The same ones near and far, so none jumps as you come closer */
    function verge(r) {
      const l = rail(r),
        w = r.w / 2,
        L = l.at(-1).s,
        d = dice(r.i + 0.25),
        kerb = kerbed(r) && !fast(r),
        lane = r.rank >= 5 && r.rank <= 7,
        gap = kerb ? 12 : lane ? 19 : 0;
      if (!gap) return;
      for (const e of [-1, 1])
        for (let s = 6 + d() * gap; s < L - 5; s += gap * (0.7 + d() * 0.6)) {
          const q = along(l, s, e * (w + (kerb ? (r.one && e > 0 ? 2.2 : 1.7) : 1.15 + d() * 0.4))),
            k = 0.62 + d() * (kerb ? 0.55 : 0.4),
            kind = pick(d, ['neem', 'neem', 'fig', 'ashoka']),
            keep = d(),
            turn = d() * 6;
          if (keep > (kerb ? 0.72 : 0.4) || q.y > 0.3 || !inside(q.x, q.z) || landAt(q.x, q.z) === LAND.shops || open(q.x, q.z)) continue;
          if (covered(q.x, q.z, q.y, r, 0.5) || covered(q.x, q.z, q.y, r, 1.5, 12) || built(q.x, q.z, 0.9)) continue;
          const y0 = kerb ? KERB : 0;
          trees[kind].push([q.x - X, q.y + y0 - 0.05, q.z - Z, turn, kind === 'fig' && lane ? k * 0.75 : k]);
          if (!near) continue;
          ring(q.x, q.z, 0.22 * k + 0.05, 'a tree', 5);
          shade.round(q.x - X, q.y + y0 + 0.012, q.z - Z, 0, 0.95 * k, 0.95 * k, 0, 0.6);
        }
    }
    /* paint, kerbs, footpaths */
    function edges(r) {
      const l = rail(r),
        w = r.w / 2,
        L = l.at(-1).s,
        up = 0.021;
      const line = (d, from, to, wd = 0.12) => {
        const a = along(l, from, d),
          b = along(l, to, d);
        if (!inside(a.x, a.z) || covered(a.x, a.z, a.y, r) || covered(b.x, b.z, b.y, r)) return;
        const row = (q, v) => {
          const nx = (-Math.sin(q.h) * wd) / 2,
            nz = (Math.cos(q.h) * wd) / 2;
          return [
            [q.x - nx - X, q.y + up, q.z - nz - Z, 0, v],
            [q.x + nx - X, q.y + up, q.z + nz - Z, wd / 0.9, v],
          ];
        };
        paint.band([row(a, from / 0.9), row(b, to / 0.9)]);
      };
      if (r.rank <= 5 || (r.rank >= 9 && r.rank <= 13)) {
        if (r.one) {
          const lanes = Math.max(1, Math.round(r.w / 3.5));
          for (let k = 1; k < lanes; k++) for (let s = 4; s < L - 4; s += 9) line(-w + (r.w * k) / lanes, s, s + 3);
          for (let s = 0; s < L - 6; s += 6) for (const e of [-1, 1]) line(e * (w - 0.28), s, s + 6.1, 0.13);
        } else for (let s = 3; s < L - 3; s += 6) line(0, s, s + 2.4, 0.11);
      }
      for (const e of [-1, 1]) {
        const step = 2;
        for (let s = 0; s < L; s += step) {
          const a = along(l, s, e * w),
            b = along(l, Math.min(L, s + step), e * w),
            mx = (a.x + b.x) / 2,
            mz = (a.z + b.z) / 2;
          if (!inside(mx, mz) || a.y > 0.3) continue;
          if (covered(a.x, a.z, a.y, r, -0.12) || covered(b.x, b.z, b.y, r, -0.12)) continue;
          const P = (q, o, y) => [q.x - Math.sin(q.h) * o * e - X, q.y + y, q.z + Math.cos(q.h) * o * e - Z];
          if (kerbed(r) && !fast(r)) {
            const c = Math.floor(s / step) % 2 ? YELLOW : BLACK,
              f = (o1, y1, o2, y2, col) =>
                e > 0
                  ? solid.face(P(b, o1, y1), P(a, o1, y1), P(a, o2, y2), P(b, o2, y2), col, 1.5)
                  : solid.face(P(a, o1, y1), P(b, o1, y1), P(b, o2, y2), P(a, o2, y2), col, 1.5);
            f(0, -0.05, 0, KERB, c);
            f(0, KERB, 0.16, KERB, c);
            /* the footpath, or on the far side of a one-way road the strip between the two directions */
            const far = r.one && e > 0 ? 0.5 : 2.3,
              g = along(l, s + 1, e * (w + far));
            if (!covered(g.x, g.z, g.y, r, 0.1)) {
              const row = q =>
                [0.16, far].map((o, i) => {
                  const v = P(q, o, KERB);
                  return [...v, o / 1.3, (e * (q === a ? s : s + step)) / 1.3, 0, 0, ...(i ? [0.56, 0.54, 0.51] : [0.8, 0.79, 0.77])];
                });
              paving.band([row(a), row(b)], e < 0);
              f(far, KERB, far, -0.06, [0.6, 0.57, 0.52]);
            }
          } else if (fast(r)) {
            /* a barrier of steel along the expressway */
            const T_ = o => [P(a, o, 0.45), P(b, o, 0.45), P(b, o, 0.76), P(a, o, 0.76)],
              q = T_(0.5);
            solid.face(q[0], q[1], q[2], q[3], [0.62, 0.64, 0.65], 3);
            solid.face(q[1], q[0], q[3], q[2], [0.5, 0.52, 0.53], 3);
            if (Math.floor(s / step) % 2) solid.box(...P(a, 0.6, -0.05), a.h, 0.1, 0.82, 0.12, STEEL);
            if (Math.floor(s / step) % 4 === 0)
              box(mx - Math.sin(a.h) * 0.5 * e, mz + Math.cos(a.h) * 0.5 * e, a.h, 4, 0.12, 'the crash barrier', a.y + 0.8, a.y - 1);
          } else if (r.rank <= 7) {
            /* a flush strip of concrete, broken here and there */
            const k = 0.5 + 0.12 * (Math.abs(Math.sin(s * 3.1 + r.i) * 91) % 1),
              row = q => [0, 0.42].map(o => [...P(q, o, 0.006), o / 1.3, (q === a ? s : s + step) / 1.3, 0, 0, k, k * 0.97, k * 0.92]);
            paving.band([row(a), row(b)], e < 0);
          }
        }
      }
    }
    /* lamps, poles, trees and cars along a road */
    function beside(r) {
      const l = rail(r),
        w = r.w / 2,
        L = l.at(-1).s,
        d = dice(r.i + 0.5),
        kerb = kerbed(r) && !fast(r),
        lane = r.rank >= 5 && r.rank <= 7;
      const free = (q, pad = 0.5, wall = 0.4) => inside(q.x, q.z) && !covered(q.x, q.z, q.y, r, pad) && !built(q.x, q.z, wall);
      /* bushes between the two directions */
      if (kerb && r.one)
        for (let s = 3; s < L - 3; s += 3.6) {
          const q = along(l, s, w + 1.4 + (d() - 0.5) * 0.6),
            k = 0.6 + d() * 0.6,
            other = along(l, s, w + 3.4);
          if (q.y > 0.3 || !free(q, 0.5) || !covered(along(l, s, w + 8).x, along(l, s, w + 8).z, q.y, r, 4)) continue;
          if (d() > 0.86 && !covered(other.x, other.z, q.y, r)) trees.ashoka.push([q.x - X, 0.05, q.z - Z, d() * 6, 0.45 + d() * 0.2]);
          else trees.shrub.push([q.x - X, 0.05, q.z - Z, d() * 6, k]);
          const ends = [-3.7, 3.7].map(v => along(l, s + v, w + 0.35));
          if (Math.round(s / 3.6) % 2 && !ends.some(v => covered(v.x, v.z, v.y, r, 0.4)))
            box(along(l, s, w + 0.35).x, along(l, s, w + 0.35).z, q.h, 3.7, 0.3, 'the divider', 0.4);
        }
      /* poles with far too many wires */
      if (lane && r.rank < 7) {
        const spots = [];
        for (let s = 9; s < L - 4; s += 32) {
          const q = along(l, s, w + 1.05);
          spots.push(covered(q.x, q.z, q.y, r, 0.4, 10) || built(q.x, q.z, 0.3) ? null : q);
        }
        spots.forEach((q, i) => {
          if (!q || !inside(q.x, q.z)) return;
          solid.post(q.x - X, -0.1, q.z - Z, 0.13, 0.085, 7.6, [0.62, 0.6, 0.56], 7);
          solid.box(q.x - X, 7.02, q.z - Z, q.h, 0.08, 0.08, 1.5, [0.33, 0.34, 0.35]);
          solid.box(q.x - X, 6.52, q.z - Z, q.h, 0.08, 0.08, 1.1, [0.33, 0.34, 0.35]);
          ring(q.x, q.z, 0.15, 'a power pole', 7);
          shade.round(q.x - X, 0.012, q.z - Z, 0, 0.42, 0.42, 0, 0.5);
          const b = spots[i + 1];
          if (!b) return;
          for (let k = 0; k < 6; k++) {
            const y = 7.1 - (k > 3 ? 0.52 : 0) - (k === 5 ? 0.45 : 0),
              z = [-0.65, -0.25, 0.25, 0.65, -0.4, 0.4][k],
              sag = 0.45 + d() * 0.7;
            let last = null;
            for (let j = 0; j <= 6; j++) {
              const f = j / 6,
                h = q.h,
                v = [
                  q.x + (b.x - q.x) * f - Math.sin(h) * z - X,
                  y - Math.sin(f * Math.PI) * sag,
                  q.z + (b.z - q.z) * f + Math.cos(h) * z - Z,
                ];
              if (last) wires.push(...last, ...v);
              last = v;
            }
          }
        });
      }
      /* cars: along the lanes, and in rows where there are shops */
      const shops = q => landAt(q.x, q.z) === LAND.shops,
        /* on the inside of a sharp bend a car would stand across the lane */
        bent = (m, s, free) =>
          [-7.5, -5, -2.5, 2.5, 5, 7.5].some(v => Math.hypot(along(l, s + v, 0).x - m.x, along(l, s + v, 0).z - m.z) < free);
      if (lane || r.rank === 8)
        for (const e of [-1, 1]) {
          let busy = -9;
          for (let s = 5; s < L - 5; s += 2.7) {
            const q = along(l, s, e * w);
            if (shops(q) && r.rank >= 7) {
              /* nose in, with painted bays */
              const m = along(l, s, e * (w + 2.75)),
                f = along(l, s, e * (w + 4.9)),
                ok =
                  inside(m.x, m.z) &&
                  [m, f, along(l, s, e * (w + 1))].every(v => !covered(v.x, v.z, v.y, r, 1.1) && !built(v.x, v.z, 1.3) && shops(v));
              if (!ok || bent(m, s, w + 2.3)) continue;
              for (const t of [-1.35, 1.35]) {
                const a = along(l, s + t, e * (w + 0.3)),
                  c = along(l, s + t, e * (w + 5)),
                  nx = Math.cos(a.h) * 0.05,
                  nz = Math.sin(a.h) * 0.05;
                paint.band(
                  [
                    [
                      [a.x - nx - X, 0.012, a.z - nz - Z, 0, 0],
                      [a.x + nx - X, 0.012, a.z + nz - Z, 0.11, 0],
                    ],
                    [
                      [c.x - nx - X, 0.012, c.z - nz - Z, 0, 5],
                      [c.x + nx - X, 0.012, c.z + nz - Z, 0.11, 5],
                    ],
                  ],
                  e > 0,
                );
              }
              const k = d();
              if (k < 0.62) {
                const h = m.h + (e * Math.PI) / 2 + (d() > 0.75 ? Math.PI : 0) + (d() - 0.5) * 0.07;
                cars.push([m.x - X, 0, m.z - Z, h, d()]);
                box(m.x, m.z, h, 1.95, 0.86, 'a parked car', 1.45);
                shade.round(m.x - X, 0.016, m.z - Z, h, 2.7, 1.45, 0, 1);
              } else if (k < 0.8)
                for (let i = 0; i < 3; i++) {
                  const v = along(l, s - 0.9 + i * 0.9, e * (w + 1.6));
                  bikes.push([v.x - X, 0, v.z - Z, v.h + (e * Math.PI) / 2 + 0.25, d()]);
                  if (i === 1) box(v.x, v.z, v.h, 1.3, 0.9, 'a row of parked scooters', 1.1);
                }
              continue;
            }
            if (!lane || s - busy < 5.4) continue;
            if (d() > 0.17) continue;
            /* right off the road where there is room, half on it where there is not */
            let m = along(l, s, e * (w + 0.95));
            if (built(m.x, m.z, 1.05)) m = along(l, s, e * (w + 0.35));
            if (!inside(m.x, m.z) || covered(m.x, m.z, m.y, r, 3) || built(m.x, m.z, 1.1)) continue;
            if (trees.neem.concat(trees.fig, trees.ashoka).some(t => Math.hypot(t[0] + X - m.x, t[2] + Z - m.z) < 3)) continue;
            if (bent(m, s, w + 0.1)) continue;
            busy = s;
            const h = m.h + (e > 0 ? Math.PI : 0) + (d() - 0.5) * 0.08;
            cars.push([m.x - X, 0, m.z - Z, h, d()]);
            box(m.x, m.z, h, 1.9, 0.84, 'a parked car', 1.45);
            shade.round(m.x - X, 0.016, m.z - Z, h, 2.7, 1.45, 0, 1);
          }
        }
      /* iron lids and drain covers */
      if (r.rank <= 6 && !fast(r))
        for (let s = 11 + d() * 20; s < L - 8; s += 38 + d() * 20) {
          const q = along(l, s, (d() - 0.5) * w);
          if (q.y > 0.3 || !inside(q.x, q.z)) continue;
          solid.post(q.x - X, 0.004, q.z - Z, 0.34, 0.33, 0.014, [0.26, 0.25, 0.23], 12, true);
        }
    }

    /* ---- lamps ---- */
    if (near)
      for (const p of lampsOf(cx, cz)) {
        const c = [0.5, 0.52, 0.53];
        solid.post(p.x - X, p.y - 0.05, p.z - Z, p.big ? 0.11 : 0.08, 0.055, p.high, c, 7);
        const mx = p.x - (Math.sin(p.h) * p.reach) / 2,
          mz = p.z + (Math.cos(p.h) * p.reach) / 2;
        solid.box(mx - X, p.y + p.high - 0.06, mz - Z, p.h, 0.07, 0.07, p.reach, c);
        glow.push(p.lx - X, p.ly, p.lz - Z, p.h);
        lamps.push([p.lx, p.ly, p.lz, p.big ? 1.5 : 1.1, 1]);
        ring(p.x, p.z, 0.12, 'a lamp post', p.y + 8, p.y - 1);
        const o = p.big ? 3.4 : 2.2;
        shade.round(p.x - Math.sin(p.h) * o - X, p.y + 0.03, p.z + Math.cos(p.h) * o - Z, p.h, p.big ? 11.5 : 9, p.big ? 8 : 6, 0.26);
        shade.round(p.x - X, p.y + (kerbed(p.road) ? 0.155 : 0.012), p.z - Z, 0, 0.36, 0.36, 0, 0.5);
      }

    /* ---- buildings ---- */
    const b = blockAt(X + SIZE / 2, Z + SIZE / 2),
      seen = new Set();
    if (b) {
      let n = 0;
      for (let x = X + 1; x < X + SIZE; x += 30)
        for (let z = Z + 1; z < Z + SIZE; z += 30)
          for (const q of standing(x, z)) {
            if (seen.has(q) || !inside(q.box.x, q.box.z)) continue;
            seen.add(q);
            const spot = kept.find(
              p => Math.hypot(p.x - q.box.x, p.z - q.box.z) < Math.max(p.clear, Math.hypot(q.box.hx, q.box.hz) * 0.8 + 3),
            );
            if (spot || onWall(q.box)) {
              q.gone = true;
              continue;
            }
            building(q);
            if (++n % (near ? 5 : 40) === 0) yield;
          }
    }

    /* which side of a box looks at the nearest road, and how far that is */
    function faceOf(q) {
      const { x, z, c, s, hx, hz } = q.box;
      let best = null;
      for (const [nx, nz, d, w] of [
        [-s, c, hz, hx],
        [s, -c, hz, hx],
        [c, s, hx, hz],
        [-c, -s, hx, hz],
      ]) {
        let far = 26;
        for (let o = 0.6; o < 26; o += o < 8 ? 1 : 2.5) {
          const px = x + nx * (d + o),
            pz = z + nz * (d + o);
          if (covered(px, pz, 0, null, 0)) {
            far = o;
            break;
          }
          if (o > 1.6 && built(px, pz, 0, q)) {
            far = 40;
            break;
          }
        }
        if (!best || far < best.far - 0.4) best = { nx, nz, d, w, far };
      }
      return best;
    }
    function building(q) {
      const { box: o, type } = q,
        r = dice(q.seed),
        zone = zones.find(a => Math.hypot(a.x - o.x, a.z - o.z) < a.r && o.area > 150),
        shopZone = zone?.kind === 'shop' || landAt(o.x, o.z) === LAND.shops,
        f = faceOf(q),
        /* front left corner seen from the road, and the way to the right */
        u = [f.nz, 0, -f.nx],
        W = f.w * 2,
        D = (f.d === o.hx ? o.hx : o.hz) * 2,
        p0 = [o.x + f.nx * f.d - u[0] * f.w - X, 0, o.z + f.nz * f.d - u[2] * f.w - Z],
        square = o.fill > 0.8;
      let floors = Math.max(1, Math.round(q.h / FLOOR));
      /* heights in the map are guesses. A market of the housing board has three or four floors */
      if (zone) floors = zone.floors;
      else if (shopZone && o.area < 1800) floors = Math.min(floors, 3 + Math.round(r()));
      const kind =
        zone?.kind === 'stone'
          ? 'stone' // a ministry
          : type === 3
            ? 'shed'
            : shopZone && floors <= 5
              ? 'shop'
              : type === 1
                ? 'flats'
                : type === 2
                  ? 'office'
                  : type === 4
                    ? 'hall'
                    : o.area < 38
                      ? 'hut'
                      : 'house';
      const tint = zone ? zone.tint : pick(r, TINTS).map(c => c * (0.92 + r() * 0.12)),
        tall = floors * FLOOR + (kind === 'house' && floors > 3 ? 0 : 0.4);
      high = Math.max(high, floors * 3.7 + 4);
      if (!near) return plain(q, kind, tint, floors, r);
      if (square)
        box(o.x, o.z, Math.atan2(o.s, o.c), o.hx, o.hz, { shop: 'a shop', house: 'a house', hut: 'a hut' }[kind] || 'a building', tall);
      else
        for (const e of sides(q.p))
          box((e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2, Math.atan2(e.b[1] - e.a[1], e.b[0] - e.a[0]), e.L / 2, 0.2, 'a building', tall);
      if (kind === 'house' && square && W > 4.5 && D > 4.5) house(q, p0, u, W, D, Math.min(5, floors), tint, r, f);
      else blockOf(q, kind, tint, floors, r, square ? { p0, u, W, D } : null);
    }
    /* the sides of a footprint, each with its way out */
    function sides(p) {
      const out = [];
      for (let i = 0, n = p.length; i < n; i += 2) {
        const a = [p[i], p[i + 1]],
          b2 = [p[(i + 2) % n], p[(i + 3) % n]],
          L = Math.hypot(b2[0] - a[0], b2[1] - a[1]);
        if (L > 0.4) out.push({ a, b: b2, L, nx: (b2[1] - a[1]) / L, nz: -(b2[0] - a[0]) / L });
      }
      return out;
    }
    function roofOf(p, y, col) {
      const k = walls.P.length / 3,
        ids = cut(p),
        R = [0.23, 0.35, 0.1, 0.16];
      for (let i = 0; i < p.length; i += 2) {
        walls.P.push(p[i] - X, y, p[i + 1] - Z);
        walls.N.push(0, 1, 0);
        walls.U.push(R[0] + R[2] * (Math.abs(p[i] * 0.05) % 1), R[1] + R[3] * (Math.abs(p[i + 1] * 0.05) % 1));
        walls.C.push(...col);
        walls.A.push(0, 0, 6, 0);
      }
      for (let i = 0; i < ids.length; i += 3) walls.I.push(k + ids[i], k + ids[i + 2], k + ids[i + 1]);
    }
    /* from far away a building is its outline with a whole front on each side */
    function plain(q, kind, tint, floors, r) {
      const tile = {
          house: pick(r, ['farA', 'farB']),
          flats: 'farD',
          office: pick(r, ['farE', 'farF']),
          shop: 'farG',
          hall: 'farH',
          stone: 'farH',
          shed: 'farC',
          hut: 'farC',
        }[kind],
        fh = kind === 'office' ? 3.7 : FLOOR,
        list = sides(q.box.fill > 0.8 ? corners(q.box) : q.p);
      list.forEach((e, i) => {
        const u = [-(e.b[0] - e.a[0]) / e.L, 0, -(e.b[1] - e.a[1]) / e.L],
          t = kind === 'house' && i % 2 ? 'farC' : tile,
          nw = Math.max(1, Math.ceil(e.L / 15)),
          w = e.L / nw,
          cw = Math.min(1, Math.max(1, Math.round(w / 3.3)) / 4);
        for (let k = 0; k < nw; k++)
          for (let f0 = 0; f0 < floors; f0 += 4) {
            const fl = Math.min(4, floors - f0);
            walls.quad(
              [e.b[0] + u[0] * w * k - X, f0 * fh, e.b[1] + u[2] * w * k - Z],
              u,
              UP,
              w,
              fl * fh,
              f0 && t === 'farG' ? 'farH' : t,
              tint,
              {
                crop: [0, 0, cw, fl / 4],
                lit: 0.55,
                gloss: kind === 'office' ? 1 : 0,
              },
            );
          }
      });
      roofOf(q.box.fill > 0.8 ? corners(q.box) : q.p, floors * fh, [0.75, 0.73, 0.7]);
    }
    function corners({ x, z, c, s, hx, hz }) {
      return [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].flatMap(([i, j]) => [x + c * hx * i - s * hz * j, z + s * hx * i + c * hz * j]);
    }
    /* what every roof here has: a tank or two on a stand */
    function roofTop(x, z, y, h, d) {
      for (let i = 0; i < 1 + (d() > 0.5); i++) {
        const a = x + Math.cos(h) * i * 1.6,
          b2 = z + Math.sin(h) * i * 1.6,
          c = d() > 0.3 ? [0.1, 0.1, 0.11] : [0.88, 0.89, 0.87];
        solid.box(a, y, b2, h, 1.2, 0.9, 1.2, [0.62, 0.6, 0.56]);
        solid.post(a, y + 0.9, b2, 0.58, 0.55, 1.15, c, 9);
        solid.post(a, y + 2.05, b2, 0.55, 0.2, 0.24, c, 9, true);
      }
    }
    /* a builder floor: balconies to the street, windows to the sides, a wall with a gate in front */
    function house(q, o, u, W, D, F, tint, r, face) {
      const n = [-u[2], 0, u[0]],
        back = [u[2], 0, -u[0]],
        m = [-u[0], 0, -u[2]],
        at = (x, y, z) => [o[0] + u[0] * x + n[0] * z, o[1] + y, o[2] + u[2] * x + n[2] * z],
        stilt = F >= 4 && W > 7 && r() > 0.35,
        base = stilt ? 2.6 : 0,
        win = pick(r, ['winA', 'winB', 'winC']),
        door = r() > 0.5 ? 'doorA' : 'doorB',
        rail = r() > 0.55 ? 'railG' : 'railB',
        clad = pick(r, ['stone', 'wood', 'brick', 'stone', 'plasterA']),
        cladC = clad === 'plasterA' ? tint.map(c => c * 0.78) : [1.05, 1.02, 1],
        bays = Math.max(1, Math.round(W / 3.3)),
        bw = W / bays,
        dark = Math.floor(r() * 3),
        H = base + F * FLOOR - (stilt ? 0.3 : 0),
        FH = (H - base) / F;
      if (stilt) {
        walls.quad(at(0, 0, -Math.min(D * 0.5, 5)), u, UP, W, base, 'plasterB', [0.32, 0.31, 0.3]);
        for (let i = 0; i <= bays; i++)
          walls.box(at(Math.min(W - 0.4, i * bw), 0, -0.05), u, 0.4, base, 0.4, 'concrete', [0.95, 0.93, 0.9], { top: false, back: false });
        walls.quad(at(0, base, 0), u, back, W, Math.min(D, 6), 'concrete', [0.35, 0.34, 0.33]);
      }
      const split = bays > 1 ? 1 + Math.floor(r() * (bays - 1)) : 1,
        flip = r() > 0.5,
        isDoor = i => (flip ? i >= split : i < split);
      for (let f = 0; f < F; f++) {
        const y = base + f * FH,
          home = r();
        for (let i = 0; i < bays; i++) {
          const bal = isDoor(i) && (f > 0 || !stilt);
          walls.quad(at(i * bw, y, 0), u, UP, bw, FH, bal ? door : win, tint, {
            lit: home > 0.45 && r() > 0.25 ? 0.6 + r() * 0.6 : 0.03,
            flip: r() > 0.5,
          });
          if (!bal && r() > 0.5)
            walls.box(at(i * bw + (r() > 0.5 ? 0.02 : bw - 0.87), y + 0.25, 0.34), u, 0.85, 0.58, 0.32, 'plasterA', [1, 1, 1], {
              front: 'ac',
              back: false,
            });
        }
        /* the balcony stands out from the wall */
        const a = flip ? split * bw : 0,
          w = (flip ? bays - split : split) * bw,
          out = Math.min(1.25, Math.max(0.6, face.far - 1.4));
        if (f > 0 || stilt) {
          walls.box(at(a + 0.05, y - 0.15, out), u, w - 0.1, 0.16, out, 'concrete', [1.1, 1.08, 1.04], { under: true, back: false });
          const k = Math.max(1, Math.round(w / 2.2));
          for (let i = 0; i < k; i++) walls.quad(at(a + 0.05 + ((w - 0.1) / k) * i, y, out - 0.04), u, UP, (w - 0.1) / k, 1.02, rail);
          walls.quad(at(a + w - 0.07, y, out - 0.04), back, UP, out, 1.02, rail, undefined, { crop: [0, 0, 0.6, 1] });
          walls.quad(at(a + 0.07, y, 0), n, UP, out, 1.02, rail, undefined, { crop: [0, 0, 0.6, 1] });
        }
      }
      /* a strip of stone or wood from top to bottom breaks up the front */
      if (bays > 1 && dark) {
        const x = split * bw * (flip ? 1 : 1) - 0.45;
        walls.box(at(flip ? split * bw - 0.45 : x, base, 0.08), u, 0.9, H - base + 0.5, 0.08, clad, cladC, { back: false });
      }
      /* sides and back */
      const sb = Math.max(1, Math.round(D / 3.6)),
        sw = D / sb;
      for (const [p, d] of [
        [at(W, 0, 0), back],
        [at(0, 0, -D), n],
      ])
        for (let f = 0; f < F; f++) {
          const y = base + f * FH;
          for (let i = 0; i < sb; i++) {
            const w = (i + dark) % 2 === 0,
              q = [p[0] + d[0] * sw * i, y, p[2] + d[2] * sw * i];
            if (w) walls.quad(q, d, UP, sw, FH, win, tint, { lit: r() > 0.62 ? 0.7 : 0.02 });
            else walls.wall(q, d, UP, sw, FH, 'plasterB', tint, r);
          }
        }
      for (const [p, d] of [
        [at(W, 0, 0), back],
        [at(0, 0, -D), n],
      ])
        if (base) walls.wall(p, d, UP, D, base, 'plasterB', tint, r);
      for (let f = 0; f < F; f++)
        for (let i = 0; i < bays; i++) {
          const q = at(W - i * bw, base + f * FH, -D);
          if ((i + dark) % 2) walls.quad(q, m, UP, bw, FH, win, tint, { lit: r() > 0.6 ? 0.7 : 0.02 });
          else walls.wall(q, m, UP, bw, FH, 'plasterB', tint, r);
        }
      /* roof, parapet, stair room */
      walls.quad(at(0, H, 0), u, back, W, D, 'concrete', [0.8, 0.78, 0.75]);
      for (const [p, d, L] of [
        [at(0, H, 0), u, W],
        [at(W, H, 0), back, D],
        [at(0, H, -D), n, D],
        [at(W, H, -D), m, W],
      ]) {
        walls.wall(p, d, UP, L, 0.9, 'plasterA', tint, r);
        const e = [p[0] + d[0] * L, p[1], p[2] + d[2] * L];
        walls.quad(
          e,
          [-d[0], 0, -d[2]],
          UP,
          L,
          0.9,
          'plasterB',
          tint.map(c => c * 0.9),
        );
      }
      if (W > 6 && D > 7) walls.box(at(W * 0.55, H, -D * 0.45), u, Math.min(3, W * 0.4), 2.4, 2.8, 'plasterB', tint);
      const t = at(W * 0.22, 0, -D * 0.6);
      roofTop(t[0], t[2], H, Math.atan2(u[2], u[0]), r);
      const A = at(0, 0, 0),
        B = at(W, 0, 0);
      shade.edge([A[0], A[2]], [B[0], B[2]], [n[0], n[2]], 1.5, 0.004, 0.6);
      /* in front: a low wall with a gate, a metre and a half from the road */
      const gapTo = face.far - 1.75;
      if (gapTo > 0.9 && face.far < 14) {
        const h = 1.25 + r() * 0.5,
          tile = r() > 0.6 ? 'stone' : 'plasterB',
          col = pick(r, TINTS),
          g = Math.min(3.4, W * 0.5),
          gx = r() > 0.5 ? 0.25 : W - g - 0.25,
          z = gapTo,
          /* the road may run at an angle: look along all of it, sides included */
          free = (x, y) => {
            const v = at(x, 0, y);
            return !covered(v[0] + X, v[2] + Z, 0, null, 0.5) && !built(v[0] + X, v[2] + Z, 0.1, q);
          },
          many = Math.ceil(W / 1.5),
          clear =
            Array.from({ length: many + 1 }, (_, i) => (W * i) / many).every(x => free(x, z)) &&
            [0.3, 0.7].every(f => free(0, z * f) && free(W, z * f));
        if (clear) {
          for (const [a, w] of [
            [0, gx],
            [gx + g, W - gx - g],
          ])
            if (w > 0.15) {
              walls.box(at(a, 0, z), u, w, h, 0.18, tile, col);
              const c = at(a + w / 2, 0, z - 0.09);
              box(c[0] + X, c[2] + Z, Math.atan2(u[2], u[0]), w / 2, 0.14, 'a boundary wall', h);
              const p = at(a, 0, z),
                q = at(a + w, 0, z);
              shade.edge([p[0], p[2]], [q[0], q[2]], [n[0], n[2]], 0.6, 0.004, 0.5);
            }
          walls.quad(at(gx, 0, z - 0.08), u, UP, g, h + 0.35, r() > 0.5 ? 'gateA' : 'gateB');
          const c = at(gx + g / 2, 0, z - 0.09);
          box(c[0] + X, c[2] + Z, Math.atan2(u[2], u[0]), g / 2, 0.1, 'a gate', h);
          /* the walls to the neighbours */
          for (const x of [0, W]) {
            walls.quad(at(x, 0, z), back, UP, z, h, tile, col, { crop: [0, 0, 1, 0.45] });
            walls.quad(at(x, 0, 0), n, UP, z, h, tile, col, { crop: [0, 0, 1, 0.45] });
          }
          /* concrete poured to get the car in */
          const R = at(gx + 0.1, 0.012, z + 0.02),
            S = at(gx + g - 0.1, 0.012, z + 0.02),
            T = at(gx + g + 0.3, 0.008, face.far - 0.02),
            V = at(gx - 0.3, 0.008, face.far - 0.02);
          solid.face(V, T, S, R, [0.56, 0.54, 0.5], 2);
          if (gapTo > 3.4 && W > 7 && r() > 0.55) {
            const q = at(W / 2 + (r() - 0.5) * 2, 0, gapTo / 2);
            trees[r() > 0.5 ? 'ashoka' : 'neem'].push([q[0], 0, q[2], r() * 6, 0.4 + r() * 0.2]);
          }
        }
      }
    }
    /* anything else: bays repeated up and along every side of the footprint */
    function blockOf(q, kind, tint, floors, r, sq) {
      const p = sq ? corners(q.box) : q.p,
        fh = kind === 'office' ? 3.7 : FLOOR,
        glass = r() > 0.4 ? 'glassA' : 'glassB',
        flat = r() > 0.5 ? 'flatA' : 'flatB',
        win = pick(r, ['winA', 'winB', 'winC']),
        col = kind === 'office' ? [0.9 + r() * 0.2, 0.95 + r() * 0.1, 1] : tint,
        H = floors * fh,
        a = Math.atan2(q.box.s, q.box.c);
      const base = Math.floor(r() * 7);
      sides(p).forEach((e, si) => {
        const u = [-(e.b[0] - e.a[0]) / e.L, 0, -(e.b[1] - e.a[1]) / e.L],
          n = [e.nx, 0, e.nz],
          bw0 = kind === 'shop' ? 3.6 : kind === 'house' || kind === 'hut' ? 3.4 : 3.1,
          N = Math.max(1, Math.round(e.L / bw0)),
          bw = e.L / N,
          at = (x, y, z = 0) => [e.b[0] + u[0] * x + n[0] * z - X, y, e.b[1] + u[2] * x + n[2] * z - Z],
          /* is there room to stand in front of it */
          mid = [(e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2],
          open = !built(mid[0] + n[0] * 3, mid[1] + n[2] * 3, 0, q) && !built(mid[0] + n[0] * 6, mid[1] + n[2] * 6, 0, q),
          trade = kind === 'shop' && open && e.L > 3;
        for (let f = 0; f < floors; f++) {
          const busy = r() > 0.35 ? 0.5 : 0.14;
          for (let i = 0; i < N; i++) {
            const g = f === 0,
              k = 0.93 + r() * 0.1;
            let tile = win,
              lit = r() < busy ? 0.4 + r() * 0.6 : 0.02;
            if (kind === 'office') tile = g ? (i % 2 ? 'glassA' : 'stone') : glass;
            else if (kind === 'stone') tile = g || i % 3 === 0 ? 'stone' : 'winA';
            else if (kind === 'flats') tile = g ? 'plasterB' : flat;
            else if (kind === 'shed') tile = g && i % 3 === 1 ? 'shut' : f % 2 ? 'plasterB' : 'concrete';
            else if (kind === 'hut') tile = g && i === 0 && si === 0 ? 'shut' : 'plasterB';
            else if (trade && g) {
              tile = SHOPS[(base + i * 5 + si * 3) % SHOPS.length][0];
              lit = tile === 'shut' ? 0.05 : 1.05;
            } else if (!open && r() > 0.4) tile = 'plasterB';
            if (tile === 'plasterB' || tile === 'concrete' || tile === 'stone') walls.wall(at(i * bw, f * fh), u, UP, bw, fh, tile, col, r);
            else
              walls.quad(at(i * bw, f * fh), u, UP, bw, fh, tile, trade && g ? [1, 1, 1] : col.map(c => c * k), {
                lit,
                gloss: tile.startsWith('glass') ? 1 : 0,
                flip: !trade && r() > 0.5,
              });
          }
        }
        /* the parapet */
        walls.wall(at(0, H), u, UP, e.L, 0.85, kind === 'office' ? 'concrete' : 'plasterA', col, r);
        walls.quad(
          at(e.L, H, -0.16),
          [-u[0], 0, -u[2]],
          UP,
          e.L,
          0.85,
          'plasterB',
          col.map(c => c * 0.85),
        );
        if (e.L > 2) shade.edge([at(0, 0)[0], at(0, 0)[2]], [at(e.L, 0)[0], at(e.L, 0)[2]], [n[0], n[2]], 1.5, 0.004, 0.6);
        if (!trade) return;
        /* signs over the shops, and some for the offices upstairs. Longer rows have the covered walk these markets have */
        const walk =
            e.L > 16 &&
            !built(mid[0] + n[0] * 2.6, mid[1] + n[2] * 2.6, 0.2, q) &&
            !covered(mid[0] + n[0] * 2.7, mid[1] + n[2] * 2.7, 0, null, 0.2),
          out = walk ? 2.35 : 0.1;
        for (let i = 0; i < N; i++) {
          const s = SHOPS[(base + i * 5 + si * 3) % SHOPS.length],
            name = s[1] + ((Math.floor(q.seed) + i) % s[2]);
          sign(at(i * bw + 0.08, fh - 0.05, out + 0.04), u, bw - 0.16, 0.92, name);
          for (let f = 1; f < floors; f++)
            if (r() > 0.62) sign(at(i * bw + 0.3, f * fh + fh - 0.75, 0.12), u, bw - 0.6, 0.72, 20 + Math.floor(r() * 20));
          if (!walk && r() > 0.5) awning(at(i * bw, 2.5, 1.45), u, bw, r);
        }
        if (walk) {
          walls.box(at(0, fh - 0.12, out), u, e.L, 1.05, 0.16, 'plasterA', col, { back: true });
          walls.quad(at(0, fh - 0.1, out), u, [-n[0], 0, -n[2]], e.L, out, 'concrete', [0.85, 0.83, 0.8]);
          walls.quad(at(0, fh - 0.12, 0), u, n, e.L, out, 'concrete', [0.5, 0.49, 0.47]);
          for (let i = 0; i <= N; i++) {
            const c = at(Math.min(e.L - 0.2, Math.max(0.2, i * bw)), 0, out - 0.2);
            solid.box(c[0], 0, c[2], Math.atan2(u[2], u[0]), 0.38, fh - 0.1, 0.38, [0.85, 0.82, 0.76]);
            box(c[0] + X, c[2] + Z, Math.atan2(u[2], u[0]), 0.2, 0.2, 'a column', 3);
          }
          /* one step up */
          const A = at(0, 0.14, out + 0.35),
            B = at(e.L, 0.14, out + 0.35),
            C = at(e.L, 0.14, 0),
            E = at(0, 0.14, 0);
          solid.face(A, B, C, E, [0.72, 0.7, 0.66], 2);
          solid.face([A[0], -0.05, A[2]], [B[0], -0.05, B[2]], B, A, [0.55, 0.53, 0.5], 2);
        }
      });
      roofOf(p, H, [0.78, 0.76, 0.73]);
      if (kind !== 'hut' && kind !== 'shed') {
        const t = q.box;
        roofTop(t.x - X, t.z - Z, H, a, r);
        if (t.hx > 5 && t.hz > 5)
          walls.box(
            [t.x - X - Math.cos(a) * 2.5 + Math.sin(a) * 3, H, t.z - Z - Math.sin(a) * 2.5 - Math.cos(a) * 3],
            [Math.cos(a), 0, Math.sin(a)],
            5,
            2.6,
            4,
            'plasterB',
            col,
          );
      }
    }
    function awning(p, u, w, r) {
      const c = pick(r, [
          [0.62, 0.16, 0.12],
          [0.12, 0.3, 0.5],
          [0.1, 0.36, 0.22],
          [0.75, 0.5, 0.12],
        ]),
        v = [u[2] * 0.93, 0.37, -u[0] * 0.93];
      walls.quad(p, u, v, w, 1.55, 'plasterA', c);
      walls.quad(
        [p[0] + u[0] * w, p[1], p[2] + u[2] * w],
        [-u[0], 0, -u[2]],
        v,
        w,
        1.55,
        'plasterA',
        c.map(q => q * 0.6),
      );
    }
    function sign(p, u, w, h, id) {
      const [c, d, a, b2] = BOARDS.at(id),
        e = [p[0] + u[0] * w, p[1], p[2] + u[2] * w];
      boards.band(
        [
          [
            [p[0], p[1] + h, p[2], c, d + b2],
            [e[0], e[1] + h, e[2], c + a, d + b2],
          ],
          [
            [p[0], p[1], p[2], c, d],
            [e[0], e[1], e[2], c + a, d],
          ],
        ],
        true,
      );
    }
    yield;

    {
      /* ---- parks: trees set out loosely, and some in the open ground ---- */
      for (let x = X + 4; x < X + SIZE; x += 9)
        for (let z = Z + 4; z < Z + SIZE; z += 9) {
          const d = dice(x * 0.71 + z * 1.37),
            a = x + (d() - 0.5) * 7,
            c = z + (d() - 0.5) * 7,
            k = landAt(a, c),
            want = k === LAND.park ? 0.42 : k === LAND.wood ? 0.6 : k === 0 ? 0.1 : k === LAND.plots ? 0.05 : 0;
          if (d() > want || !inside(a, c) || open(a, c) || covered(a, c, 0, null, 2.2, 12) || built(a, c, 1.6)) continue;
          const size = 0.7 + d() * 0.55;
          trees[d() > 0.7 ? 'fig' : d() > 0.25 ? 'neem' : 'ashoka'].push([a - X, -0.1, c - Z, d() * 6, size]);
          if (!near) continue;
          ring(a, c, 0.24 * size + 0.05, 'a tree', 5);
          if (k === LAND.park && d() > 0.5) trees.shrub.push([a + 2 - X, -0.05, c + 1.5 - Z, d() * 6, 0.8 + d() * 0.5]);
        }
      yield;
      if (near) for (const [key, p] of Object.entries(places)) if (inside(p.x, p.z)) stall(key, p);
      for (const m of marks) if (m.kind !== 'rampart' && inside(m.x, m.z)) mark(m);
      for (const p of ramparts) if (inside(p.x, p.z)) rampart(p);
    }
    function mark(m) {
      const k = mason({ walls, solid, X, Z, near, r: dice(m.x * 0.7 + m.z) }),
        f = k.frame(m.x, m.z, m.h),
        c = Math.cos(m.h),
        s = Math.sin(m.h);
      if (m.kind === 'metro' || m.kind === 'board' || m.kind === 'flats') return named(m, k, f);
      const { solid: hard, what } = KINDS[m.kind]({ ...m, f }, { ...k, near });
      high = Math.max(high, { minar: 80, mast: 70, gate: 46, jama: 52, bhavan: 62, cupola: 56 }[m.kind] || 44);
      broad = Math.max(broad, m.broad || 25);
      for (const [i, j, w, d, h] of hard) box(m.x + c * i - s * j, m.z + s * i + c * j, m.h, w, d, what, h);
    }
    /* small things with a name on them: a metro entrance, a sign, a block of flats */
    function named(m, k, f) {
      const W = m.wide,
        D = m.deep,
        r = dice(m.x + m.z),
        c = Math.cos(m.h),
        s = Math.sin(m.h),
        hit = (i, j, w, d, h, what) => box(m.x + c * i - s * j, m.z + s * i + c * j, m.h, w, d, what, h);
      if (m.kind === 'metro') {
        k.block(f, 0, 0, -D / 2, W, 0.35, D, 'concrete', [0.8, 0.79, 0.76], 0.1);
        for (const i of [-1, 1]) k.block(f, i * (W / 2 - 0.15), 0.35, -D / 2, 0.3, 3, D, 'glassA', [1, 1, 1], 0.6);
        walls.quad(f.at(-W / 2 + 0.3, 0.35, -D + 0.3), f.u, UP, W - 0.6, 3, 'glassB', [1, 1, 1], { lit: 0.8, gloss: 1 });
        k.block(f, 0, 3.35, -D / 2 + 0.6, W + 1.2, 0.3, D + 1.6, 'concrete', [1.1, 1.1, 1.08], 0.2);
        sign(f.at(-W / 2 + 0.6, 3.75, 1.42), f.u, W - 1.2, 1.15, m.board);
        hit(0, -D / 2, W / 2, D / 2, 4, 'the metro entrance');
      } else if (m.kind === 'board') {
        for (const i of [-1, 1]) k.block(f, i * (W / 2 - 0.35), 0, -0.6, 0.7, 3.6, 0.7, 'brick', [1, 0.95, 0.9], 0.2);
        k.block(f, 0, 2.2, -0.6, W - 0.1, 1.5, 0.3, 'plasterA', [0.8, 0.8, 0.76], 0.2);
        sign(f.at(-W / 2 + 0.3, 2.3, -0.43), f.u, W - 0.6, 1.3, m.board);
        hit(0, -0.6, W / 2, 0.4, 3.6, 'the name board');
      } else {
        const F = 5,
          base = 2.7,
          n = Math.round(W / 3.4),
          bw = W / n,
          col = [1.02, 0.86, 0.72];
        high = Math.max(high, 22);
        for (let i = 0; i <= n; i++)
          k.block(f, -W / 2 + 0.2 + (i * (W - 0.4)) / n, 0, -0.2, 0.4, base, 0.4, 'concrete', [0.95, 0.93, 0.9], 0.1);
        k.block(f, 0, 0, -D / 2 - 2, W, base, D - 4, 'plasterB', [0.5, 0.48, 0.46], 0.1);
        for (let y = 0; y < F; y++) {
          const h = base + y * FLOOR;
          for (let i = 0; i < n; i++)
            walls.quad(f.at(-W / 2 + i * bw, h, 0), f.u, UP, bw, FLOOR, i % 2 ? 'flatA' : 'flatB', col, { lit: r() > 0.4 ? 0.8 : 0.04 });
          for (const [p, d] of [
            [f.at(W / 2, h, 0), f.n.map(v => -v)],
            [f.at(-W / 2, h, -D), f.n],
          ])
            for (let i = 0; i < 4; i++)
              walls.quad([p[0] + (d[0] * D * i) / 4, h, p[2] + (d[2] * D * i) / 4], d, UP, D / 4, FLOOR, i % 2 ? 'winA' : 'plasterB', col, {
                lit: i % 2 && r() > 0.5 ? 0.7 : 0.02,
              });
          walls.wall(
            f.at(W / 2, h, -D),
            f.u.map(v => -v),
            UP,
            W,
            FLOOR,
            'plasterB',
            col,
            r,
          );
          walls.box(f.at(-W / 2, h - 0.12, 0.9), f.u, W, 0.14, 0.9, 'concrete', [1.1, 1.08, 1.04], { under: true, back: false });
        }
        const H = base + F * FLOOR;
        k.block(f, 0, H, -D / 2, W, 0.95, D, 'plasterA', col, 0.1);
        roofTop(...f.at(W * 0.2, 0, -D * 0.6).filter((_, i) => i !== 1), H + 0.95, m.h, r);
        /* its name over the way in */
        k.block(f, 0, base + 0.05, 1.05, W * 0.86, 1.3, 0.2, 'plasterA', [0.9, 0.88, 0.8], 0.2);
        sign(f.at(-W * 0.41, base + 0.12, 1.19), f.u, W * 0.82, 1.16, m.board);
        hit(0, -D / 2, W / 2, D / 2, H, 'Ashutosh Apartments');
      }
    }
    function rampart(p) {
      const k = mason({ walls, solid, X, Z, near, r: dice(p.x + p.z * 0.3) }),
        f = k.frame(p.x, p.z, p.h),
        red = [1.24, 0.6, 0.44];
      high = Math.max(high, p.high + 6);
      broad = Math.max(broad, 14);
      k.block(f, 0, 0, 0, p.L + 0.4, p.high, 3.4, 'stone', red, 0.55);
      k.block(f, 0, p.high * 0.62, 0, p.L + 0.4, 0.5, 3.8, 'stone', red, 0.5);
      if (near)
        for (let i = -p.L / 2 + 0.9; i < p.L / 2; i += 1.9)
          for (const e of [-1, 1]) solid.box(...f.at(i, p.high, e * 1.4), p.h, 1.2, 1.3, 0.5, [0.86, 0.44, 0.33]);
      if (p.tower)
        k.round(
          f,
          -p.L / 2,
          0,
          [
            [5.2, 0],
            [4.8, p.high + 1.5],
            [5.3, p.high + 1.8],
            [5.3, p.high + 2.8],
            [0.1, p.high + 2.8],
          ],
          'stone',
          red,
          { sides: 12, lit: 0.6 },
        );
      box(p.x, p.z, p.h, p.L / 2 + 0.2, 1.8, 'the wall of the Red Fort', p.high);
    }
    /* where the chai is */
    function stall(key, p) {
      const u = [Math.cos(p.h), 0, Math.sin(p.h)], // left to right as you stand in front of it
        n = [-u[2], 0, u[0]],
        big = p.kind === 'dhaba',
        W = p.wide,
        D = p.deep,
        o = (x, z, y = 0) => [p.x + u[0] * x - n[0] * z - X, y, p.z + u[2] * x - n[2] * z - Z], // z: away from you
        back = [u[2], 0, -u[0]],
        r = dice(p.x),
        face = -p.h - Math.PI / 2;
      const slabA = o(-W / 2 - 1, -4.2, 0.02),
        slabB = o(W / 2 + 1, -4.2, 0.02),
        slabC = o(W / 2 + 1, D, 0.02),
        slabD = o(-W / 2 - 1, D, 0.02);
      solid.face(slabA, slabB, slabC, slabD, [0.66, 0.62, 0.56], 2);
      const cols = big ? ['shut', 'food', 'half', 'kirana', 'shut'] : ['food', 'kirana'],
        bw = W / cols.length,
        H = big ? 2.9 : 2.8;
      cols.forEach((t, i) => walls.quad(o(-W / 2 + i * bw, 0), u, UP, bw, H, t, [1, 1, 1], { lit: 1.15 }));
      walls.wall(o(-W / 2, 0, H), u, UP, W, 1.5, 'brick', [1, 0.96, 0.92], r);
      walls.wall(o(W / 2, 0), back, UP, D, H + 1.5, 'brick', [0.95, 0.92, 0.9], r);
      walls.wall(o(-W / 2, D), n, UP, D, H + 1.5, 'brick', [0.95, 0.92, 0.9], r);
      walls.wall(o(W / 2, D), [-u[0], 0, -u[2]], UP, W, H + 1.5, 'brick', [0.9, 0.87, 0.85], r);
      walls.quad(o(-W / 2, 0, H + 1.5), u, back, W, D, 'concrete', [0.8, 0.78, 0.74]);
      /* a tin roof on posts over the benches */
      const v = [u[2] * 0.985, 0.17, -u[0] * 0.985],
        out = big ? 4.7 : 3.1;
      walls.quad(o(-W / 2 - 0.4, -out, 2.45), u, v, W + 0.8, out + 0.2, 'shut', [0.95, 0.9, 0.82], { crop: [0.1, 0.1, 0.9, 0.8] });
      walls.quad(o(W / 2 + 0.4, -out, 2.43), [-u[0], 0, -u[2]], v, W + 0.8, out + 0.2, 'shut', [0.5, 0.48, 0.45], {
        crop: [0.1, 0.1, 0.9, 0.8],
      });
      const posts = big ? 5 : 3;
      for (let i = 0; i < posts; i++) {
        const c = o(-W / 2 + (i * W) / (posts - 1), -out + 0.2);
        solid.post(c[0], 0, c[2], 0.05, 0.05, 2.5, [0.3, 0.33, 0.34], 8);
      }
      const sw = big ? 11 : 6.6,
        sh = big ? 1.45 : 1.15;
      sign(o(-sw / 2, -out - 0.06, 2.55), u, sw, sh, p.board);
      const c = o(0, D / 2);
      box(c[0] + X, c[2] + Z, p.h, W / 2, D / 2, big ? 'the dhaba' : 'the chai stall', 3);
      const cz = -1.1;
      props.push(['counter', o(0.2, cz), face, 0]);
      props.push(['stand', o(0.1, cz + 0.85), face + 0.1, 0]);
      props.push(['stand', o(-1.7, cz - 0.9), face + 2.4, 0]);
      props.push(['stand', o(-2.35, cz - 0.55), face - 0.9, 0]);
      props.push(['sit', o(2.5, cz - 0.35), face + 0.5, 0]);
      props.push(['sit', o(3.2, cz - 0.1), face - 0.7, 0]);
      if (big)
        for (const [x, z, a] of [
          [-6.2, -2.4, 0.1],
          [-4, -2.1, -0.15],
          [5.9, -2.3, 0.12],
        ])
          props.push(['cot', o(x, z), -p.h + Math.PI / 2 + a, 0]);
      const bx = W / 2 + 0.9;
      props.push(['moped', o(-bx, -2.6), -p.h - 0.5, 0x7a1f1c]);
      props.push(['moped', o(bx, -2.4), -p.h - 0.6, 0x2d4a6b]);
      for (const x of [-bx, bx]) {
        const q = o(x, -2.5);
        ring(q[0] + X, q[2] + Z, 0.6, 'a parked scooter', 1.1);
      }
      const k = o(0.2, cz);
      box(k[0] + X, k[2] + Z, p.h, 1.3, 0.5, 'the tea counter', 1);
      for (let i = 0; i < 17; i++) {
        const q = o((i / 16 - 0.5) * W, -out + 0.15, 2.42 - Math.sin((i / 16) * Math.PI) * 0.2);
        glow.push(q[0], q[1], q[2], 99); // a bulb
        if (i % 2 === 0) lamps.push([q[0] + X, q[1], q[2] + Z, 0.3, 0.55]);
      }
      void key;
    }

    return {
      cx,
      cz,
      near,
      road: road.data,
      earth: earth.data,
      walls: walls.data,
      solid: solid.data,
      paint: paint.data,
      paving: paving.data,
      boards: boards.data,
      shade: shade.data,
      glow: new Float32Array(glow),
      wires: new Float32Array(wires),
      shine: Object.fromEntries(
        Object.entries(trees).map(([k, l]) => [k, near ? l.map(([x, y, z, , s]) => shine(x, y + (k === 'shrub' ? 0.8 : 4.5) * s, z)) : []]),
      ),
      lamps,
      trees,
      cars,
      bikes,
      props,
      hits,
      high,
      broad,
    };
  }
  return { build, built, covered, landAt, lampsOf };
}
/* the lists that can be handed over instead of copied */
export const handover = o => {
  const out = [];
  for (const k of ['road', 'earth', 'walls', 'solid', 'paint', 'paving', 'boards', 'shade'])
    if (o[k]) for (const a of Object.values(o[k])) out.push(a.buffer);
  out.push(o.glow.buffer, o.wires.buffer);
  return out;
};
