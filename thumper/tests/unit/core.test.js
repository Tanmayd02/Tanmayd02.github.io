import { describe, expect, it, vi } from 'vitest';
import { createScope } from '../../src/core/lifecycle.js';
import { createLoop } from '../../src/core/loop.js';
import { createAssets } from '../../src/core/assets.js';
import { createRouter } from '../../src/app/router.js';

const clock = () => {
  let id = 0;
  const q = new Map();
  return {
    q,
    performance: { now: () => 0 },
    requestAnimationFrame: f => (q.set(++id, f), id),
    cancelAnimationFrame: i => void q.delete(i),
    tick(t) {
      const l = [...q.values()];
      q.clear();
      l.forEach(f => f(t));
    },
  };
};

describe('scope', () => {
  it('undoes everything once, in order, even if one step fails', () => {
    const s = createScope(),
      log = [],
      err = vi.spyOn(console, 'error').mockImplementation(() => {});
    s.onLeave(
      () => log.push(1),
      () => {
        throw new Error('x');
      },
      () => log.push(3),
    );
    s.close();
    s.close();
    expect(log).toEqual([1, 3]);
    expect(err).toHaveBeenCalledTimes(1);
    err.mockRestore();
  });
  it('removes listeners it added', () => {
    const t = new EventTarget(),
      f = vi.fn(),
      s = createScope();
    s.listen(t, 'x', f);
    t.dispatchEvent(new Event('x'));
    s.close();
    t.dispatchEvent(new Event('x'));
    expect(f).toHaveBeenCalledTimes(1);
  });
  it('undoes late arrivals at once', () => {
    const s = createScope(),
      f = vi.fn();
    s.close();
    s.onLeave(f);
    expect(f).toHaveBeenCalledTimes(1);
  });
});

describe('frame loop', () => {
  it('has no frame queued until a view is shown, or after it goes', () => {
    const c = clock(),
      draw = vi.fn(),
      l = createLoop(draw, c);
    l.allow('tab', true);
    expect(c.q.size).toBe(0);
    l.allow('view', true);
    l.allow('view', true);
    expect(c.q.size).toBe(1);
    c.tick(16);
    expect(draw).toHaveBeenCalledTimes(1);
    expect(c.q.size).toBe(1);
    l.allow('view', false);
    expect(c.q.size).toBe(0);
    expect(l.running).toBe(false);
  });
  it('stops when the tab is hidden and resumes without one huge step', () => {
    const c = clock(),
      steps = [],
      l = createLoop(dt => steps.push(dt), c);
    l.allow('view', true);
    l.allow('tab', false);
    expect(c.q.size).toBe(0);
    c.performance.now = () => 60000;
    l.allow('tab', true);
    c.tick(60016);
    expect(steps).toEqual([0.016]);
  });
  it('keeps going after an error in one frame', () => {
    const c = clock(),
      l = createLoop(() => {
        throw new Error('x');
      }, c);
    l.allow('view', true);
    expect(() => c.tick(16)).toThrow();
    expect(c.q.size).toBe(1);
  });
});

describe('asset manager', () => {
  it('builds once and shares one request', async () => {
    const a = createAssets(),
      build = vi.fn(() => ({})),
      get = vi.fn(async () => 7);
    expect(a.get('bike:a', build)).toBe(a.get('bike:a', build));
    expect(build).toHaveBeenCalledTimes(1);
    expect(await Promise.all([a.load('light:x', get), a.load('light:x', get)])).toEqual([7, 7]);
    expect(get).toHaveBeenCalledTimes(1);
  });
  it('lets a failed load be tried again', async () => {
    const a = createAssets(),
      get = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(1);
    await expect(a.load('light:x', get)).rejects.toThrow('offline');
    expect(await a.load('light:x', get)).toBe(1);
  });
  it('frees the oldest that nobody is showing', () => {
    const a = createAssets(),
      gone = [];
    for (const k of ['a', 'b', 'c', 'd'])
      a.get(
        'bike:' + k,
        () => k,
        v => gone.push(v),
      );
    a.hold('garage', 'bike:a');
    a.trim('bike', 2);
    expect(gone).toEqual(['b', 'c']);
    expect(a.drop('bike:a')).toBe(false);
    a.hold('garage', 'bike:d');
    expect(a.drop('bike:a')).toBe(true);
  });
});

describe('router', () => {
  const make = more => {
    const log = [],
      win = new EventTarget();
    win.location = { hash: '' };
    const sec = id => ({
      load: async () => ({
        default: {
          id,
          mount(s) {
            log.push('+' + id);
            s.onLeave(() => log.push('-' + id));
            if (id === 'bad') throw new Error('broken');
          },
        },
      }),
    });
    const failed = vi.fn();
    const r = createRouter({
      sections: {
        home: sec('home'),
        a: sec('a'),
        b: sec('b'),
        bad: sec('bad'),
        lost: {
          load: async () => {
            throw new Error('404');
          },
        },
      },
      home: 'home',
      outlet: {},
      failed,
      win,
      ...more?.(log),
    });
    const go = h => {
      win.location.hash = h;
      win.dispatchEvent(new Event('hashchange'));
      return new Promise(q => setTimeout(q, 5));
    };
    return { log, r, go, failed };
  };
  it('answers a tap at once and lets the page show it before the work starts', async () => {
    let go2;
    const { r, go, log } = make(log => ({
      asked: id => log.push('?' + id),
      pause: () => new Promise(q => (go2 = q)),
    }));
    r.start();
    await go('#a');
    const early = go2;
    await go('#b');
    expect(log).toEqual(['?home', '?a', '?b']);
    early();
    await new Promise(q => setTimeout(q, 5));
    expect(log).toEqual(['?home', '?a', '?b']); // no longer wanted
    go2();
    await new Promise(q => setTimeout(q, 5));
    expect(log).toEqual(['?home', '?a', '?b', '+b']);
  });
  it('opens home for an empty or unknown address', async () => {
    const { r, go } = make();
    await r.start();
    expect(r.current).toBe('home');
    await go('#nope');
    expect(r.current).toBe('home');
  });
  it('closes the old section before opening the new one', async () => {
    const { r, go, log } = make();
    await r.start();
    await go('#a');
    await go('#b');
    expect(log).toEqual(['+home', '-home', '+a', '-a', '+b']);
  });
  it('opens only the last of several quick choices', async () => {
    const { r, go, log } = make();
    await r.start();
    go('#a');
    go('#b');
    await go('#home');
    expect(log).toEqual(['+home', '-home', '+home']);
  });
  it('listens once however often it is started, and not after stop', async () => {
    const { r, go, log } = make();
    await r.start();
    await r.start();
    log.length = 0;
    await go('#a');
    expect(log).toEqual(['-home', '+a']);
    r.stop();
    await go('#b');
    expect(log).toEqual(['-home', '+a', '-a']);
  });
  it('cleans up a section that breaks half way, reports it, and can move on', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {}),
      { r, go, log, failed } = make();
    await r.start();
    await go('#bad');
    expect(log.slice(-2)).toEqual(['+bad', '-bad']);
    await go('#lost');
    expect(failed).toHaveBeenCalledTimes(2);
    await go('#a');
    expect(r.current).toBe('a');
    err.mockRestore();
  });
});
