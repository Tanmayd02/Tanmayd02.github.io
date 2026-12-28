import { describe, expect, it } from 'vitest';
import { CREDIT, FROM, MARKS, PATHS, TO } from '../../src/data/gurgaon.js';
import { layRoad, metres, zoneAt } from '../../src/features/ride/roads.js';

const roads = Object.entries(PATHS).map(([k, p]) => [k, layRoad(p), p]);
const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

describe('the Gurgaon roads', () => {
  it('join every start to every finish', () => {
    expect(Object.keys(PATHS).sort()).toEqual(
      Object.keys(FROM)
        .flatMap(f => Object.keys(TO).map(t => `${f}-${t}`))
        .sort(),
    );
    expect(CREDIT[0]).toMatch(/OpenStreetMap/);
  });
  it.each(roads)('%s begins and ends where the map says', (k, road, p) => {
    const [f, t] = k.split('-');
    expect(gap(metres(p[0]), metres(FROM[f].at))).toBeLessThan(60);
    expect(gap(metres(p.at(-1)), metres(TO[t].at))).toBeLessThan(60);
    expect(gap(road.pts[0], metres(p[0]))).toBeLessThan(1);
    expect(gap(road.pts.at(-1), metres(p.at(-1)))).toBeLessThan(6);
  });
  it.each(roads)('%s is one road: even steps, no kinks, corners a bike can take', (k, road) => {
    for (let i = 1; i < road.pts.length; i++) {
      const d = gap(road.pts[i], road.pts[i - 1]);
      expect(d).toBeGreaterThan(3.7);
      expect(d).toBeLessThan(4.05);
      expect(Math.abs(road.pts[i][3])).toBeLessThan(1 / 15);
      const turn = road.pts[i][2] - road.pts[i - 1][2];
      expect(Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)))).toBeLessThan(0.27);
    }
  });
  it('are as long as the routes they were taken from, to one part in twenty', () => {
    const L = Object.fromEntries(roads.map(([k, r]) => [k, r.length]));
    for (const [k, m] of Object.entries({
      's32-s31': 1340,
      's39-s31': 875,
      'cyber-s31': 7550,
      's32-dhaba': 5180,
      's39-dhaba': 6100,
      'cyber-dhaba': 12660,
    }))
      expect(Math.abs(L[k] - m) / m, k).toBeLessThan(0.05);
  });
  it('announce each junction once, in order, and the right way round', () => {
    for (const [k, r] of roads) {
      expect(r.turns.length, k).toBeGreaterThan(0);
      r.turns.forEach((t, i) => i && expect(t.s).toBeGreaterThan(r.turns[i - 1].s));
      for (const t of r.turns) {
        const i = Math.round(t.s / 4),
          a = r.pts[Math.max(0, i - 2)][2],
          b = r.pts[Math.min(r.pts.length - 1, i + 10)][2];
        expect(Math.sign(Math.atan2(Math.sin(b - a), Math.cos(b - a))), `${k} at ${t.s}`).toBe(t.side);
      }
    }
  });
  it('know which kind of street they are', () => {
    const r = Object.fromEntries(roads.map(([k, r]) => [k, r]));
    expect(zoneAt(r['cyber-dhaba'], 5).kind).toBe('office');
    expect(zoneAt(r['cyber-dhaba'], 5000).kind).toBe('highway');
    expect(zoneAt(r['s32-s31'], 5).kind).toBe('sector');
    expect(zoneAt(r['s32-s31'], r['s32-s31'].length - 1).kind).toBe('market');
    expect(zoneAt(r['s32-dhaba'], r['s32-dhaba'].length - 1).kind).toBe('elevated');
  });
  it('keep the places in the right order on the ground', () => {
    const at = Object.fromEntries(MARKS.map(([n, lon, lat]) => [n, metres([lon, lat])]));
    /* IFFCO Chowk is north of Rajiv Chowk, which is north of Subhash Chowk; z grows southwards */
    expect(at['IFFCO Chowk'][1]).toBeLessThan(at['Rajiv Chowk'][1]);
    expect(at['Rajiv Chowk'][1]).toBeLessThan(at['Subhash Chowk'][1]);
  });
});
