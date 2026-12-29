/* The detailed models: that they arrive, behave like the drawn ones, free their memory, and are not missed when they fail. */
import { expect, test } from '@playwright/test';
import { open, go, clean, step, settle } from './helpers.js';

const press = (page, s) => page.locator(s).first().click();
const MODEL = /assets\/model[^/]*\.js/;
const info = page =>
  page.evaluate(() => {
    const { geometries, textures } = __t.S.R.info.memory;
    return { id: __t.G.bike.id, lod: __t.G.bike.lod, detailed: !!__t.G.bike.detailed, geometries, textures };
  });
const finest = page =>
  page.evaluate(async () => {
    for (let i = 0; i < 600 && __t.G.bike.lod !== 0; i++) {
      __t.S.step(0.033, i, true);
      await new Promise(r => setTimeout(r, 50));
    }
  });

test('the CB350RS arrives detailed, then sharpens without anyone noticing', async ({ page, isMobile }) => {
  const errors = await open(page);
  expect(await info(page)).toMatchObject({ id: 'cb350rs', detailed: true });
  await press(page, '[data-eye="fuel-tank"]');
  await press(page, '#t-paint');
  await press(page, '[data-k=color][data-v="#1c4f9c"]');
  if (!isMobile) {
    await finest(page);
    expect((await info(page)).lod).toBe(0);
  } else {
    await page.waitForTimeout(2500);
    await step(page, 10);
    expect((await info(page)).lod, 'phones keep the middle level').toBe(1);
  }
  await step(page, 5);
  /* what the visitor had chosen is still so on the finer model */
  expect(await page.evaluate(() => [__t.G.bike.parts['fuel-tank'].visible, __t.G.bike.M.paint.color.getHexString()])).toEqual([
    false,
    '1c4f9c',
  ]);
  clean(errors);
});

test('sharpening while the bike is in pieces leaves it in pieces, and it still goes back', async ({ page, isMobile }) => {
  test.skip(isMobile, 'phones do not fetch the finest model');
  const errors = await open(page);
  await press(page, '[data-stop="1"]');
  await finest(page);
  await step(page, 140);
  const far = () => page.evaluate(() => Math.max(...Object.values(__t.G.bike.parts).map(p => p.position.length())));
  expect(await far()).toBeGreaterThan(0.5);
  await press(page, '#t-back');
  await step(page, 160);
  expect(await far()).toBe(0);
  clean(errors);
});

test('a detailed model that will not load leaves the drawn bike, fully usable, and says so', async ({ page }) => {
  await page.route(MODEL, r => r.abort());
  const errors = await open(page);
  await expect(page.locator('#toast')).toContainText('did not load');
  expect(await info(page)).toMatchObject({ id: 'cb350rs', detailed: false });
  await press(page, '[data-stop="1"]');
  await step(page, 140);
  expect(await page.evaluate(() => __t.G.amount)).toBe(1);
  await press(page, '#t-back');
  await press(page, '#t-paint');
  await press(page, '[data-k=color][data-v="#1c4f9c"]');
  expect(await page.evaluate(() => __t.G.bike.M.paint.color.getHexString())).toBe('1c4f9c');
  await press(page, '[data-tab=parts]'); // on a phone the open paint panel covers the other bikes
  await press(page, '#gchips [data-bike=meteor350]');
  await settle(page);
  expect((await info(page)).id).toBe('meteor350');
  for (const id of ['sit', 'ride']) {
    await go(page, id);
    await step(page, 3);
    await expect(page.locator('#main h1').first()).toBeVisible();
  }
  clean(errors);
});

test('a slow connection shows the drawn bike first and swaps the detailed one in when it comes', async ({ page }) => {
  let letGo;
  const held = new Promise(r => (letGo = r));
  await page.route(MODEL, async r => (await held, r.continue()));
  const errors = await open(page);
  expect(await info(page)).toMatchObject({ id: 'cb350rs', detailed: false });
  await press(page, '#t-paint');
  await press(page, '[data-k=color][data-v="#1c4f9c"]');
  letGo();
  await page.waitForFunction(() => __t.G.bike.detailed, null, { timeout: 60_000 });
  await step(page, 5);
  expect(await page.evaluate(() => __t.G.bike.M.paint.color.getHexString())).toBe('1c4f9c');
  clean(errors);
});

test('switching back and forth gives the graphics memory back', async ({ page }) => {
  const errors = await open(page);
  const lap = async () => {
    for (const id of ['meteor350', 'hness', 'classic350', 'bullet350', 'hunter350', 'speed400', 'cb350rs']) {
      await press(page, `#gchips [data-bike=${id}]`);
      await settle(page);
    }
    await page.evaluate(async () => {
      for (let i = 0; i < 200 && __t.G.bike.lod !== 0 && !matchMedia('(pointer: coarse)').matches; i++) {
        __t.S.step(0.033, i, true);
        await new Promise(r => setTimeout(r, 50));
      }
      __t.S.step(0.033, 0, true);
    });
    return info(page);
  };
  await lap();
  const a = await lap(),
    b = await lap(),
    c = await lap();
  expect(c.geometries).toBeLessThanOrEqual(Math.max(a.geometries, b.geometries) + 5);
  expect(c.textures).toBeLessThanOrEqual(Math.max(a.textures, b.textures) + 2);
  clean(errors);
});

test('only the bike on show is downloaded', async ({ page, isMobile }) => {
  const asked = new Set();
  page.on('request', q => MODEL.test(q.url()) && asked.add(q.url()));
  const errors = await open(page, { storage: { 'thumper-bike': '"meteor350"' } });
  expect(await info(page)).toMatchObject({ id: 'meteor350', detailed: true });
  if (!isMobile) await finest(page);
  await step(page, 60);
  expect(asked.size, 'the middle level, and on a computer the finest').toBeLessThanOrEqual(isMobile ? 1 : 2);
  clean(errors);
});
