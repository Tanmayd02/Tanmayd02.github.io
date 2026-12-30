import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { CITIES, known } from '../../src/data/cities.js';
import { FROM, TO } from '../../src/data/delhi.js';
import { SIZE, createBuilder } from '../../src/features/ride/town/build.js';
import { readBlock, readNet, toWorld } from '../../src/features/ride/town/data.js';
import { BOARDS } from '../../src/features/ride/town/names.js';
import { createNet } from '../../src/features/ride/town/net.js';
import { layOut } from '../../src/features/ride/town/places.js';
import { layWay } from '../../src/features/ride/town/way.js';

const file = f => new Uint8Array(readFileSync(new URL(`../../src/assets/delhi/${f}.bin`, import.meta.url)));
let net, block, spots, build;
beforeAll(async () => {
  net = await createNet(readNet(file('net')));
  const read = new Map();
  block = (i, j) => {
    const k = `${i}${j}`;
    if (i < 0 || j < 0 || i > 8 || j > 8) return null;
    if (!read.has(k)) read.set(k, readBlock(file('b' + k), i, j, net.map));
    return read.get(k);
  };
  spots = layOut(net, 'delhi');
  build = createBuilder({ net, block, ...spots });
}, 60_000);

const at = o => {
  const [x, z] = toWorld(o.at[1], o.at[0], net.map);
  return net.nearest(x, z, { reach: 200, fit: r => r.rank < 9 });
};
/* every number that would go to the graphics card */
const numbers = (o, out = []) => {
  if (ArrayBuffer.isView(o)) out.push(o);
  else if (o && typeof o === 'object') for (const v of Object.values(o)) numbers(v, out);
  return out;
};
const cell = (x, z, near) => {
  const g = build.build(Math.floor(x / SIZE), Math.floor(z / SIZE), near);
  let r;
  do r = g.next();
  while (!r.done);
  return r.value;
};

describe('the map of Delhi', () => {
  it('has the main parts, all on one connected map', () => {
    expect(net.map.roads.length).toBeGreaterThan(7_500);
    let n = 0;
    for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) n += block(i, j).buildings.length;
    expect(n).toBeGreaterThan(80_000);
    const names = new Set(net.map.roads.map(r => r.name));
    for (const r of ['IGNOU Road', 'Mehrauli Badarpur Road', 'Kartavya Path']) expect(names).toContain(r);
  });
  it('knows Paryavaran Complex, Ashutosh Apartments and Saket by name', () => {
    const labels = net.map.labels.map(l => l[0]);
    for (const l of ['Paryavaran Complex', 'Ashutosh Apartments', 'Saket']) expect(labels).toContain(l);
    expect(BOARDS.list.map(b => b[0])).toEqual(expect.arrayContaining(['PARYAVARAN COMPLEX', 'ASHUTOSH APARTMENTS']));
  });
  it('starts every ride on a road, and finds the way from each start to each chai', () => {
    for (const [f, a] of Object.entries(FROM)) {
      const from = at(a);
      expect(from, f).toBeTruthy();
      for (const t of Object.keys(TO)) {
        if (t === 'free' || t === f) continue;
        const legs = net.plan(from, spots.places[t].road, null);
        expect(legs, `${f}-${t}`).toBeTruthy();
        expect(layWay(legs).length, `${f}-${t}`).toBeGreaterThan(20);
      }
    }
  }, 60_000);
});
describe('what Delhi is known by', () => {
  it('is built from good numbers, near and far', () => {
    const bad = new Set();
    for (const m of spots.marks) {
      const { x, z } = m.p ? { x: m.p[0][0], z: m.p[0][1] } : m;
      for (const near of [true, false])
        for (const a of numbers(cell(x, z, near))) if (!a.every(v => Number.isFinite(v))) bad.add(`${m.kind} ${near ? 'near' : 'far'}`);
    }
    expect([...bad]).toEqual([]);
  }, 60_000);
});
describe('what stands along the streets of Delhi', () => {
  it('nothing solid is in your lane on the way from any start to any chai, nor round the monuments', { timeout: 240_000 }, () => {
    const done = new Map(),
      bad = new Set();
    for (const [f, a] of Object.entries(FROM))
      for (const t of ['gate', 'saket']) {
        if (t === f) continue;
        for (const p of layWay(net.plan(at(a), spots.places[t].road, null)).pts.slice(6)) {
          const key = [Math.floor(p.x / SIZE), Math.floor(p.z / SIZE)].join();
          if (!done.has(key)) done.set(key, cell(p.x, p.z, true).hits);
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
            if (far < 0.2) bad.add(`${f}-${t}: ${kind} at ${h[0].toFixed()}, ${h[1].toFixed()}`);
          }
        }
      }
    expect([...bad]).toEqual([]);
  });
  it('no monument, name board or metro entrance stands on a road', () => {
    const bad = [];
    for (const m of spots.marks) {
      const list = m.p
        ? m.p
            .slice(1)
            .flatMap((b, i) =>
              Array.from({ length: 20 }, (_, k) => [m.p[i][0] + ((b[0] - m.p[i][0]) * k) / 20, m.p[i][1] + ((b[1] - m.p[i][1]) * k) / 20]),
            )
        : [[m.x, m.z]];
      for (const [x, z] of list) if (net.edge(x, z, 0).e < 2) bad.push(`${m.kind} ${x.toFixed()}, ${z.toFixed()}`);
    }
    expect(bad).toEqual([]);
  });
});
describe('the cities to choose from', () => {
  it('each opens on a way that exists', () => {
    for (const c of Object.values(CITIES)) expect(known(c, c.way), c.name).toBe(true);
    expect(known(CITIES.delhi, 's32-s31')).toBe(false);
    expect(known(CITIES.delhi, 'gate-gate')).toBe(false);
  });
});
