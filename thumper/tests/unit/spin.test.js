import { describe, expect, it } from 'vitest';
import * as T from 'three';
import { average, disc, gap } from '../../src/models/spin.js';
import { BLOOM, before } from '../../src/core/effects.js';
import { createQuality } from '../../src/core/quality.js';

/* a rim from 0.9 to 1, a hub out to 0.2, and n spokes of width w between them */
const wheel = (n, w) => {
  const red = new T.Color(1, 0, 0),
    grey = new T.Color(0.5, 0.5, 0.5),
    l = [
      { geometry: new T.RingGeometry(0.9, 1, 60), color: grey },
      { geometry: new T.CircleGeometry(0.2, 40), color: grey },
    ];
  for (let i = 0; i < n; i++)
    l.push({
      geometry: new T.PlaneGeometry(0.8, w).translate(0.55, 0, 0).rotateZ((i / n) * Math.PI * 2),
      color: red,
    });
  return l;
};

describe('a wheel that turns fast', () => {
  const rings = average(wheel(6, 0.1), 1);
  it('is solid at the hub and the rim, and part open between', () => {
    expect(rings[1].cover).toBe(1);
    const g = gap(rings);
    expect(rings[g[0]].r).toBeGreaterThan(0.18);
    expect(rings[g[1] - 1].r).toBeLessThan(0.92);
  });
  it('is as dense as its spokes cover the circle there', () => {
    const q = rings.find(r => r.r > 0.55);
    expect(q.cover).toBeCloseTo((6 * 0.1) / (2 * Math.PI * q.r), 1);
    expect(q.c[0]).toBeCloseTo(1);
    expect(q.c[1]).toBeCloseTo(0);
  });
  it('thicker spokes give a denser disc; a plain disc has nothing to blur', () => {
    const at = r => r.find(q => q.r > 0.55).cover;
    expect(at(average(wheel(6, 0.2), 1))).toBeGreaterThan(at(rings) * 1.6);
    expect(gap(average([{ geometry: new T.CircleGeometry(1, 60) }], 1))).toBe(null);
  });
  it('becomes flat rings between hub and rim, with that density', () => {
    const g = gap(rings),
      d = disc(rings, g),
      { position: p, color: c } = d.attributes;
    for (let i = 0; i < p.count; i++) {
      const r = Math.hypot(p.getX(i), p.getY(i));
      expect(r).toBeGreaterThan(0.15);
      expect(r).toBeLessThan(0.95);
      expect(c.getW(i)).toBeLessThanOrEqual(1);
    }
    const solid = disc(rings, [0, rings.length], [0, 0, 0]).attributes.color;
    for (let i = 0; i < solid.count; i++) expect(solid.getW(i)).toBe(1);
  });
});

describe('what spills over', () => {
  it('a lamp does, a white wall does not', () => {
    for (const k in BLOOM) {
      expect(before(1), k).toBeGreaterThan(BLOOM[k].from * 1.5);
      expect(before(0.86), k).toBeLessThan(BLOOM[k].from);
    }
  });
  it('a phone may try two of them at Quality, and that is kept', () => {
    const d = {},
      store = { get: (k, v) => d[k] ?? v, set: (k, v) => (d[k] = v) },
      q = createQuality({ touch: true, store });
    q.try(true);
    for (const [l, on] of [
      ['balanced', false],
      ['quality', true],
    ]) {
      q.pin(l);
      expect(q.get('bloom')).toBe(on);
      expect(q.get('blur')).toBe(on);
      expect(q.get('puddles')).toBe(false);
    }
    expect(createQuality({ touch: true, store }).extras).toBe(true);
    expect(createQuality({ touch: false, store }).extras, 'a computer has them anyway').toBe(false);
  });
  it('phones never ask for effects that nobody has tested there', () => {
    const q = createQuality({ touch: true });
    for (const l of ['performance', 'balanced', 'quality']) {
      q.pin(l);
      for (const k of ['bloom', 'blur', 'puddles']) expect(q.get(k)).toBe(false);
    }
  });
});
