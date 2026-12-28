import { expect, test } from '@playwright/test';
import { open, go, clean, step, BIKES } from './helpers.js';

test('all eight bikes load, come apart and go back exactly', async ({ page }) => {
  const errors = await open(page);
  for (const id of BIKES) {
    await page.locator(`#gchips [data-bike=${id}]`).click();
    const r = await page.evaluate(() => {
      const G = __t.G,
        P = G.bike.parts,
        a = document.querySelector('#apart');
      const run = n => {
        for (let i = 0; i < n; i++) __t.S.step(0.05, i, true);
      };
      const far = () => Math.max(...Object.values(P).map(p => p.position.length()));
      const slide = v => {
        a.value = v;
        a.oninput({ target: a });
        a.onchange();
        run(160);
      };
      const finite = Object.values(P).every(p => {
        let ok = true;
        p.traverse(o => {
          if (o.geometry) {
            o.geometry.computeBoundingBox();
            const b = o.geometry.boundingBox;
            ok &&= Number.isFinite(b.min.x + b.max.y + b.max.z);
          }
        });
        return ok;
      });
      const out = { id: G.bike.id, parts: Object.keys(P).length, start: far(), finite };
      slide(100);
      out.apart = far();
      slide(0);
      out.back = far();
      out.listed = document.querySelectorAll('#plist [data-part]').length;
      return out;
    });
    expect(r.id).toBe(id);
    expect(r.finite, id).toBe(true);
    expect(r.parts, id).toBeGreaterThan(55);
    expect(r.listed, id + ': every part is in the list').toBe(r.parts);
    expect(r.start).toBeLessThan(0.001);
    expect(r.apart).toBeGreaterThan(0.5);
    expect(r.back, id + ' did not go back together').toBeLessThan(0.002);
  }
  clean(errors);
});

test('pick a part, look inside, start the engine, search', async ({ page }) => {
  const errors = await open(page);
  await page.locator('#find').fill('piston');
  await page.locator('[data-part=piston]').click();
  await expect(page.locator('.card h3').first()).toHaveText('Piston');
  await step(page, 5);
  await page.locator('#pback').click();
  await page.locator('#t-xray').click();
  await expect(page.locator('.four li')).toHaveCount(4);
  await step(page, 40);
  await expect(page.locator('.four li.on')).toHaveCount(1);
  await page.locator('#t-run').click();
  await expect(page.locator('#t-run span')).toHaveText('Stop');
  await page.locator('#t-run').click();
  await expect(page.locator('#t-run span')).toHaveText('Start');
  clean(errors);
});

test('paint is kept after a reload, and can be reset', async ({ page }) => {
  const errors = await open(page);
  const colour = () => page.evaluate(() => __t.G.bike.M.paint.color.getHexString());
  const factory = await colour();
  await page.locator('#t-paint').click();
  await page.locator('[data-k=color][data-v="#1c4f9c"]').click();
  expect(await colour()).toBe('1c4f9c');
  await page.reload();
  await page.waitForFunction(() => window.__t?.G?.bike);
  await page.evaluate(() => __t.S.pause(true));
  expect(await colour()).toBe('1c4f9c');
  await page.locator('#t-paint').click();
  await page.locator('#preset').click();
  expect(await colour()).toBe(factory);
  clean(errors);
});

test('settings saved by the old version are still there', async ({ page }) => {
  const errors = await open(page, {
    storage: {
      'thumper-bike': '"meteor350"',
      'thumper-cm': '181',
      'thumper-paint': '{"meteor350":{"color":"#2f7d78","finish":"matt"}}',
      'thumper-three': '["hness","bullet350","speed400"]',
      'thumper-plan-cb350rs': '{"odo":"9100","last":"6000","mo":"500"}',
      'thumper-best-ghat': '{"cb350rs":{"t":201,"s":94}}',
    },
  });
  await expect(page.locator('#gname')).toHaveText('Meteor 350');
  expect(await page.evaluate(() => __t.G.bike.M.paint.color.getHexString())).toBe('2f7d78');
  await go(page, 'sit');
  await expect(page.locator('#cm')).toHaveValue('181');
  await go(page, 'bikes');
  await expect(page.locator('[data-col="0"]')).toHaveValue('hness');
  await go(page, 'ride');
  await expect(page.locator('#r-best')).toContainText('CB350RS 3:21 (smooth 94)');
  await go(page, 'manual');
  await page.locator('#mchips [data-bike=cb350rs]').click();
  await expect(page.locator('#p-odo')).toHaveValue('9100');
  clean(errors);
});

test('a bike can be saved as .glb and loaded back; a wrong file is refused politely', async ({ page }) => {
  const errors = await open(page);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('#glbsave').click()]);
  expect(dl.suggestedFilename()).toBe('cb350rs.glb');
  await page
    .locator('#glbfile')
    .setInputFiles({ name: 'photo.glb', mimeType: 'model/gltf-binary', buffer: Buffer.from('this is not a model at all') });
  await expect(page.locator('#toast')).toHaveText('That is not a .glb or .gltf file.');
  errors.length = 0; // the refusal above is logged on purpose
  await page.locator('#glbfile').setInputFiles(
    await dl.path().then(async p => ({
      name: 'cb350rs.glb',
      mimeType: 'model/gltf-binary',
      buffer: await (await import('node:fs/promises')).readFile(p),
    })),
  );
  await expect(page.locator('#toast')).toContainText('Loaded');
  expect(await page.evaluate(() => __t.G.hasCustom)).toBe(true);
  await page.locator('#glbclear').click();
  expect(await page.evaluate(() => __t.G.hasCustom)).toBe(false);
  clean(errors);
});
