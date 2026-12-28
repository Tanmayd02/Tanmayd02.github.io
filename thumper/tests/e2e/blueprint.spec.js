import { expect, test } from '@playwright/test';
import { open, go, clean, step, settle, BIKES } from './helpers.js';

test('see inside: every bike is joined up from piston to tyre, in every gear', async ({ page }) => {
  const errors = await open(page);
  for (const id of BIKES) {
    if (id !== BIKES[0]) await page.locator(`#gchips [data-bike=${id}]`).first().click();
    await settle(page);
    /* the letters come in their own small file */
    await page.waitForFunction(() => {
      let n = 0;
      Object.values(__t.G.bike.parts).forEach(p => p.traverse(o => (n += !!o.userData.decal)));
      return n >= 4;
    });
    const r = await page.evaluate(() => {
      const b = __t.G.bike,
        c = b.drive.centres,
        names = [];
      Object.values(b.parts).forEach(p => p.traverse(o => o.userData.decal && names.push(o.userData.pid)));
      return {
        has: ['clutch-pack', 'shift-drum', 'cush-drive', 'gearbox-input', 'gearbox-output', 'crankshaft'].filter(p => !b.parts[p]),
        names: [...new Set(names)].sort(),
        apart: { clutch: Math.hypot(c.clutch[0] - c.crank[0], c.clutch[1] - c.crank[1]) },
      };
    });
    expect(r.has, id).toEqual([]);
    expect(r.names, id).toEqual(['fuel-tank', 'side-panels']);
    expect(r.apart.clutch).toBeGreaterThan(0.08);
    expect(r.apart.clutch).toBeLessThan(0.2);
  }
  clean(errors);
});

test('see inside: the gear chosen sets how fast the wheel turns, and the clutch lets go', async ({ page }) => {
  const errors = await open(page);
  await page.locator('#t-xray').click();
  await step(page, 40);
  await expect(page.locator('#flow li')).toHaveCount(5);
  const drawn = () =>
    page.evaluate(() => {
      let n = 0;
      __t.G.bike.parts.crankshaft.traverse(o => o.isMesh && o.layers.mask & 1 && n++);
      return n;
    });
  expect(await drawn(), 'the crank is drawn once you look inside').toBeGreaterThan(0);
  const text = () => page.locator('#flow').textContent();
  const first = await text();
  /* one turn of the crank in first, and again in fifth */
  const wheel = () =>
    page.evaluate(() => {
      const b = __t.G.bike;
      let s = 0;
      for (let i = 0; i < 80; i++) b.drive.turn(0.4, 0.05, { primary: 2.095, final: 2.5, g: [3.071, 1.947, 1.407, 1.1, 0.9] });
      for (let i = 0; i < 20; i++) s += b.drive.turn(0.4, 0.05, { primary: 2.095, final: 2.5, g: [3.071, 1.947, 1.407, 1.1, 0.9] });
      return s / 8;
    });
  expect(await wheel()).toBeCloseTo(1 / (2.095 * 3.071), 4);
  await page.locator('#pane [data-gear="5"]').click();
  await step(page, 60);
  const fifth = await text();
  expect(fifth).not.toBe(first);
  expect(await wheel()).toBeCloseTo(1 / (2.095 * 0.9), 4);
  const kmh = s => +s.match(/at (\d+) km\/h/)[1];
  /* the CB350RS goes 3.071 / 0.9 times as fast in fifth as in first */
  expect(kmh(fifth) / kmh(first)).toBeGreaterThan(3.1);
  expect(kmh(fifth) / kmh(first)).toBeLessThan(3.8);
  await page.locator('#lever').click();
  await step(page, 60);
  await expect(page.locator('#flow')).toContainText('nothing passes');
  await expect(page.locator('#lever')).toHaveText('Let the clutch out');
  await page.locator('#lever').click();
  await step(page, 60);
  await expect(page.locator('#flow')).toContainText('Push on the road');
  for (const see of ['clutch', 'gearbox', 'wheel', 'engine', 'path']) {
    await page.locator(`#pane [data-see=${see}]`).click();
    await step(page, 6);
    await expect(page.locator(`#pane [data-see=${see}]`)).toHaveAttribute('aria-pressed', 'true');
  }
  /* leaving puts the bike back together in neutral */
  await page.locator('#t-xray').click();
  expect(await page.evaluate(() => __t.G.bike.drive.gear)).toBe(0);
  await step(page, 5);
  expect(await drawn(), 'a closed engine keeps its insides out of the picture budget').toBe(0);
  await page.evaluate(() => __t.G.isolate(['crankshaft']));
  await step(page, 5);
  expect(await drawn()).toBeGreaterThan(0);
  clean(errors);
});

test('blueprint: gears, clutch, revs and bikes all change the drawing', async ({ page }) => {
  const errors = await open(page, { hash: 'blueprint' });
  await expect(page.locator('.eng')).toHaveCount(3);
  await expect(page.locator('#main')).toContainText('Long stroke');
  await expect(page.locator('#main')).toContainText('Short stroke');
  await page.locator('#b-gears [data-gear="4"]').click();
  await expect(page.locator('#b-stages')).toContainText('Gear 4', { timeout: 10_000 });
  await page.locator('#b-cl').click();
  await expect(page.locator('#b-stages')).toContainText('Clutch pulled', { timeout: 10_000 });
  await expect(page.locator('#b-cl2')).toHaveText('Let the clutch out');
  await page.locator('#b-cl2').click();
  await expect(page.locator('#b-stages')).toContainText('Road speed', { timeout: 10_000 });
  await page.locator('#b-chips [data-bike=speed400]').click();
  await expect(page.locator('#b-gears button')).toHaveCount(7);
  await expect(page.locator('#b-powcap')).toContainText('12/34');
  await page.locator('#b-gears [data-gear="6"]').click();
  await page.locator('#b-chips [data-bike=meteor350]').click();
  await expect(page.locator('#b-gears button')).toHaveCount(6);
  await expect(page.locator('#b-gears [data-gear="5"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#b-diff thead th, #b-diff tr:first-child th')).not.toHaveCount(0);
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(wide, 'the page scrolls sideways').toBeLessThanOrEqual(0);
  clean(errors);
});

test('blueprint: stops drawing when told to, and when you leave', async ({ page }) => {
  const errors = await open(page, { hash: 'blueprint' });
  const frames = () =>
    page.evaluate(async () => {
      const a = __count.frames;
      await new Promise(r => setTimeout(r, 400));
      return __count.frames - a;
    });
  expect(await frames()).toBeGreaterThan(2);
  await page.locator('#b-run').click();
  await page.waitForTimeout(200);
  expect(await frames()).toBe(0);
  await page.locator('#b-run').click();
  await go(page, 'manual');
  await page.waitForTimeout(100);
  expect(await frames()).toBe(0);
  clean(errors);
});

test('blueprint: the data can be taken away', async ({ page }) => {
  await open(page, { hash: 'blueprint' });
  const [d] = await Promise.all([page.waitForEvent('download'), page.locator('#b-json').click()]);
  const chunks = [];
  for await (const c of await d.createReadStream()) chunks.push(c);
  const j = JSON.parse(Buffer.concat(chunks).toString());
  expect(j.bikes.map(b => b.id)).toEqual(BIKES);
  expect(j.bikes[2].teeth.gears.how).toBe('published');
  expect(j.bikes[2].previousEngine.stroke).toBe(64);
});
