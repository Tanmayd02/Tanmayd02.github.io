import { describe, expect, it } from 'vitest';
import { BIKES } from '../../src/data/bikes.js';
import { GARAGE } from '../../src/data/garage.js';
import { DRIVE, chainOf } from '../../src/data/drivetrain.js';
import { GEO } from '../../src/models/procedural/geometry.js';
import { belt, meshAt } from '../../src/models/procedural/drivetrain.js';
import { ENGINES, worked } from '../../src/features/blueprint/facts.js';
import { pinHeight, squish } from '../../src/features/blueprint/engine.js';
import { PARTS } from '../../src/data/parts.js';
import { PATH } from '../../src/data/assemblies.js';

const places = v => (String(v).split('.')[1] || '').length;

describe('tooth counts', () => {
  it.each(GARAGE)('%s: every counted pair gives the printed ratio', id => {
    const D = DRIVE[id],
      R = BIKES[id].ratios;
    expect(D.gears.teeth).toHaveLength(R.g.length);
    D.gears.teeth.forEach(([a, b], i) => expect((b / a).toFixed(places(R.g[i])), `gear ${i + 1}`).toBe(R.g[i].toFixed(places(R.g[i]))));
    expect(D.primary.teeth[1] / D.primary.teeth[0]).toBeCloseTo(R.primary, 2);
    if (D.final.teeth) expect(D.final.teeth[1] / D.final.teeth[0]).toBeCloseTo(R.final, 2);
  });
  it.each(['cb350rs', 'meteor350'])('%s: the derived pairs are the only ones that fit between the two shafts', id => {
    const pairs = DRIVE[id].gears.teeth,
      sums = pairs.map(([a, b]) => a + b);
    BIKES[id].ratios.g.forEach((r, i) => {
      const fits = [];
      for (let a = 9; a < 46; a++)
        for (let b = 9; b < 50; b++)
          if ((b / a).toFixed(3) === r.toFixed(3) && a + b >= Math.min(...sums) - 3 && a + b <= Math.max(...sums) + 3) fits.push([a, b]);
      expect(fits, `gear ${i + 1}`).toEqual([pairs[i]]);
    });
  });
  it('says for every count where it comes from', () => {
    for (const d of Object.values(DRIVE))
      for (const k of ['primary', 'gears', 'final']) expect(['published', 'derived', 'drawn']).toContain(d[k].how);
  });
});

describe('from crank to tyre', () => {
  const r = BIKES.cb350rs.ratios;
  it('slows the turning by the ratio and raises the pull by the same', () => {
    const q = chainOf(r, 1, 3000, 30, 0.32);
    expect(q.total).toBeCloseTo(r.primary * r.g[0] * r.final, 9);
    expect(q.wheel.rpm * q.total).toBeCloseTo(3000, 6);
    expect(q.wheel.nm / q.total).toBeCloseTo(30, 9);
    /* no power appears or vanishes on the way */
    for (const k of ['input', 'output', 'wheel']) expect(q[k].rpm * q[k].nm, k).toBeCloseTo(3000 * 30, 4);
  });
  it('sends nothing to the wheel in neutral', () => {
    expect(chainOf(r, 0, 3000, 30, 0.32)).toMatchObject({ kmh: 0, push: 0, total: 0 });
  });
});

describe('the drawings', () => {
  it('put teeth into gaps, never onto each other', () => {
    for (const [a, b] of [
      [14, 43],
      [19, 37],
      [31, 88],
    ])
      for (const dir of [0, 0.7, -2]) {
        /* along the line between the centres one gear has a tooth where the other has a gap */
        const first = ((dir * a) / (2 * Math.PI)) % 1,
          second = (((dir + Math.PI - meshAt(a, b, dir)) * b) / (2 * Math.PI)) % 1;
        const off = Math.abs((((first + second) % 1) + 1) % 1);
        expect(off).toBeCloseTo(0.5, 6);
      }
  });
  it('close the chain around its sprockets', () => {
    const q = belt([
      [0, 0, 0.03],
      [0.5, 0.02, 0.09],
    ]);
    expect(JSON.stringify(q)).not.toMatch(/null|NaN/);
  });
  it('move the piston by exactly the stroke', () => {
    for (const { bike } of ENGINES) {
      const s = BIKES[bike].spec,
        st = s.stroke / 2,
        rod = s.stroke * 1.9;
      expect(pinHeight(0, st, rod) - pinHeight(Math.PI, st, rod)).toBeCloseTo(s.stroke, 9);
      expect((s.stroke + squish(s)) / squish(s)).toBeCloseTo(s.cr, 9);
    }
  });
  it('show one engine per family, and cover all eight bikes', () => {
    const shown = ENGINES.map(e => DRIVE[e.bike].family);
    expect(new Set(shown).size).toBe(3);
    for (const id of GARAGE) expect(shown).toContain(DRIVE[id].family);
  });
});

describe('long stroke and short stroke', () => {
  const shape = id => worked(BIKES[id].spec).shape;
  it('is what the page says it is', () => {
    expect(shape('cb350rs')).toBeCloseTo(1.29, 2);
    expect(shape('meteor350')).toBeCloseTo(1.19, 2);
    expect(shape('scrambler400x')).toBeCloseTo(0.63, 2);
    for (const e of ENGINES) expect(e.kind).toBe(shape(e.bike) > 1 ? 'Long stroke' : 'Short stroke');
  });
  it('the Triumphs are under 350 cc, and the old engine is kept as history', () => {
    for (const id of ['scrambler400x', 'speed400']) {
      const { spec: s, was } = BIKES[id];
      expect(s.cc).toBeLessThan(350);
      expect(worked(s).swept).toBeCloseTo(s.cc, 0);
      expect(was.cc).toBeGreaterThan(390);
      expect(was.stroke).toBeGreaterThan(s.stroke);
    }
  });
});

describe('the power path', () => {
  it('names real parts, crank first and tyre last', () => {
    for (const s of PATH) for (const id of s.parts) expect(PARTS[id], `${s.name}: ${id}`).toBeTruthy();
    expect(PATH[0].parts).toContain('piston');
    expect(PATH.at(-1).parts).toContain('rear-tyre');
    const all = PATH.flatMap(s => s.parts);
    expect(new Set(all).size).toBe(all.length);
    expect(all).toEqual(expect.arrayContaining(['crankshaft', 'clutch-pack', 'shift-drum', 'chain', 'cush-drive']));
  });
  it('fits the clutch inside every engine', () => {
    for (const id of GARAGE) expect(GEO[id].clutch, id).toHaveLength(2);
  });
});
