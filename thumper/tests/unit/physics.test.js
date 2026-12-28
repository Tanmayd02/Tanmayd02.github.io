import { describe, expect, it } from 'vitest';
import { torque, ratio, kmhPer1000, machine, sprint } from '../../src/physics/machine.js';
import { smooth } from '../../src/features/ride/score.js';
import { checkModel } from '../../src/models/check-model.js';
import { BIKES } from '../../src/data/bikes.js';
import { GARAGE } from '../../src/data/garage.js';

describe('engine and gearbox', () => {
  it.each(GARAGE)('%s makes its published torque and power at the published revs', id => {
    const s = BIKES[id].spec;
    expect(Math.abs(torque(id, s.tRpm) - s.nm) / s.nm).toBeLessThan(0.03);
    expect(Math.abs((torque(id, s.pRpm) * s.pRpm) / 9549 - s.kw) / s.kw).toBeLessThan(0.03);
  });
  it.each(GARAGE)('%s goes faster per rev in each higher gear', id => {
    const g = BIKES[id].ratios.g.map((_, i) => kmhPer1000(id, i + 1));
    expect([...g].sort((a, b) => a - b)).toEqual(g);
    const r = BIKES[id].ratios;
    expect(ratio(id, 1)).toBeCloseTo(r.primary * r.final * r.g[0], 6);
  });
  it.each(GARAGE)('%s: the drag strip run is sane', id => {
    const r = sprint(id, 24);
    expect(r.t100).toBeGreaterThan(3);
    expect(r.t100).toBeLessThan(25);
    expect(r.q).toBeGreaterThan(12);
    expect(r.q).toBeLessThan(22);
    for (let i = 1; i < r.out.length; i++) expect(r.out[i][1]).toBeGreaterThanOrEqual(r.out[i - 1][1]);
  });
  it('the lighter, stronger 400 beats the 350s', () => {
    expect(sprint('scrambler400x', 24).q).toBeLessThan(sprint('cb350rs', 24).q);
  });
  it('is the same for the same input', () => expect(sprint('cb350rs', 24).q).toBe(sprint('cb350rs', 24).q));
  it('builds a machine for every bike', () => GARAGE.forEach(id => expect(machine(id)).toBeTruthy()));
});

describe('ride score', () => {
  const ride = o => smooth({ jerk: 0, time: 200, hits: 0, bott: 0, off: 0, ...o });
  it('is 100 for a perfect ride and never leaves 0 to 100', () => {
    expect(ride({})).toBe(100);
    expect(ride({ jerk: 1e6, hits: 50 })).toBe(0);
  });
  it('drops for jerks, close calls and leaving the road', () => {
    expect(ride({ jerk: 16 })).toBeGreaterThan(ride({ jerk: 170 }));
    expect(ride({ hits: 1 })).toBe(85);
    expect(ride({ off: 5 })).toBe(90);
  });
});

describe('imported models', () => {
  const glb = (magic, v, len, size = 32) => {
    const b = new ArrayBuffer(size),
      d = new DataView(b);
    d.setUint32(0, magic, true);
    d.setUint32(4, v, true);
    d.setUint32(8, len, true);
    return b;
  };
  it('accepts a glTF 2 binary', () => expect(checkModel('a.glb', glb(0x46546c67, 2, 32))).toBe('glb'));
  it('accepts text glTF', () => expect(checkModel('a.gltf', new TextEncoder().encode(' {"asset":{}}').buffer)).toBe('gltf'));
  it.each([
    ['empty', new ArrayBuffer(0)],
    ['not a model', glb(1, 2, 32)],
    ['old version', glb(0x46546c67, 1, 32)],
    ['cut short', glb(0x46546c67, 2, 9999)],
  ])('refuses a file that is %s', (_, b) => expect(() => checkModel('a.glb', b)).toThrow(/^That /));
});
