import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GARAGE } from '../../src/data/garage.js';
import { PATHS } from '../../src/data/gurgaon.js';
import { WIDTH, layRoad, widthAt } from '../../src/features/ride/roads.js';
import { block, circle, strike, touch } from '../../src/features/ride/solids.js';
import { smooth } from '../../src/features/ride/score.js';
import { PLACE } from '../../src/models/names.js';

const nodes = f => {
  const b = readFileSync(new URL(`../../src/assets/${f}`, import.meta.url));
  return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')).nodes.map(n => n.name);
};

describe('how wide the road is', () => {
  it.each(Object.entries(PATHS))('%s never narrows or widens in a step', (_, p) => {
    const road = layRoad(p),
      all = Object.values(WIDTH);
    for (let s = 0; s < road.length; s += 2) {
      const w = widthAt(road, s);
      expect(w).toBeGreaterThanOrEqual(Math.min(...all));
      expect(w).toBeLessThanOrEqual(Math.max(...all));
      expect(Math.abs(w - widthAt(road, s + 2))).toBeLessThan(1.2);
    }
  });
});

describe('things in the way', () => {
  it('a pole pushes you straight out', () => {
    const q = touch(circle(0, 0, 0.2, 'a pole'), 0.4, 0, 0.3);
    expect(q.depth).toBeCloseTo(0.1, 6);
    expect([q.nx, q.nz]).toEqual([1, 0]);
    expect(touch(circle(0, 0, 0.2, 'a pole'), 0.6, 0, 0.3)).toBeNull();
  });
  it('a turned car pushes you out sideways to its own side', () => {
    const car = block(10, 5, Math.PI / 2, 2, 0.9, 'a car'); // facing along z
    expect(touch(car, 11.1, 5, 0.3)).toMatchObject({ nx: expect.closeTo(1, 6), nz: expect.closeTo(0, 6), depth: expect.closeTo(0.1, 6) });
    expect(touch(car, 10, 7.2, 0.3)).toMatchObject({ nz: expect.closeTo(1, 6) });
    expect(touch(car, 10.8, 5, 0.3), 'from inside, by the nearest side').toMatchObject({ nx: expect.closeTo(1, 6) });
  });
  it('knows how hard you hit it, and that a car going the same way is hit less hard', () => {
    const bike = { x: 0, z: 0, psi: 0 },
      car = block(2.9, 0, 0, 2, 0.9, 'a car');
    expect(strike([car], bike, 10)).toMatchObject({ closing: expect.closeTo(10, 6), front: true });
    expect(strike([Object.assign(car, { vx: 8 })], bike, 10).closing).toBeCloseTo(2, 6);
    expect(strike([car], { ...bike, x: -3 }, 10)).toBeNull();
  });
});

it('every fall costs a quarter of the score', () => {
  const ride = falls => smooth({ jerk: 0, time: 200, hits: 0, bott: 0, off: 0, falls });
  expect([0, 1, 2, 5].map(ride)).toEqual([100, 75, 50, 0]);
});

it('every bike has its two names cut in metal', () => {
  const words = nodes('models/names.glb');
  expect(Object.keys(PLACE).sort()).toEqual([...GARAGE].sort());
  for (const id of GARAGE) expect(words).toEqual(expect.arrayContaining([id, PLACE[id].tank[0]]));
});
it('every vehicle and every person at the stall is in the file', () => {
  const kinds = ['hatch', 'suv', 'auto', 'bus', 'truck', 'scooter', 'moped', 'hatch-lo', 'suv-lo', 'stand', 'sit', 'cot', 'counter'];
  expect(nodes('ride/cars.glb')).toEqual(expect.arrayContaining(kinds));
});
