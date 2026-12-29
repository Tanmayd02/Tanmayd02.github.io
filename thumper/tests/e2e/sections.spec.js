import { expect, test } from '@playwright/test';
import { open, go, clean, step, SECTIONS } from './helpers.js';

test('every section opens, fits the screen and logs no error', async ({ page }) => {
  const errors = await open(page);
  for (const id of SECTIONS) {
    await go(page, id);
    if (['garage', 'sit', 'ride', 'history'].includes(id)) await step(page, 3);
    await expect(page.locator('#main h1').first(), id).toBeVisible();
    await expect(page.locator('#nav a[aria-current=page]'), id).toHaveCount(1);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      id + ' is wider than the screen',
    ).toBeLessThanOrEqual(0);
    const blank = await page.evaluate(() => [...document.images].filter(i => i.src && i.complete && !i.naturalWidth).length);
    expect(blank, id + ' has a broken picture').toBe(0);
  }
  clean(errors);
});

test('each section opens straight from its address', async ({ page }) => {
  for (const id of ['manual', 'sound', 'history']) {
    const errors = await open(page, { hash: id });
    await expect(page.locator('#main h1').first()).toBeVisible();
    clean(errors);
  }
});

test('going round and round leaves nothing behind', async ({ page }) => {
  const errors = await open(page);
  const lap = async () => {
    for (const id of [...SECTIONS.slice(1), 'garage']) await go(page, id);
    await page.waitForTimeout(1200); // the wallpapers let go of their bikes
    await page.evaluate(() => __t.S.step(0.016, 1)); // and the garage puts its own on the card
    return page.evaluate(() => ({
      gl: __count.gl,
      listeners: __count.listeners,
      canvases: document.querySelectorAll('canvas.gl').length,
      geometries: __t.S.R.info.memory.geometries,
      bikes: __t.assets.keys('bike').length,
    }));
  };
  await lap();
  const two = await lap();
  await lap();
  const four = await lap();
  expect(four.gl).toBe(1);
  expect(four.canvases).toBe(1);
  expect(four.listeners).toBe(two.listeners);
  expect(four.bikes).toBeLessThanOrEqual(8);
  /* the finest model may or may not have arrived yet, and has a few more. A leak would be hundreds */
  expect(four.geometries).toBeLessThanOrEqual(two.geometries + 30);
  clean(errors);
});

test('a page with no 3D view asks for no frames', async ({ page }) => {
  const errors = await open(page, { live: true });
  await expect.poll(() => page.evaluate(() => __t.S.looping())).toBe(true); // it rests while a view is being prepared
  await go(page, 'manual');
  const n = await page.evaluate(async () => {
    const wait = ms => new Promise(r => setTimeout(r, ms));
    await wait(400);
    const a = __count.frames;
    await wait(800);
    return { frames: __count.frames - a, looping: __t.S.looping() };
  });
  expect(n).toEqual({ frames: 0, looping: false });
  await go(page, 'sit');
  await expect.poll(() => page.evaluate(() => __t.S.looping())).toBe(true); // it rests while a view is being prepared
  clean(errors);
});

test('quick clicking ends on the last choice only', async ({ page }) => {
  const errors = await open(page);
  await page.evaluate(ids => ids.forEach(i => (location.hash = i)), ['sit', 'ride', 'bikes', 'history', 'manual']);
  await page.waitForFunction(() => __t.router.current === 'manual');
  await page.waitForTimeout(500);
  await expect(page.locator('#main h1').first()).toHaveText('Ask the manual');
  await expect(page.locator('canvas.gl')).toHaveCount(0);
  clean(errors);
});

test('a section that cannot load says so and the rest still works', async ({ page }) => {
  await page.route(/assets\/(manual|features-manual|index)[^/]*\.js/, (r, q) => (/manual/.test(q.url()) ? r.abort() : r.continue()));
  await open(page);
  await page.evaluate(() => (location.hash = 'manual'));
  // it reloads once in case the build is new, then explains
  await expect(page.locator('#main h1')).toHaveText('This section did not load', { timeout: 30_000 });
  await page.evaluate(() => __t.S.pause(true));
  await go(page, 'sound');
  await expect(page.locator('#main h1').first()).toBeVisible();
});

test('two fingers or two quick taps never zoom the page while you handle a bike', async ({ page }) => {
  const errors = await open(page);
  for (const id of ['garage', 'ride', 'sit', 'match', 'blueprint', 'wallpapers']) {
    await go(page, id);
    const loose = await page.evaluate(() => {
      /* what a finger may do is what every box above it allows as well */
      const zooms = el => {
        for (let e = el; e; e = e.parentElement) {
          const t = getComputedStyle(e).touchAction;
          if (t !== 'auto' && t !== 'manipulation' && !/pinch-zoom/.test(t)) return false;
        }
        return true;
      };
      const all = [...document.querySelectorAll('.stage, .stage *')];
      return { html: getComputedStyle(document.documentElement).touchAction, loose: all.filter(zooms).map(e => e.id || e.className) };
    });
    expect(loose, id).toEqual({ html: 'manipulation', loose: [] });
  }
  clean(errors);
});

test('coming back to the tab draws again, and nothing is drawn while it is away', async ({ page }) => {
  const errors = await open(page, { live: true });
  const r = await page.evaluate(async () => {
    const drawn = () => __t.S.R.info.render.frame,
      wait = ms => new Promise(q => setTimeout(q, ms)),
      away = h => {
        Object.defineProperty(document, 'hidden', { value: h, configurable: true });
        Object.defineProperty(document, 'visibilityState', { value: h ? 'hidden' : 'visible', configurable: true });
        document.dispatchEvent(new Event('visibilitychange'));
      };
    away(true);
    await wait(700);
    const a = drawn();
    await wait(500);
    const b = drawn();
    away(false);
    for (let i = 0; i < 100 && drawn() === b; i++) await wait(50);
    return { away: b - a, back: drawn() > b };
  });
  expect(r).toEqual({ away: 0, back: true });
  clean(errors);
});

test('pages that only show bikes have their pictures at once; only a bike you painted is drawn', async ({ page }) => {
  const errors = await open(page, { hash: 'bikes', storage: { 'thumper-paint': '{"hunter350":{"color":"#2f7d78","finish":"matt"}}' } });
  const pics = () =>
    page.evaluate(() => {
      const all = [...document.querySelectorAll('[data-lane] img')];
      return { empty: all.filter(i => !i.src).length, drawn: all.filter(i => i.src.startsWith('data:')).map(i => i.dataset.side) };
    });
  expect((await pics()).empty).toBe(0);
  await expect.poll(pics, { timeout: 60_000 }).toEqual({ empty: 0, drawn: ['hunter350'] });
  clean(errors);
});
