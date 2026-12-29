import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { open, go, clean, ready, step, BIKES } from './helpers.js';

const meter = readFileSync(new URL('../../src/core/meter.js', import.meta.url), 'utf8').replace('export function', 'function');

test('graphics: a level can be chosen, is kept, and changes what is drawn', async ({ page, isMobile }) => {
  const errors = await open(page, { hash: 'graphics' });
  await expect(page.locator('[data-level]')).toHaveCount(4);
  await expect(page.locator('[data-level=auto]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-level=auto]')).toContainText(isMobile ? 'Balanced' : 'Quality');
  await page.locator('[data-level=performance]').click();
  await page.reload();
  await ready(page, 'graphics');
  await expect(page.locator('[data-level=performance]')).toHaveAttribute('aria-pressed', 'true');
  await go(page, 'ride');
  await page.evaluate(() => __t.S.pause(true));
  const at = () =>
    page.evaluate(() => {
      __t.S.step(0.016, 1);
      const sun = __t.RD.scene.children.find(o => o.isDirectionalLight);
      return { dots: +__t.S.ratio().toFixed(2), sun: sun.shadow.map.width };
    });
  const low = await at();
  await page.evaluate(() => __t.quality.choose('quality'));
  const high = await at();
  expect(high.sun).toBeGreaterThan(low.sun);
  expect(high.dots).toBeGreaterThanOrEqual(low.dots);
  clean(errors);
});

test('graphics: a laptop starts lower, and a computer without a graphics card lowest', async ({ page, browser, isMobile }) => {
  test.skip(isMobile);
  await open(page, { hash: 'graphics', card: 'ANGLE (Intel, Intel(R) UHD Graphics 620)' });
  await go(page, 'garage');
  expect(await page.evaluate(() => __t.quality.level)).toBe('balanced');
  const other = await (await browser.newContext()).newPage();
  await open(other, { card: 'Google SwiftShader' });
  expect(await other.evaluate(() => __t.quality.level)).toBe('performance');
});

test('graphics: slow frames soften the picture first, then lower the level', async ({ page, isMobile }) => {
  test.skip(isMobile);
  const errors = await open(page);
  /* the loop itself, fed with slow frames */
  const seen = await page.evaluate(async () => {
    const real = window.requestAnimationFrame,
      Q = __t.quality,
      from = Q.level;
    let next = null,
      t = performance.now();
    window.requestAnimationFrame = f => ((next = f), 1);
    performance.now = () => t;
    __t.S.pause(false);
    for (let i = 0; i < 400 && Q.level === from; i++) {
      const f = next;
      f((t += 60));
    }
    const r = { from, to: Q.level, kept: JSON.parse(localStorage.thumper).data['graphics-auto'].level };
    window.requestAnimationFrame = real;
    __t.S.pause(true);
    return r;
  });
  expect(seen).toEqual({ from: 'quality', to: 'balanced', kept: 'balanced' });
  clean(errors);
});

test('graphics: the light comes back after the graphics card was reset', async ({ page }) => {
  const errors = await open(page);
  const bright = () =>
    page.evaluate(() => {
      for (let i = 0; i < 2; i++) __t.S.step(0.0001, 1);
      const g = __t.S.R.getContext(),
        w = g.drawingBufferWidth,
        h = g.drawingBufferHeight,
        a = new Uint8Array(4 * w * h);
      g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, a);
      let s = 0;
      for (let i = 0; i < a.length; i += 4) s += a[i] + a[i + 1] + a[i + 2];
      return s / (w * h);
    });
  const reset = () =>
    page.evaluate(async () => {
      const x = __t.S.R.getContext().getExtension('WEBGL_lose_context');
      x.loseContext();
      await new Promise(r => setTimeout(r, 100));
      const seen = __t.S.R.getContext().isContextLost();
      const back = new Promise(r => __t.S.canvas.addEventListener('webglcontextrestored', r, { once: true }));
      x.restoreContext();
      await back;
      await new Promise(r => setTimeout(r, 1500));
      return seen;
    });
  const before = await bright();
  expect(await reset()).toBe(true);
  expect(Math.abs((await bright()) - before) / before).toBeLessThan(0.04);
  clean(errors);
});

test('graphics: memory does not grow however often you change bikes and sections', async ({ page, isMobile }) => {
  test.slow();
  await page.addInitScript(meter + ';window.__m = meter();');
  const errors = await open(page);
  const round = async () => {
    for (const id of isMobile ? BIKES.slice(0, 4) : BIKES) {
      await page.locator(`#gchips [data-bike=${id}]`).first().click();
      await page.evaluate(async () => {
        for (let i = 0; i < 300 && __t.G.busy; i++) {
          for (let k = 0; k < 4; k++) __t.S.step(0.033, i, true);
          await new Promise(r => setTimeout(r, 15));
        }
        __t.S.step(0.016, 1);
      });
    }
    await go(page, 'ride');
    await page.evaluate(() => __t.S.step(0.016, 1));
    const ride = await page.evaluate(() => __m.held(__t.S.R.getContext()));
    await go(page, 'garage');
    await page.evaluate(() => __t.S.step(0.016, 1));
    return { ride, garage: await page.evaluate(() => __m.held(__t.S.R.getContext())) };
  };
  await round();
  const a = await round(),
    b = await round();
  expect(b.garage.total).toBeLessThanOrEqual(a.garage.total + 2);
  expect(b.ride.total).toBeLessThanOrEqual(a.ride.total + 2);
  /* what the plan promised */
  expect(b.ride.total).toBeLessThan(isMobile ? 130 : 250);
  clean(errors);
});

test('graphics: a speed test that took the page down says so when it comes back', async ({ page }) => {
  const errors = await open(page, { hash: 'graphics' });
  await page.evaluate(() => {
    const q = { fps: 60, low: 50, worst: 20 };
    sessionStorage.setItem(
      'thumper-test',
      JSON.stringify({
        v: 1,
        first: 2000,
        kb: 2000,
        levels: { performance: { garage: q, apart: q, day: q, night: q, memory: 80 } },
        now: 'balanced',
      }),
    );
  });
  await page.reload();
  await ready(page, 'graphics');
  await expect(page.locator('.speed tbody tr')).toHaveCount(2);
  await expect(page.locator('.speed')).toContainText('The page stopped here');
  await expect(page.locator('#q-last')).toContainText('Best level here: Performance');
  expect(await page.evaluate(() => sessionStorage.getItem('thumper-test'))).toBeNull();
  await expect(page.locator('.testing')).toHaveCount(0);
  clean(errors);
});

test('graphics: a phone can try the computer effects, a computer has them already', async ({ page, isMobile }) => {
  const errors = await open(page, { hash: 'graphics' });
  const box = page.locator('#q-try');
  await expect(box).toHaveCount(isMobile ? 1 : 0);
  if (isMobile) {
    await box.check();
    await page.locator('[data-level=quality]').click();
    await page.reload();
    await ready(page, 'graphics');
    await expect(box).toBeChecked();
    await go(page, 'ride');
    await page.evaluate(() => {
      __t.S.pause(true);
      document.querySelector('[data-time=night]').click();
      document.querySelector('#go').click();
      for (let i = 0; i < 6; i++) __t.S.step(0.016, i * 0.016);
    });
    expect(await page.evaluate(() => [__t.quality.get('bloom'), __t.S.effects.broken])).toEqual([true, false]);
  }
  clean(errors);
});
