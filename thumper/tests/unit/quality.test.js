import { describe, expect, it, vi } from 'vitest';
import { LEVELS, createQuality, guess } from '../../src/core/quality.js';
import { createPacer } from '../../src/core/pacer.js';
import { advise, good, rate, rescore, steady, text } from '../../src/features/graphics/report.js';

const shelf = (start = {}) => {
  const d = { ...start };
  return { d, get: (k, v) => d[k] ?? v, set: (k, v) => (d[k] = v) };
};

describe('quality levels', () => {
  it('start from the kind of device', () => {
    expect(createQuality({ touch: true }).level).toBe('balanced');
    const pc = card => {
      const q = createQuality({ touch: false });
      q.meet(card);
      return q.level;
    };
    expect(pc('ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)')).toBe('quality');
    expect(pc('ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)')).toBe('quality');
    expect(pc('ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11 vs_5_0 ps_5_0, D3D11)')).toBe('balanced');
    expect(pc('ANGLE (AMD, AMD Radeon(TM) Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)')).toBe('balanced');
    expect(pc('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)')).toBe('performance');
    expect(guess('')).toBe('balanced');
  });
  it('what was measured counts for more than the name of the card', () => {
    const store = shelf({ 'graphics-auto': { level: 'performance', at: 1000 } }),
      q = createQuality({ touch: false, store, now: () => 2000 });
    q.meet('NVIDIA GeForce RTX 4090');
    expect(q.level).toBe('performance');
  });
  it.each([true, false])('never ask for more at a lower level (touch: %s)', touch => {
    const q = createQuality({ touch }),
      seen = LEVELS.map(l => (q.choose(l), ['ratio', 'dots', 'lamp', 'far'].map(k => q.get(k)).concat(q.get('sun'))));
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
    q.meet('GeForce RTX');
    q.onChange(told);
    expect(q.struggle()).toBe(true);
    expect(q.struggle()).toBe(true);
    expect(q.struggle(), 'there is nothing below').toBe(false);
    expect(told.mock.calls.flat()).toEqual(['balanced', 'performance']);
    expect(createQuality({ touch: false, store, now: () => 2000 }).level).toBe('performance');
    expect(createQuality({ touch: false, store, now: () => 1000 + 8 * 864e5 }).level, 'a week later it tries again').toBe('balanced');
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

describe('the pacer', () => {
  const feed = (p, ms, secs) => {
    const out = [];
    for (let t = 0; t < secs * 1000; t += ms) {
      const k = p.frame(ms);
      if (k !== 1) out.push([Math.round(t), +k.toFixed(2)]);
    }
    return out;
  };
  it('leaves a smooth page alone, then tries a little more', () => {
    const l = feed(createPacer(), 16.7, 5);
    expect(l).toEqual([]);
    expect(feed(createPacer(), 16.7, 8)[0][1]).toBe(1.12);
  });
  it('acts within half a second when frames are late, more the later they are', () => {
    const at30 = feed(createPacer(), 33.4, 0.6)[0],
      at8 = feed(createPacer(), 130, 1)[0];
    expect(at30[0]).toBeLessThan(500);
    expect(at30[1]).toBeCloseTo(0.69, 1);
    expect(at8[0]).toBeLessThan(600);
    expect(at8[1]).toBe(0.6); // slower than eight a second: this used to be left alone
  });
  it('does not mind one long frame, or a tab put aside', () => {
    const p = createPacer();
    expect(feed(p, 16.7, 0.3)).toEqual([]);
    expect(p.frame(180)).toBe(1);
    expect(p.frame(60000)).toBe(1);
    expect(feed(p, 16.7, 3)).toEqual([]);
  });
  it('waits longer after a step up that was too much', () => {
    const p = createPacer(),
      first = feed(p, 16.7, 7);
    expect(first).toHaveLength(1);
    expect(feed(p, 34, 1.2)[0][1]).toBeLessThan(1);
    expect(feed(p, 16.7, 10), 'longer than before').toEqual([]);
    expect(feed(p, 16.7, 6)).toHaveLength(1);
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
    expect(advise({ performance: all(at(60)), balanced: { ...all(at(58)), night: at(20) } }, true)).toBe('performance');
    expect(advise({ performance: all(at(60)), balanced: { stopped: true } }, true)).toBe('performance');
    expect(advise({ performance: all(at(9)) }, true)).toBe('performance');
  });
  /* the figures an iPhone sent on 29 December 2026. The first scene stumbled once, and everything after it was smooth */
  const iphone = {
    performance: { garage: at(55, 20), apart: at(60, 49), day: at(60, 53), night: at(60, 50) },
    balanced: { garage: at(60, 49), apart: at(60, 48), day: at(60, 50), night: at(60, 52) },
    quality: { garage: at(60, 54), apart: at(60, 49), day: at(60, 49), night: at(60, 49) },
  };
  it('one stumble at a light level does not hide a heavier one that ran well', () => {
    expect(advise(iphone, true)).toBe('quality');
  });
  it('a result scored by the old rule is put right, and Auto with it, unless Auto has moved since', () => {
    const old = { speed: { at: 5e12, levels: iphone, advice: 'performance' } },
      now = () => 5e12 + 1000;
    let s = shelf({ ...old, 'graphics-auto': { level: 'performance', at: 5e12 } }),
      q = createQuality({ touch: true, store: s, now });
    rescore(s, q);
    expect([q.level, s.d.speed.advice, s.d['graphics-auto'].level]).toEqual(['quality', 'quality', 'quality']);
    s = shelf({ ...old, 'graphics-auto': { level: 'performance', at: 5e12 + 9e6 } });
    q = createQuality({ touch: true, store: s, now: () => 5e12 + 9e6 });
    rescore(s, q);
    expect([q.level, s.d.speed.advice]).toEqual(['performance', 'quality']);
  });
  it('knows when a page has stopped stumbling', () => {
    expect(steady(Array(50).fill(16.7))).toBe(true);
    expect(steady([...Array(50).fill(16.7), 180])).toBe(false);
    expect(steady([...Array(20).fill(50), 70]), 'slow, but even').toBe(true);
    expect(steady([16, 16])).toBe(false);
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
      steps: { code: 400, light: 700, model: 1500, bike: 2400, stands: 3200 },
      warm: { after: 2000, worst: 180 },
      levels: { performance: { ...all(at(60, 55)), memory: 88.4 }, balanced: { stopped: true } },
      advice: 'performance',
    });
    expect(t).toContain('First bike on screen after 2.4 s, 2.1 MB downloaded');
    expect(t).toContain('model 1.5 s, first picture of the bike 2.4 s, bike standing 3.2 s');
    expect(t).toContain('Running evenly 2.0 s after that, longest stop 180 ms');
    expect(t).toContain('Performance: Garage, turning 60 (55)');
    expect(t).toContain('Graphics memory in the ride 88 MB');
    expect(t).toContain('Balanced: the page stopped here');
  });
});
