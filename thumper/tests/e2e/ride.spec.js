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
