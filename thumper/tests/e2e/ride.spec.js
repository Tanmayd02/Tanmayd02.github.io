import { expect, test } from '@playwright/test';
import { open, go, clean, step } from './helpers.js';

test('ride: pull away, brake, stop, and leave without a trace', async ({ page }) => {
  const errors = await open(page, { hash: 'ride' });
  await page.locator('[data-route=trail]').click();
  await page.locator('[data-time=night]').click();
  await page.locator('[data-wet="1"]').click();
  await page.locator('#go').click();
  await page.evaluate(() => (__t.RD.inp.thr = 0.8));
  await step(page, 200);
  expect(await page.evaluate(() => __t.RD.m.v)).toBeGreaterThan(5);
  await expect(page.locator('#h-s')).not.toHaveText('0');
  await page.evaluate(() => ((__t.RD.inp.thr = 0), (__t.RD.inp.brk = 1)));
  await step(page, 260);
  expect(await page.evaluate(() => __t.RD.m.v)).toBeLessThan(0.5);
  await page.keyboard.press('Escape');
  await expect(page.locator('#r-sum')).toContainText('Top speed');
  await page.locator('#go').click();
  const during = await page.evaluate(() => __count.listeners);
  await go(page, 'manual');
  expect(await page.evaluate(() => ({ on: __t.RD.on, fewer: __count.listeners }))).toEqual({ on: false, fewer: during - 3 });
  clean(errors);
});

test('ride: buttons work by touch', async ({ page, isMobile }) => {
  test.skip(!isMobile);
  const errors = await open(page, { hash: 'ride' });
  await page.locator('#go').click();
  const b = page.locator('[data-p=thr]');
  await b.dispatchEvent('pointerdown', { pointerId: 1 });
  expect(await page.evaluate(() => __t.RD.inp.thr)).toBe(1);
  await b.dispatchEvent('pointerup', { pointerId: 1 });
  expect(await page.evaluate(() => __t.RD.inp.thr)).toBe(0);
  clean(errors);
});

test('ride: Gurgaon has two sectors to leave from, two places for chai, and a map that follows', async ({ page }) => {
  const errors = await open(page, { hash: 'ride' });
  await expect(page.locator('[data-route=city]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#r-map')).toContainText('OpenStreetMap');
  const seen = new Set();
  for (const from of ['s32', 's39', 'cyber'])
    for (const to of ['s31', 'dhaba']) {
      await page.locator(`[data-from=${from}]`).click();
      await page.locator(`[data-to=${to}]`).click();
      seen.add(await page.locator('#r-map .go').getAttribute('d'));
      await step(page, 2);
    }
  expect(seen.size).toBe(6);
  await page.locator('[data-from=s32]').click();
  await page.locator('[data-to=s31]').click();
  await page.locator('#go').click();
  await page.evaluate(() => (__t.RD.inp.thr = 0.6));
  await step(page, 120);
  const at = () => page.locator('#h-m [data-me]').getAttribute('transform');
  const a = await at();
  expect(a).toMatch(/translate/);
  await expect(page.locator('#h-n')).toContainText(/Left|Right/);
  await step(page, 60);
  expect(await at()).not.toBe(a);
  await expect(page.locator('#h-d')).toContainText('to chai');
  /* roll up to the stall */
  await page.evaluate(() => {
    __t.RD.inp.thr = 0;
    __t.RD.inp.brk = 0;
    __t.RD.st.s = 1290;
    __t.RD.st.v = 6;
  });
  await step(page, 400);
  await expect(page.locator('#r-h')).toContainText('Chai in');
  await expect(page.locator('#r-sum')).toContainText('Sector 32 to Sector 31 market, 1.3 km');
  clean(errors);
});

test('ride: the choice of start and finish is kept, and other roads do not show it', async ({ page }) => {
  const errors = await open(page, { hash: 'ride' });
  await page.locator('[data-from=s39]').click();
  await page.locator('[data-to=dhaba]').click();
  await page.locator('[data-route=ghat]').click();
  await expect(page.locator('#r-from')).toBeHidden();
  await expect(page.locator('#r-map')).toBeEmpty();
  await expect(page.locator('#r-goal')).toBeVisible();
  await page.reload();
  await page.waitForFunction(() => window.__t?.router?.current === 'ride');
  await expect(page.locator('[data-from=s39]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-to=dhaba]')).toHaveAttribute('aria-pressed', 'true');
  clean(errors);
});
