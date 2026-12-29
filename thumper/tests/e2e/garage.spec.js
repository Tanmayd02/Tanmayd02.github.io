import { expect, test } from '@playwright/test';
import { open, go, clean, step, settle, BIKES } from './helpers.js';

const press = (page, s) => page.locator(s).first().click();

test('all eight bikes load, come apart and go back exactly', async ({ page }) => {
  const errors = await open(page);
  for (const id of BIKES) {
    if (id !== BIKES[0]) await press(page, `#gchips [data-bike=${id}]`);
    await settle(page);
    await expect(page.locator(`#gchips [data-bike=${id}]`)).toHaveAttribute('aria-pressed', 'true');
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
      const out = { id: G.bike.id, busy: G.busy, parts: Object.keys(P).length, start: far(), finite };
      slide(100);
      out.apart = far();
      slide(0);
      out.back = far();
      document
        .querySelectorAll('[data-fold][aria-expanded=false]')
        .forEach(b => document.querySelector(`[data-fold=${b.dataset.fold}]`).click());
      out.listed = document.querySelectorAll('#plist [data-part]').length;
      return out;
    });
    expect(r.id).toBe(id);
    expect(r.busy).toBe(false);
    expect(r.finite, id).toBe(true);
    expect(r.parts, id).toBeGreaterThan(55);
    expect(r.listed, id + ': every part is in the list').toBe(r.parts);
    expect(r.start).toBeLessThan(0.001);
    expect(r.apart).toBeGreaterThan(0.5);
    expect(r.back, id + ' did not go back together').toBe(0);
  }
  clean(errors);
});

test('changing your mind halfway through a switch gives the last bike chosen', async ({ page }) => {
  const errors = await open(page);
  await press(page, '#gchips [data-bike=meteor350]');
  await step(page, 6);
  await press(page, '#gchips [data-bike=hness]');
  await step(page, 14);
  await press(page, '#gchips [data-bike=scrambler400x]');
  await settle(page);
  expect(await page.evaluate(() => [__t.G.bike.id, __t.G.busy, __t.G.bike.root.parent.position.x])).toEqual(['scrambler400x', false, 0]);
  await expect(page.locator('#gname')).toHaveText('Scrambler 400 X');
  /* and leaving in the middle of one */
  await press(page, '#gchips [data-bike=cb350rs]');
  await step(page, 6);
  await go(page, 'sit');
  await go(page, 'garage');
  await settle(page);
  expect(await page.evaluate(() => __t.G.bike.id)).toBe('cb350rs');
  await expect(page.locator('#plist [data-part]').first()).toBeVisible();
  clean(errors);
});

test('every part can be chosen from the list, and a tap on the bike picks what is under it', async ({ page }) => {
  const errors = await open(page);
  const bad = await page.evaluate(() => {
    const G = __t.G,
      out = [];
    for (const id of Object.keys(G.bike.parts)) {
      const f = document.querySelector('#find');
      f.value = '';
      f.oninput({ target: f });
      let b = document.querySelector(`[data-part=${id}]`);
      if (!b) {
        document
          .querySelectorAll('[data-fold][aria-expanded=false]')
          .forEach(q => document.querySelector(`[data-fold=${q.dataset.fold}]`).click());
        b = document.querySelector(`[data-part=${id}]`);
      }
      b.click();
      __t.S.step(0.03, 0, true);
      __t.S.step(0.03, 0, true); // the overlay draws every other frame
      if (G.sel !== id || !document.querySelector('.crumb') || !document.querySelector(`[data-c=${id}].on`)) out.push(id);
      document.querySelector('#pback').click();
    }
    return out;
  });
  expect(bad).toEqual([]);
  await settle(page);
  const at = await page.evaluate(() => {
    scrollTo(0, 0);
    const G = __t.G,
      t = G.bike.parts['fuel-tank'];
    /* the steps above draw nothing, so bring every position up to date */
    G.camera.updateMatrixWorld(true);
    G.bike.root.updateWorldMatrix(true, true);
    let box = null;
    t.traverse(o => {
      if (!o.isMesh) return;
      o.geometry.computeBoundingBox();
      const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);
      box = box ? box.union(b) : b;
    });
    const p = box.getCenter(G.camera.position.clone()).project(G.camera),
      r = document.querySelector('canvas.gl').getBoundingClientRect();
    return [r.left + ((p.x + 1) / 2) * r.width, r.top + ((1 - p.y) / 2) * r.height];
  });
  await page.mouse.click(...at);
  await expect(page.locator('.crumb + h3')).toHaveText('Fuel tank');
  clean(errors);
});

test('the three stops, the play button and put back', async ({ page }) => {
  const errors = await open(page);
  const amount = () => page.evaluate(() => __t.G.amount);
  await press(page, '[data-stop="0.5"]');
  await step(page, 120);
  expect(await amount()).toBe(0.5);
  await expect(page.locator('[data-stop="0.5"]')).toHaveAttribute('aria-pressed', 'true');
  expect(await page.locator('.tag[display=inline]').count()).toBeGreaterThan(8); // assemblies are named
  await press(page, '#t-back');
  await step(page, 120);
  expect(await amount()).toBe(0);
  await expect(page.locator('#t-back')).toBeHidden();
  await press(page, '#t-play');
  await step(page, 45);
  const half = await amount();
  expect(half).toBeGreaterThan(0.2);
  expect(half).toBeLessThan(0.8);
  await step(page, 100);
  expect(await amount()).toBe(1);
  await expect(page.locator('#t-play')).toContainText('Put together');
  await press(page, '#t-play');
  await step(page, 150);
  expect(await amount()).toBe(0);
  clean(errors);
});

test('hide parts, show only some, and bring them back', async ({ page }) => {
  const errors = await open(page);
  const solid = () =>
    page.evaluate(() => Object.entries(__t.G.bike.parts).filter(([, p]) => p.visible && p.children[0].castShadow !== undefined).length);
  const total = await solid();
  await press(page, '[data-eye="fuel-tank"]');
  expect(await page.evaluate(() => __t.G.bike.parts['fuel-tank'].visible)).toBe(false);
  expect(await solid()).toBe(total - 1);
  await press(page, '[data-eye="fuel-tank"]');
  expect(await solid()).toBe(total);
  for (const name of ['Engine', 'Gearbox', 'Suspension', 'Brakes', 'Chassis', 'Electrics']) {
    await press(page, `[data-only="${name}"]`);
    await expect(page.locator(`[data-only="${name}"]`)).toHaveAttribute('aria-pressed', 'true');
    expect(await page.evaluate(() => __t.G.only.size)).toBeGreaterThan(2);
  }
  await press(page, '[data-only="Electrics"]');
  expect(await page.evaluate(() => __t.G.only)).toBe(null);
  await press(page, '[data-solo=engine]');
  await step(page, 4);
  await press(page, '#t-back');
  expect(await page.evaluate(() => [__t.G.only, __t.G.hidden.size])).toEqual([null, 0]);
  clean(errors);
});

test('pick a part, look inside, choose the glass, start the engine, search', async ({ page }) => {
  const errors = await open(page);
  await page.locator('#find').fill('piston');
  await press(page, '[data-part=piston]');
  await expect(page.locator('.crumb + h3')).toHaveText('Piston');
  await step(page, 5);
  await press(page, '#pback');
  await press(page, '#t-xray');
  await expect(page.locator('.four li')).toHaveCount(4);
  await step(page, 40);
  await expect(page.locator('.four li.on')).toHaveCount(1);
  await press(page, '[data-glass=body]');
  expect(await page.evaluate(() => __t.G.glass)).not.toContain('body');
  await press(page, '#t-run');
  await expect(page.locator('#t-run')).toContainText('Stop');
  await press(page, '#t-run');
  await expect(page.locator('#t-run')).toContainText('Start');
  await press(page, '#t-xray');
  expect(await page.evaluate(() => __t.G.glass)).toBe(null);
  clean(errors);
});

test('the camera goes to each view and the bike stays in the picture', async ({ page }) => {
  const errors = await open(page);
  const inView = () =>
    page.evaluate(() => {
      const G = __t.G,
        V = G.camera.position.constructor,
        g = G.bike.geo;
      /* the outside edges of both wheels */
      return [
        [-g.wb / 2 - g.Rr, g.Rr],
        [g.wb / 2 + g.Rf, g.Rf],
      ].every(([x, y]) => {
        const p = new V(x, y, 0).project(G.camera);
        return Math.abs(p.x) < 1.001 && Math.abs(p.y) < 1.001;
      });
    });
  await step(page, 60);
  expect(await inView()).toBe(true);
  for (const v of ['right', 'left', 'front', 'rear', 'top', 'three']) {
    await press(page, '#t-more');
    await press(page, `[data-look=${v}]`);
    await step(page, 60);
    expect(await inView(), v).toBe(true);
  }
  await press(page, '#t-dims');
  await step(page, 60);
  expect(await inView(), 'measure').toBe(true);
  await expect(page.locator('.dim').first()).toContainText('Wheelbase 1,441 mm');
  await press(page, '#t-dims');
  /* full screen and back */
  await press(page, '#t-full');
  await step(page, 60);
  expect(await inView(), 'full screen').toBe(true);
  await expect(page.locator('#t-play')).toBeHidden();
  await press(page, '#t-full');
  await expect(page.locator('#t-play')).toBeVisible();
  /* keys do what the mouse does */
  await page.locator('canvas.gl').focus();
  const x = () => page.evaluate(() => __t.G.camera.position.x);
  await step(page, 60);
  const before = await x();
  await page.keyboard.press('ArrowRight');
  expect(await x()).not.toBeCloseTo(before, 2);
  clean(errors);
});

test('each area has its own paint; compare shows factory only while held', async ({ page }) => {
  const errors = await open(page);
  const hex = m => page.evaluate(k => __t.G.bike.M[k].color.getHexString(), m);
  const factory = await hex('paint'),
    side = await hex('panel');
  await press(page, '#t-paint');
  await press(page, '[data-k=color][data-v="#1c4f9c"]');
  expect(await hex('panel'), 'panels follow the tank').toBe('1c4f9c');
  await press(page, '[data-zone=panel]');
  await press(page, '[data-k=panel][data-v="#e4e1d8"]');
  await press(page, '[data-zone=rim]');
  await page.locator('#phex').fill('c9a');
  await page.locator('#phex').press('Enter');
  expect(await hex('rim')).toBe('cc99aa');
  await page.locator('#phex').fill('nonsense');
  await page.locator('#phex').press('Enter');
  await expect(page.locator('#phex')).toHaveValue('#cc99aa');
  expect([await hex('paint'), await hex('panel')]).toEqual(['1c4f9c', 'e4e1d8']);
  await page.locator('#pcmp').dispatchEvent('pointerdown', { pointerId: 1 });
  expect([await hex('paint'), await hex('panel')]).toEqual([factory, side]);
  await page.locator('#pcmp').dispatchEvent('pointerup', { pointerId: 1 });
  expect([await hex('paint'), await hex('panel')]).toEqual(['1c4f9c', 'e4e1d8']);
  await press(page, '[data-zone=panel]');
  await press(page, '[data-same]');
  expect(await hex('panel')).toBe('1c4f9c');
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
  await settle(page);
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
  await page.locator('[data-route=ghat]').click();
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

test('on a small phone the bike is clear of its name and every button is on the screen', async ({ page, isMobile }) => {
  test.skip(!isMobile);
  await page.setViewportSize({ width: 393, height: 688 }); // an iPhone 15 with the browser's own bars
  const errors = await open(page);
  const look = () =>
    page.evaluate(() => {
      const box = q => document.querySelector(q).getBoundingClientRect(),
        name = box('#gname'),
        view = box('.stage canvas'),
        cam = __t.G.camera;
      let top = 1e9,
        low = 0;
      const see = p => view.top + ((1 - p.project(cam).y) / 2) * view.height,
        V = cam.position.constructor,
        g = __t.G.bike.geo;
      for (const m of ['handlebar', 'mirrors'].map(k => __t.G.bike.parts[k]).filter(Boolean))
        m.traverseVisible(o => {
          if (!o.isMesh) return;
          o.updateWorldMatrix(true, false);
          const at = o.geometry.attributes.position;
          for (let i = 0; i < at.count; i += 3) top = Math.min(top, see(new V().fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld)));
        });
      for (let a = 0; a < 6.3; a += 0.1)
        for (const z of [-0.05, 0.05])
          for (const [x, r] of [
            [-g.wb / 2, g.Rr],
            [g.wb / 2, g.Rf],
          ])
            low = Math.max(low, see(new V(x + Math.cos(a) * r, r + Math.sin(a) * r, z)));
      return { gap: top - name.bottom, room: view.bottom - low };
    });
  const r = await look();
  expect(r.gap, 'the bike is under its name').toBeGreaterThan(0);
  expect(r.gap).toBeLessThan(300);
  expect(r.room, 'the tyre is cut off').toBeGreaterThan(0);
  for (const id of ['t-more', 't-back']) await expect(page.locator('#' + id)).toBeAttached();
  const off = q =>
    page.evaluate(
      q =>
        [...document.querySelectorAll(q)]
          .filter(e => e.offsetParent || getComputedStyle(e).position === 'fixed')
          .map(e => [e.id || e.dataset.look, e.getBoundingClientRect()])
          .filter(([, b]) => b.width && (b.left < 0 || b.right > innerWidth || b.top < 0 || b.bottom > innerHeight))
          .map(([n]) => n),
      q,
    );
  expect(await off(['play', 'xray', 'run', 'dims', 'more', 'full'].map(i => '#t-' + i).join())).toEqual([]);
  await press(page, '#t-more');
  expect(await off('#more, #more button')).toEqual([]);
  clean(errors);
});

test('on a laptop no bike covers its name or its figures', async ({ page, isMobile }) => {
  test.skip(isMobile, 'phones have their own test above');
  await page.setViewportSize({ width: 1366, height: 768 });
  const errors = await open(page);
  for (const id of BIKES) {
    if (id !== BIKES[0]) await press(page, `#gchips [data-bike=${id}]`);
    await settle(page);
    const over = await page.evaluate(() => {
      const G = __t.G,
        cam = G.camera;
      G.look('three');
      for (let i = 0; i < 80; i++) __t.S.step(0.033, i * 0.033, true);
      G.bike.root.updateWorldMatrix(true, false);
      G.bike.root.updateMatrixWorld(true);
      cam.updateMatrixWorld(true);
      const view = document.querySelector('.garage .gl').getBoundingClientRect(),
        words = document.createRange(),
        hit = new Set(),
        v = new cam.position.constructor();
      words.selectNodeContents(document.querySelector('#gname'));
      const boxes = [words, ...document.querySelectorAll('#gnums > *')].map(e => e.getBoundingClientRect());
      G.bike.root.traverseVisible(o => {
        const a = o.isMesh && o.geometry.attributes.position;
        if (!a) return;
        for (let i = 0; i < a.count; i += Math.max(1, Math.floor(a.count / 800))) {
          v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld).project(cam);
          const x = view.left + ((v.x + 1) / 2) * view.width,
            y = view.top + ((1 - v.y) / 2) * view.height;
          boxes.forEach((b, k) => x > b.left && x < b.right && y > b.top && y < b.bottom && hit.add(k ? 'figure ' + k : 'name'));
        }
      });
      return [...hit];
    });
    expect(over, id).toEqual([]);
  }
  clean(errors);
});
