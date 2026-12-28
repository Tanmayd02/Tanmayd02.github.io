import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { PARTS } from '../../src/data/parts.js';
import { GARAGE } from '../../src/data/garage.js';
import { ASSEMBLIES, GLASS, INNER, ONLY, assemblyOf, partsOf } from '../../src/data/assemblies.js';
import { factFor, sheetFor } from '../../src/data/facts.js';
import { STOPS, nearestStop, placeAt, ranks } from '../../src/features/garage/explode.js';
import { ENCLOSED } from '../../src/models/seal.js';
import { flight } from '../../src/core/flight.js';
import { ZONE, parseHex } from '../../src/features/garage/swatches.js';
import { FINISH, ZONES } from '../../src/models/procedural/paint.js';
import { GEO } from '../../src/models/procedural/geometry.js';

describe('the parts tree', () => {
  it('holds every part exactly once', () => {
    const all = ASSEMBLIES.flatMap(partsOf);
    expect([...all].sort()).toEqual(Object.keys(PARTS).sort());
    expect(new Set(all).size).toBe(all.length);
    for (const id of all) expect(partsOf(assemblyOf[id])).toContain(id);
  });
  it('has only real parts in its shortcuts, glass layers and hidden parts', () => {
    for (const [name, ids] of ONLY) for (const id of ids) expect(PARTS[id], `${name}: ${id}`).toBeTruthy();
    for (const g of GLASS) for (const id of g.parts) expect(PARTS[id], `${g.id}: ${id}`).toBeTruthy();
    for (const id of INNER) expect(PARTS[id], id).toBeTruthy();
  });
  it('only skips drawing parts that the closed engine hides', () => {
    for (const id of ENCLOSED) {
      expect(INNER.has(id), id).toBe(true);
      expect(assemblyOf[id].id, id).toBe('engine');
    }
  });
  it('covers what can be shown alone: engine, gearbox, suspension, brakes, chassis, electrics', () => {
    expect(ONLY.map(o => o[0])).toEqual(['Engine', 'Gearbox', 'Suspension', 'Brakes', 'Chassis', 'Electrics']);
  });
});

describe('taking a bike apart', () => {
  const ids = Object.keys(PARTS),
    ex = id => [ids.indexOf(id) * 0.01 - 0.3, 0.2, id.length % 2 ? 0.4 : -0.4],
    rank = ranks(Object.fromEntries(ids.map(i => [i, ex(i)])));
  it('is exact at all three stops', () => {
    for (const id of ids) {
      const a = assemblyOf[id],
        o = { rank: rank[id], chain: -1 };
      placeAt(id, ex(id), 0, o).forEach(v => expect(Math.abs(v)).toBe(0));
      const half = placeAt(id, ex(id), 0.5, o);
      [a.out[0], a.out[1], a.side ? -a.out[2] : a.out[2]].forEach((v, i) => expect(half[i]).toBeCloseTo(v, 12));
      placeAt(id, ex(id), 1, o).forEach((v, i) => expect(v).toBeCloseTo(ex(id)[i], 12));
    }
  });
  it('keeps an assembly in one piece until the first stop, and never jumps', () => {
    for (const a of ASSEMBLIES) {
      const l = partsOf(a);
      for (const t of [0.1, 0.3, 0.5]) {
        const all = l.map(id => placeAt(id, ex(id), t, { rank: rank[id] }).join());
        expect(new Set(all).size, a.id).toBe(1);
      }
    }
    for (const id of ids) {
      let p = placeAt(id, ex(id), 0, { rank: rank[id] });
      for (let t = 0.01; t <= 1; t += 0.01) {
        const q = placeAt(id, ex(id), t, { rank: rank[id] });
        expect(Math.hypot(...q.map((v, i) => v - p[i]))).toBeLessThan(0.08);
        p = q;
      }
    }
  });
  it('finds the nearest stop', () => {
    expect(STOPS.map(s => nearestStop(s[0]))).toEqual([0, 0.5, 1]);
    expect([0.2, 0.3, 0.7, 0.8].map(nearestStop)).toEqual([0, 0.5, 0.5, 1]);
  });
});

describe('the camera', () => {
  const p = new Vector3(),
    t = new Vector3(),
    O = new Vector3(0, 0.6, 0);
  it('starts and ends exactly where it should', () => {
    const a = new Vector3(3, 1, 4),
      b = new Vector3(-2, 2, -3),
      t1 = new Vector3(0.2, 0.4, 0),
      f = flight(a, O, b, t1);
    f.at(0, p, t);
    expect(p.distanceTo(a)).toBeLessThan(1e-9);
    f.at(1, p, t);
    expect(p.distanceTo(b)).toBeLessThan(1e-9);
    expect(t.distanceTo(t1)).toBeLessThan(1e-9);
    expect(f.seconds).toBeGreaterThan(0.4);
    expect(f.seconds).toBeLessThanOrEqual(1.3);
  });
  it('goes round the bike, never through it', () => {
    const f = flight(new Vector3(0, 0.7, 4), O, new Vector3(0.01, 0.7, -4), O);
    for (let k = 0; k <= 1; k += 0.05) {
      f.at(k, p, t);
      expect(p.distanceTo(t)).toBeGreaterThan(3.9);
    }
  });
  it('copes with looking straight down', () => {
    flight(new Vector3(0, 5, 0), O, new Vector3(3, 1, 3), O).at(0.5, p, t);
    expect(p.toArray().every(Number.isFinite)).toBe(true);
  });
});

describe('paint', () => {
  it('reads colour codes the way people type them', () => {
    expect(parseHex('#9D0A14')).toBe('#9d0a14');
    expect(parseHex(' 9d0a14 ')).toBe('#9d0a14');
    expect(parseHex('#abc')).toBe('#aabbcc');
    for (const bad of ['', 'red', '#12', '#12345', '#1234567', '#gggggg']) expect(parseHex(bad), bad).toBe(null);
  });
  it('has a control for every area, and four finishes', () => {
    expect(Object.keys(ZONE).sort()).toEqual([...ZONES].sort());
    expect(Object.keys(FINISH).sort()).toEqual(['gloss', 'matt', 'metallic', 'satin']);
  });
});

describe('figures', () => {
  it.each(GARAGE)('%s has a full sheet with no holes', id => {
    const text = JSON.stringify(sheetFor(id));
    expect(text).not.toMatch(/undefined|NaN|null/);
    for (const part of Object.keys(PARTS)) expect(String(factFor(id, part, GEO[id]) ?? '')).not.toMatch(/undefined|NaN/);
  });
});
