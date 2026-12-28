import { describe, expect, it, vi } from 'vitest';
import { LEVELS, createQuality } from '../../src/core/quality.js';
import { advise, good, rate, text } from '../../src/features/graphics/report.js';

const shelf = (start = {}) => {
  const d = { ...start };
  return { d, get: (k, v) => d[k] ?? v, set: (k, v) => (d[k] = v) };
};

describe('quality levels', () => {
  it('start from the kind of device', () => {
    expect(createQuality({ touch: true }).level).toBe('balanced');
    expect(createQuality({ touch: false }).level).toBe('quality');
  });
  it.each([true, false])('never ask for more at a lower level (touch: %s)', touch => {
    const q = createQuality({ touch }),
      seen = LEVELS.map(l => (q.choose(l), ['ratio', 'lamp', 'far'].map(k => q.get(k)).concat(q.get('sun'))));
    for (let i = 1; i < seen.length; i++) seen[i].forEach((v, k) => expect(v).toBeGreaterThanOrEqual(seen[i - 1][k]));
  });
  it('the finest model is asked for by number, and that number is 0', () => {
    const q = createQuality({ touch: false });
    expect(q.get('lod')).toBe(0);
    q.choose('performance');
    expect(q.get('lod')).toBe(1);
  });
  it('auto steps down one level at a time, tells the page, and remembers', () => {
    const store = shelf(),
      q = createQuality({ touch: false, store, now: () => 1000 }),
      told = vi.fn();
    q.onChange(told);
    expect(q.struggle()).toBe(true);
    expect(q.struggle()).toBe(true);
    expect(q.struggle(), 'there is nothing below').toBe(false);
    expect(told.mock.calls.flat()).toEqual(['balanced', 'performance']);
    expect(createQuality({ touch: false, store, now: () => 2000 }).level).toBe('performance');
    expect(createQuality({ touch: false, store, now: () => 1000 + 8 * 864e5 }).level, 'a week later it tries again').toBe('quality');
  });
  it('a level somebody chose is left alone', () => {
    const store = shelf(),
      q = createQuality({ touch: true, store });
    q.choose('quality');
    expect(q.struggle()).toBe(false);
    expect(q.level).toBe('quality');
    expect(createQuality({ touch: true, store }).level).toBe('quality');
    q.choose('nonsense');
    expect(q.choice).toBe('auto');
  });
  it('the speed test can pin a level and let go again', () => {
    const q = createQuality({ touch: true });
    q.pin('performance');
    expect([q.level, q.choice, q.struggle()]).toEqual(['performance', 'auto', false]);
    q.settle('quality');
    expect(q.level).toBe('performance');
    q.pin(null);
    expect(q.level).toBe('quality');
  });
});

describe('the speed test', () => {
  const at = (fps, low = fps) => ({ fps, low, worst: 1000 / low }),
    all = r => ({ garage: r, apart: r, day: r, night: r });
  it('counts frames, and what the slowest ones felt like', () => {
    const r = rate([...Array(95).fill(16.7), ...Array(5).fill(50)]);
    expect(r).toEqual({ fps: 54, low: 20, worst: 50 });
    expect(rate([16, 17])).toBeNull();
    expect(rate([...Array(20).fill(20), 4000]).fps, 'a page put aside is not a slow frame').toBe(50);
  });
  it('recommends the best level that is good everywhere', () => {
    expect(good(at(60), true)).toBe(true);
    expect(good(at(60, 12), true)).toBe(false);
    expect(advise({ performance: all(at(60)), balanced: all(at(58)), quality: all(at(31)) }, true)).toBe('balanced');
    expect(advise({ performance: all(at(60)), balanced: { ...all(at(58)), night: at(20) }, quality: all(at(60)) }, true)).toBe(
      'performance',
    );
    expect(advise({ performance: all(at(60)), balanced: { stopped: true } }, true)).toBe('performance');
    expect(advise({ performance: all(at(9)) }, true)).toBe('performance');
  });
  it('writes a report that can be pasted', () => {
    const t = text({
      at: 0,
      version: 'x',
      device: 'a phone',
      card: 'Apple GPU',
      screen: '393 by 852',
      first: 2400,
      kb: 2100,
      levels: { performance: { ...all(at(60, 55)), memory: 88.4 }, balanced: { stopped: true } },
      advice: 'performance',
    });
    expect(t).toContain('First bike on screen after 2.4 s, 2.1 MB downloaded');
    expect(t).toContain('Performance: Garage, turning 60 (55)');
    expect(t).toContain('Graphics memory in the ride 88 MB');
    expect(t).toContain('Balanced: the page stopped here');
  });
});
