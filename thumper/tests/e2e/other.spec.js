import { expect, test } from '@playwright/test';
import { open, go, clean, step } from './helpers.js';

test('sound: start, rev, choose another engine, play the game', async ({ page }) => {
  const errors = await open(page, { hash: 'sound' });
  await page.locator('#s-on').click();
  await expect(page.locator('#s-on')).toHaveText('Stop engine');
  await page.locator('#s-pick [data-s]').nth(5).click();
  await page.locator('#s-on').click();
  await expect(page.locator('#s-on')).toHaveText('Start engine');
  await page.locator('#g-go').click();
  await expect(page.locator('[data-a]')).toHaveCount(4);
  await page.locator('[data-a]').first().click();
  await expect(page.locator('#g-b .btn').last()).toHaveText('Next');
  clean(errors);
});

test('match: eight answers give a bike, which opens in the garage if it is in 3D', async ({ page }) => {
  const errors = await open(page, { hash: 'match' });
  await page.locator('#qgo').click();
  for (let i = 0; i < 8; i++) await page.locator('.ans button').first().click();
  await expect(page.locator('.rank li')).toHaveCount(7);
  await expect(page.locator('#again')).toBeVisible();
  clean(errors);
});

test('all bikes: compare, search, open one, drag strip', async ({ page }) => {
  const errors = await open(page, { hash: 'bikes' });
  await page.locator('[data-col="1"]').selectOption('speed400');
  await expect(page.locator('#spec tbody tr').first().locator('td').nth(1)).toContainText('37');
  await expect(page.locator('[data-lane] img')).toHaveCount(8);
  await expect
    .poll(() => page.evaluate(() => [...document.querySelectorAll('[data-lane] img')].filter(i => i.naturalWidth > 100).length))
    .toBe(8);
  await page.locator('#bq').fill('classic');
  await page.locator('#cards [data-b=classic350]').click();
  await expect(page.locator('#dlg h2')).toHaveText('Classic 350');
  await page.locator('#dg').click();
  await expect(page.locator('#gname')).toHaveText('Classic 350');
  clean(errors);
});

test('manual: an answer without any outside service, and the planner', async ({ page }) => {
  const errors = await open(page, { hash: 'manual' });
  await page.locator('#aq').fill('which engine oil and how much');
  await page.locator('#ab').click();
  await expect(page.locator('.msg.a')).toContainText('Engine oil');
  await page.locator('#p-odo').fill('12500');
  await expect(page.locator('#due')).toContainText('Due now');
  clean(errors);
});

test('history: build the first motorcycle and start it', async ({ page }) => {
  const errors = await open(page, { hash: 'history' });
  for (let i = 0; i < 5; i++) await page.locator('#fn').click();
  await step(page, 10);
  await expect(page.locator('#fs')).toHaveText('Step 6 of 6');
  await page.locator('#fn').click();
  await expect(page.locator('#fn')).toHaveText('Stop the engine');
  await go(page, 'manual');
  clean(errors);
});

test('wallpapers: preview and save', async ({ page }) => {
  const errors = await open(page, { hash: 'wallpapers' });
  await expect(page.locator('#wp img')).toHaveAttribute('src', /^data:image/);
  await page.locator('[data-f=laptop]').click();
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 100_000 }), page.locator('#wd').click()]);
  expect(dl.suggestedFilename()).toBe('cb350rs-dusk-laptop.png');
  clean(errors);
});
