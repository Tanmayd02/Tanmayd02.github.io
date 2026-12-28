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
  expect(await page.evaluate(() => __t.S.looping())).toBe(true);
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
  expect(await page.evaluate(() => __t.S.looping())).toBe(true);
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
