import { expect } from '@playwright/test';

/* Counts what a page must not pile up: renderers, global listeners and queued frames. Also stops our own frames,
   because drawing in software is slow; tests step the scene by hand. */
export async function open(page, { hash = '', storage, live = false, card = 'NVIDIA GeForce RTX 3060' } = {}) {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => m.type() === 'error' && !/ERR_|Failed to load resource/.test(m.text()) && errors.push(m.text()));
  /* the machine that runs the tests has no graphics card, and Auto would start at the lowest level */
  await page.addInitScript(name => {
    const P = WebGL2RenderingContext.prototype,
      ask = P.getParameter;
    P.getParameter = function (k) {
      return k === 0x9246 ? name : ask.call(this, k);
    };
  }, card);
  await page.addInitScript(s => {
    if (s && !sessionStorage.seeded) {
      sessionStorage.seeded = 1;
      for (const k in s) localStorage.setItem(k, s[k]);
    }
    const c = (window.__count = { gl: 0, listeners: 0, frames: 0 });
    const get = HTMLCanvasElement.prototype.getContext;
    const seen = new WeakSet();
    HTMLCanvasElement.prototype.getContext = function (k, ...a) {
      if (/webgl/.test(k) && !seen.has(this)) (seen.add(this), c.gl++);
      return get.call(this, k, ...a);
    };
    for (const t of [window, document]) {
      const live = new Set(),
        key = (n, f, o) => n + '|' + (f.__id ??= Math.random()) + '|' + !!(o === true || o?.capture),
        add = t.addEventListener.bind(t),
        rm = t.removeEventListener.bind(t);
      t.addEventListener = (n, f, o) => (f && !o?.once && !live.has(key(n, f, o)) && (live.add(key(n, f, o)), c.listeners++), add(n, f, o));
      t.removeEventListener = (n, f, o) => (f && live.delete(key(n, f, o)) && c.listeners--, rm(n, f, o));
    }
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = f => (c.frames++, raf(f));
  }, storage);
  await page.goto('./' + (hash && '#' + hash));
  await ready(page, hash || 'garage');
  if (!live) {
    await page.evaluate(() => __t.S.pause(true));
    if (id0(hash) === 'garage') await settle(page);
  }
  return errors;
}
const id0 = hash => hash || 'garage';
export async function ready(page, id) {
  await page.waitForFunction(
    i =>
      window.__t?.router?.current === i &&
      document.querySelector('#main .band, #main .quiz, #main .stage') &&
      !document.querySelector('#main .making, #main #go:disabled'),
    id,
    { timeout: 60_000 },
  );
}
export async function go(page, id) {
  await page.evaluate(i => (location.hash = i), id);
  await ready(page, id);
  if (id === 'garage' && (await page.evaluate(() => !__t.S.looping()))) await settle(page);
}
export const step = (page, n = 30, dt = 0.033) =>
  page.evaluate(
    ([n, dt]) => {
      for (let i = 0; i < n; i++) __t.S.step(dt, i * dt, true);
    },
    [n, dt],
  );
/* runs the scene until a bike change has finished. The model may still be on its way, so it also lets real time pass */
export const settle = page =>
  page.evaluate(async () => {
    const run = n => {
      for (let i = 0; i < n; i++) __t.S.step(0.033, i * 0.033, true);
    };
    for (let i = 0; i < 300 && (!__t.G?.bike || __t.G.busy); i++) {
      run(4);
      await new Promise(r => setTimeout(r, 30));
    }
    run(60);
  });
export const clean = errors => expect(errors).toEqual([]);
export const SECTIONS = ['garage', 'blueprint', 'sit', 'ride', 'sound', 'match', 'bikes', 'manual', 'history', 'wallpapers', 'graphics'];
export const BIKES = ['cb350rs', 'meteor350', 'scrambler400x', 'hness', 'classic350', 'bullet350', 'hunter350', 'speed400'];
