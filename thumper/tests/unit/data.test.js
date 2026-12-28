import { describe, expect, it } from 'vitest';
import { BIKES } from '../../src/data/bikes.js';
import { GARAGE, MAIN } from '../../src/data/garage.js';
import { PARTS, SYSTEMS } from '../../src/data/parts.js';
import { OTHERS } from '../../src/data/others.js';
import { REAL } from '../../src/data/owners.js';
import { ALL } from '../../src/data/catalogue.js';
import { QUIZ, PERSONAS } from '../../src/data/quiz.js';
import { GEO, FAM } from '../../src/models/procedural/geometry.js';
import { MAIN_SOUND } from '../../src/audio/engine.js';

const IDS = ['cb350rs', 'meteor350', 'scrambler400x', 'hness', 'classic350', 'bullet350', 'hunter350', 'speed400'];

describe('the eight bikes', () => {
  it('are all here, with the three main ones first', () => {
    expect(GARAGE).toEqual(IDS);
    expect(MAIN).toEqual(IDS.slice(0, 3));
    expect(Object.keys(BIKES).sort()).toEqual([...IDS].sort());
  });
  it.each(IDS)('%s has everything the site reads', id => {
    const b = BIKES[id];
    for (const k of ['name', 'maker', 'full', 'paintName', 'mark', 'verdict']) expect(b[k], k).toBeTruthy();
    for (const k of [
      'cc',
      'bore',
      'stroke',
      'cr',
      'kw',
      'pRpm',
      'nm',
      'tRpm',
      'red',
      'idle',
      'kg',
      'seat',
      'tank',
      'gears',
      'travelF',
      'travelR',
      'len',
      'wb',
    ])
      expect(b.spec[k], k).toBeGreaterThan(0);
    expect(b.ratios.g).toHaveLength(b.spec.gears);
    expect([...b.ratios.g].sort((x, y) => y - x)).toEqual(b.ratios.g);
    expect(GEO[id] && FAM[id] && MAIN_SOUND[id]).toBeTruthy();
  });
  it.each(IDS)('%s: bore and stroke give the stated capacity', id => {
    const s = BIKES[id].spec;
    expect(Math.abs((Math.PI / 4) * (s.bore / 10) ** 2 * (s.stroke / 10) - s.cc)).toBeLessThan(2);
    expect(GEO[id].bore * 1000).toBeCloseTo(s.bore, 1);
    expect(GEO[id].stroke * 1000).toBeCloseTo(s.stroke, 1);
  });
  it('give a service interval above zero for every item of the main three', () => {
    for (const id of MAIN) for (const [n, km] of BIKES[id].service.items) expect(km, `${id} ${n}`).toBeGreaterThan(0);
  });
});

describe('the rest of the data', () => {
  it('has unique ids', () => {
    const o = OTHERS.map(b => b.id);
    expect(new Set(o).size).toBe(o.length);
    expect(ALL).toHaveLength(MAIN.length + OTHERS.length);
  });
  it('describes every part fully and files it under a known system', () => {
    for (const [id, p] of Object.entries(PARTS)) {
      expect(p, id).toHaveLength(5);
      expect(SYSTEMS, id).toContain(p[1]);
    }
  });
  it('gives a well-formed https source for every owner report', () => {
    for (const r of Object.values(REAL)) for (const i of r.issues) expect(new URL(i[3]).protocol).toBe('https:');
    for (const id of MAIN) for (const [, u] of BIKES[id].src) expect(new URL(u).protocol).toBe('https:');
  });
  it('scores the quiz only on known traits', () => {
    const t = Object.keys(BIKES.cb350rs.traits);
    for (const q of QUIZ) for (const [, s] of q.a) for (const k of Object.keys(s)) expect(t).toContain(k);
    for (const p of PERSONAS) expect(t).toEqual(expect.arrayContaining([p[0], p[1]]));
  });
});
