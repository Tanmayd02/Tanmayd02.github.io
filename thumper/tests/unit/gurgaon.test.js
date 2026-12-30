import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { CREDIT, FROM, TO } from '../../src/data/gurgaon.js';
import { SIZE, boxOf, createBuilder, cut } from '../../src/features/ride/town/build.js';
import { LAND, readBlock, readNet, toWorld } from '../../src/features/ride/town/data.js';
import { createNet } from '../../src/features/ride/town/net.js';
import { STALLS, roomFor } from '../../src/features/ride/town/places.js';
import { layWay } from '../../src/features/ride/town/way.js';
import { createTraffic } from '../../src/features/ride/town/cars.js';

const file = f => new Uint8Array(readFileSync(new URL(`../../src/assets/town/${f}.bin`, import.meta.url)));
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)),
  gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
let net, block, places, build;
const ways = [];
beforeAll(async () => {
  net = await createNet(readNet(file('net')));
  const read = new Map();
  block = (i, j) => {
    const k = `${i}${j}`;
    if (i < 0 || j < 0 || i > 5 || j > 5) return null;
    if (!read.has(k)) read.set(k, readBlock(file('b' + k), i, j, net.map));
    return read.get(k);
  };
  places = {};
  for (const [k, s] of Object.entries(STALLS)) {
    const [x, z] = toWorld(...s.at, net.map);
    places[k] = { ...s, ...roomFor(net, x, z, s) };
  }
  build = createBuilder({ net, block, places });
  for (const [f, a] of Object.entries(FROM))
    for (const t of ['s31', 'dhaba']) {
      if (f === t) continue;
      const [x, z] = toWorld(a.at[1], a.at[0], net.map),
        from = net.nearest(x, z, { reach: 200, fit: r => r.rank < 9 }),
        legs = net.plan(from, places[t].road, null);
      ways.push({ k: `${f}-${t}`, from, legs, line: legs && layWay(legs) });
    }
}, 60_000);

describe('the map of Gurgaon', () => {
  it('has every road and building of the area, and says where they come from', () => {
    expect(net.map.roads.length).toBeGreaterThan(20_000);
    let n = 0;
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) n += block(i, j).buildings.length;
    expect(n).toBeGreaterThan(130_000);
    expect(CREDIT.map(c => c[0]).join()).toMatch(/OpenStreetMap.*Overture/);
    expect(TO.free).toBeTruthy();
  });
  it('knows the big roads by name', () => {
    const names = new Set(net.map.roads.map(r => r.name));
    for (const n of ['Sohna Road', 'Delhi-Gurugram Expressway']) expect(names).toContain(n);
  });
  it('Sector 31 market is a market: shops on the land there, with a road to it', () => {
    const [x, z] = toWorld(28.4532, 77.0509, net.map);
    let shops = 0;
    for (let i = -60; i <= 60; i += 10) for (let j = -60; j <= 60; j += 10) shops += build.landAt(x + i, z + j) === LAND.shops;
    expect(shops).toBeGreaterThan(40);
    expect(net.nearest(x, z, { reach: 60 })).toBeTruthy();
  });
  it('finds the road under you, by height and by the way you go', () => {
    const r = net.map.roads.find(r => r.y && Math.max(...r.y) > 5),
      i = r.y.findIndex(v => v > 5);
    expect(net.nearest(r.p[i * 2], r.p[i * 2 + 1], { y: r.y[i] }).y).toBeGreaterThan(3);
    const flat = net.map.roads.find(r => !r.y && r.w > 5 && r.p.length === 4);
    expect(net.edge(flat.p[0], flat.p[1]).e).toBeLessThan(0);
  });
});

describe('the ways to the chai', () => {
  it('join every start to every finish, at the length the streets have', () => {
    const km = Object.fromEntries(ways.map(w => [w.k, w.line.length / 1000]));
    expect(Object.keys(km).sort()).toEqual(['cyber-dhaba', 'cyber-s31', 's31-dhaba', 's32-dhaba', 's32-s31', 's39-dhaba', 's39-s31']);
    for (const [k, w] of Object.entries({ 's39-s31': 0.95, 's32-s31': 1.79, 's32-dhaba': 5.2, 's39-dhaba': 6.2, 'cyber-dhaba': 12.8 }))
      expect(Math.abs(km[k] - w) / w, `${k} is ${km[k]}`).toBeLessThan(0.05);
  });
  it('stay on real tarmac, but for the corners cut at junctions', () => {
    for (const { k, line } of ways) {
      const off = line.pts.slice(6).filter(p => net.edge(p.x, p.z, p.y).e > 0.5).length;
      expect(off / line.pts.length, k).toBeLessThan(0.02);
    }
  });
  it('have no kinks: even steps, headings without a jump, bends a bike can take', () => {
    for (const { k, line } of ways)
      for (let i = 1; i < line.pts.length; i++) {
        const [a, b] = [line.pts[i - 1], line.pts[i]];
        expect(gap(a, b), `${k} ${i}`).toBeLessThan(4.6);
        expect(Math.abs(b.h - a.h), `${k} ${i}`).toBeLessThan(0.9);
        expect(b.q, `${k} ${i}`).toBeLessThan(1 / 5);
        expect(Math.abs(b.y - a.y), `${k} ${i}`).toBeLessThan(1);
      }
  });
  it('announce the turns in order, each to the side the road goes', () => {
    for (const { k, line } of ways) {
      line.turns.forEach((t, i) => i && expect(t.s).toBeGreaterThan(line.turns[i - 1].s));
      for (const t of line.turns) {
        const at = d => line.pts[Math.max(0, Math.min(line.pts.length - 1, Math.round(d / 4)))].h;
        expect(Math.sign(at(t.s + 16) - at(t.s - 16)), `${k} at ${t.s}`).toBe(t.side);
      }
    }
  });
  it('never go the wrong way down a one-way road', () => {
    for (const { k, legs } of ways)
      for (const { road, pts } of legs) {
        if (!road.one || pts.length < 2) continue;
        const near = q => {
          let best = [1e9, 0];
          for (let i = 0; i < road.p.length; i += 2) {
            const d = Math.hypot(road.p[i] - q[0], road.p[i + 1] - q[1]);
            if (d < best[0]) best = [d, i];
          }
          return best;
        };
        const [da, a] = near(pts[0]),
          [db, b] = near(pts.at(-1));
        if (da < 0.5 && db < 0.5) expect(b, k).toBeGreaterThanOrEqual(a);
      }
  });
  it('both stalls stand clear of every road, with a road in front of them', () => {
    for (const [k, p] of Object.entries(places)) {
      expect(net.edge(p.x, p.z).e, k).toBeGreaterThan(1);
      expect(gap(p, p.road), k).toBeLessThan(20);
    }
  });
});

describe('riding on without a goal', () => {
  it('follows the road, and takes the turning you ask for', () => {
    const { from } = ways.find(w => w.k === 's39-s31'),
      on = net.onward(from, from.h, 500);
    expect(on.length).toBeGreaterThan(1);
    expect(layWay(on).length).toBeGreaterThan(300);
    let left = 0,
      right = 0;
    for (const side of [-1, 1]) {
      const l = net.onward(from, from.h, 500, { side, after: 10 });
      if (!l.turned) continue;
      side < 0 ? left++ : right++;
      const line = layWay(l),
        at = d => line.pts[Math.round((line.start + d) / 4)].h;
      expect(Math.sign(wrap(at(l.turned + 20) - at(l.turned - 16))), `side ${side}`).toBe(side);
    }
    expect(left + right).toBeGreaterThan(0);
  });
  it('lets you go on to the next junction when you are riding up a one-way street the wrong way', () => {
    const r = net.map.roads.find(r => r.one && !r.y && r.p.length === 4 && Math.hypot(r.p[2] - r.p[0], r.p[3] - r.p[1]) > 60),
      at = net.nearest((r.p[0] + r.p[2]) / 2, (r.p[1] + r.p[3]) / 2, { fit: q => q === r }),
      on = net.onward(at, at.h + Math.PI, 40);
    expect(Math.cos(Math.atan2(on[0].pts[1][1] - at.z, on[0].pts[1][0] - at.x) - at.h)).toBeLessThan(-0.9);
    expect(net.joins(at, at.h)).toHaveLength(1);
    expect(net.joins(at, null)).toHaveLength(1);
  });
  it('goes on the way you ride, also when you stand right at a junction', () => {
    let seen = 0;
    for (const n of net.nodes.values()) {
      if (n.out.length < 3 || n.y > 1 || ++seen > 400) continue;
      const e = n.out[0],
        [p, q] = net.pointsOf(e);
      if (e.road.one || e.len < 40) continue;
      const h = Math.atan2(q[1] - p[1], q[0] - p[0]);
      for (const heading of [h, h + Math.PI]) {
        const at = net.nearest(n.x, n.z, { heading, reach: 5 }),
          line = layWay(net.onward(at, heading, 100) ?? []);
        if (line) expect(Math.cos(line.pts[7].h - heading), `${n.x}, ${n.z}`).toBeGreaterThan(-0.9);
      }
    }
  });
  it('gives up where the road ends instead of going round for ever', () => {
    const end = [...net.nodes.values()].find(n => n.out.length === 1 && n.out[0].len > 40 && !n.out[0].road.one),
      e = end.out[0],
      p = net.pointsOf(e),
      h = Math.atan2(p[0][1] - p[1][1], p[0][0] - p[1][0]),
      at = net.nearest((p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2, { y: p[0][2] });
    const l = net.onward(at, h, 5000);
    expect(l === null || l.length < 400).toBe(true);
  });
});

describe('what stands along the streets', () => {
  const run = (cx, cz, near = true) => {
    const g = build.build(cx, cz, near);
    let r;
    do r = g.next();
    while (!r.done);
    return r.value;
  };
  it('nothing solid is in your lane, on any way', { timeout: 120_000 }, () => {
    const done = new Map(),
      bad = [];
    for (const { k, line } of ways)
      for (const p of line.pts.slice(6)) {
        const cx = Math.floor(p.x / SIZE),
          cz = Math.floor(p.z / SIZE),
          key = cx + ',' + cz;
        if (!done.has(key)) done.set(key, run(cx, cz).hits);
        const d = -p.w * (p.road.one ? 0.17 : 0.24),
          x = p.x - Math.sin(p.h) * d,
          z = p.z + Math.cos(p.h) * d;
        for (const h of done.get(key)) {
          const ring = h.length === 6,
            [high, low, kind] = ring ? [h[3], h[5], h[4]] : [h[5], h[7], h[6]];
          if (high < p.y + 0.2 || low > p.y + 1.5) continue;
          const dx = x - h[0],
            dz = z - h[1],
            c = Math.cos(h[2]),
            s = Math.sin(h[2]),
            far = ring
              ? Math.hypot(dx, dz) - h[2]
              : Math.hypot(Math.max(0, Math.abs(dx * c + dz * s) - h[3]), Math.max(0, Math.abs(-dx * s + dz * c) - h[4]));
          if (far < 0.2) bad.push(`${k}: ${kind} at ${h[0].toFixed()}, ${h[1].toFixed()}`);
        }
      }
    expect([...new Set(bad)]).toEqual([]);
  });
  it('the market has shops, parked cars, parked scooters and lamps; its far version has none of the small things', () => {
    const p = places.s31,
      at = [Math.floor(p.x / SIZE), Math.floor(p.z / SIZE)],
      near = run(...at),
      far = run(...at, false);
    expect(near.cars.length).toBeGreaterThan(20);
    expect(near.bikes.length).toBeGreaterThan(5);
    expect(near.lamps.length).toBeGreaterThan(2);
    expect(near.hits.some(h => h.includes('the chai stall'))).toBe(true);
    expect(far.cars.length + far.bikes.length + far.hits.length).toBe(0);
    expect(far.walls.index.length).toBeLessThan(near.walls.index.length / 2);
  });
  it('the picture on the ground and the road is nowhere squeezed or stretched, also where a kilometre ends', () => {
    for (const [cx, cz] of [
      [-7, 3],
      [6, -7],
      [8, 8],
      [0, 0],
    ])
      for (const [part, size] of [
        ['earth', 5],
        ['road', 1.7],
      ]) {
        const c = run(cx, cz)[part];
        if (!c) continue;
        const { position: p, uv, index } = c;
        let worst = 0;
        for (let i = 0; i < index.length; i += 3) {
          const [a, b] = [index[i], index[i + 1]];
          worst = Math.max(worst, Math.abs((uv[a * 2] - uv[b * 2]) * size - (p[a * 3] - p[b * 3])));
        }
        expect(worst, `${part} ${cx},${cz}`).toBeLessThan(0.05);
      }
  });
  it('a roof covers its whole footprint, whatever the shape', () => {
    const L = [0, 0, 10, 0, 10, 4, 4, 4, 4, 9, 0, 9],
      t = cut(L);
    let a = 0;
    for (let i = 0; i < t.length; i += 3) {
      const [p, q, r] = [t[i] * 2, t[i + 1] * 2, t[i + 2] * 2];
      a += Math.abs((L[q] - L[p]) * (L[r + 1] - L[p + 1]) - (L[q + 1] - L[p + 1]) * (L[r] - L[p])) / 2;
    }
    expect(a).toBeCloseTo(60, 6);
    expect(boxOf(L)).toMatchObject({ area: 60, fill: expect.closeTo(60 / 90, 6) });
  });
});

describe('traffic', () => {
  const car = (kind, lane = 1) => ({
    kind,
    lane,
    wait: 0,
    g: {
      visible: true,
      position: {
        x: 0,
        y: 0,
        z: 0,
        set(x, y, z) {
          Object.assign(this, { x, y, z });
        },
      },
      rotation: { set() {} },
      userData: { half: kind === 'bus' ? 5 : 2, wide: 0.9 },
    },
  });
  it('two trucks that meet do not stand there for ever, also when you are watching', () => {
    const flow = createTraffic(net),
      { line } = ways[0],
      p = line.pts[60],
      two = [1, -1].map(lane => car('truck', lane)),
      me = { x: p.x, z: p.z, y: 0, h: p.h, v: 0, w: 8, first: false };
    for (const c of two) {
      c.g.userData = { half: 3.6, wide: 1.25 };
      expect(flow.spawn(c, me, 35, 90)).toBe(true);
    }
    /* put them nose to nose, both on the middle of the same road */
    const [a, b] = two,
      here = JSON.parse(JSON.stringify(a.line, (k, v) => (k === 'road' ? undefined : v))).map((q, i) => ({ ...q, road: a.line[i].road })),
      L = here.at(-1).s;
    b.line = here
      .slice()
      .reverse()
      .map(q => ({ ...q, s: L - q.s }));
    b.edge = { to: b.edge.to, a: 0, b: 1, road: { p: [here[1].x, here[1].z, here[0].x, here[0].z] } };
    a.at = L / 2 - 5;
    b.at = L / 2 - 5;
    a.v = b.v = 0;
    const from = two.map(c => c.at);
    let gone = [0, 0];
    for (let i = 0; i < 1500; i++) {
      const was = two.map(c => ({ ...c.g.position }));
      flow.step(1 / 30, two, { ...me, x: a.g.position.x + 25, z: a.g.position.z });
      if (i) two.forEach((c, k) => (gone[k] += Math.hypot(c.g.position.x - was[k].x, c.g.position.z - was[k].z)));
    }
    expect(from.length).toBe(2);
    expect(Math.min(...gone), 'metres each has gone in 50 seconds').toBeGreaterThan(25);
  });
  it('whoever turns off across you as you pass waits until you are by', () => {
    /* a junction with a way off to the right */
    let c = null;
    const flow = createTraffic(net);
    for (let n = 0; n < 400 && !c; n++) {
      const v = car('hatch', n % 2 ? 1 : -1),
        q = ways[n % ways.length].line.pts[60 + n * 3] || ways[0].line.pts[80];
      if (!flow.spawn(v, { x: q.x, z: q.z, y: 0, h: q.h, v: 0, w: 8 }, 20, 90)) continue;
      const far = { x: q.x + 9000, z: q.z, y: 0, h: 0, v: 0, w: 8, first: false };
      v.wait = 0;
      flow.step(1e-4, [v], { ...far, x: v.g.position.x + 60, z: v.g.position.z });
      const i = v.line.findIndex(p => p.node && p.s > v.at),
        [a, b, d] = [v.line[i - 1], v.line[i], v.line[i + 1]];
      if (!a || !b || !d || b.s - a.s < 25) continue;
      const turn = Math.atan2(d.z - b.z, d.x - b.x) - Math.atan2(b.z - a.z, b.x - a.x);
      if (Math.sin(turn) > 0.8) {
        v.at = b.s - 9;
        c = { v, h: Math.atan2(b.z - a.z, b.x - a.x) };
      }
    }
    expect(c).toBeTruthy();
    const { v, h } = c,
      run = side => {
        const start = v.at;
        v.v = 4;
        flow.step(1e-4, [v], { x: v.g.position.x + 60, z: v.g.position.z, y: 0, h, v: 0, w: 8 });
        const x = v.g.position.x - Math.cos(h) * 12 - Math.sin(h) * 2 * side,
          z = v.g.position.z - Math.sin(h) * 12 + Math.cos(h) * 2 * side;
        for (let i = 0; i < 20; i++)
          flow.step(1 / 30, [v], { x: x + (Math.cos(h) * 14 * i) / 30, z: z + (Math.sin(h) * 14 * i) / 30, y: 0, h, v: 14, w: 8 });
        const gone = v.at - start;
        v.at = start;
        v.slim = v.push = v.still = 0;
        return gone;
      };
    const passed = run(1),
      other = run(-1);
    expect(other).toBeGreaterThan(1.5);
    expect(passed, 'it brakes when you pass on the side it turns to').toBeLessThan(other - 0.3);
  });
  it('keeps to the roads, moves on, and turns up again when you have left it behind', () => {
    const flow = createTraffic(net),
      cars = ['hatch', 'suv', 'bus', 'auto', 'scooter', 'scooter'].map((k, i) => car(k, i % 2 ? 1 : -1)),
      { from } = ways[0],
      me = { x: from.x, z: from.z, y: 0, h: from.h, v: 0, w: 8, first: true };
    let far = 0;
    for (let i = 0; i < 1800; i++) {
      flow.step(1 / 30, cars, me);
      me.first = false;
      for (const c of cars) if (c.live) far = Math.max(far, net.edge(c.g.position.x, c.g.position.z, c.g.position.y).e);
    }
    expect(cars.filter(c => c.live).length).toBeGreaterThan(3);
    expect(far, 'metres off the tarmac').toBeLessThan(4);
    me.x += 3000;
    flow.step(1 / 30, cars, me);
    for (const c of cars) if (c.live) expect(gap(c.g.position, me)).toBeLessThan(400);
  });
});
