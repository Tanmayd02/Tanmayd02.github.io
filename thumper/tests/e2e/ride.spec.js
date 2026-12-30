import { expect, test } from '@playwright/test';
import { open, go, clean, ready, step } from './helpers.js';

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
  expect(await page.evaluate(() => ({ on: __t.RD.on, fewer: __count.listeners }))).toEqual({ on: false, fewer: during - 7 });
  clean(errors);
});

/* puts the bike somewhere along the road, facing the way it goes, with nobody in front */
const stand = (page, s, v = 0) =>
  page.evaluate(
    ([s, v]) => {
      const R = __t.RD;
      R.place(s);
      R.m.v = v;
      R.cars.forEach((c, i) => (R.town?.net && R.line ? (c.live = c.g.visible = false) : (c.s = s + 200 + i * 40)));
    },
    [s, v],
  );
/* the squares of the town round the bike are built one by one, by a worker, so they need real time */
const built = page =>
  page.evaluate(async () => {
    const { town, road } = __t.RD;
    for (let i = 0; i < 600 && !(i > 3 && town.settled(road.x, road.z)); i++) {
      town.follow(road.x, road.z, road.x, road.z);
      await new Promise(r => setTimeout(r, 15));
    }
    return town.settled(road.x, road.z);
  });
const real = (page, easy = 0) => page.locator(`[data-easy="${easy}"]`).click();

test('ride: buttons work by touch', async ({ page, isMobile }) => {
  test.skip(!isMobile);
  const errors = await open(page, { hash: 'ride' });
  await page.locator('#go').click();
  const b = page.locator('[data-p=thr]');
  await b.dispatchEvent('pointerdown', { pointerId: 1 });
  expect(await page.evaluate(() => __t.RD.inp.thr)).toBe(1);
  await b.dispatchEvent('pointerup', { pointerId: 1 });
  expect(await page.evaluate(() => __t.RD.inp.thr)).toBe(0);
  /* the steering pad follows the finger, and lets go with it */
  const pad = page.locator('#r-str'),
    x = (await pad.boundingBox()).x + 60;
  await pad.dispatchEvent('pointerdown', { pointerId: 2, clientX: x });
  await pad.dispatchEvent('pointermove', { pointerId: 2, clientX: x + 30 });
  const half = await page.evaluate(() => __t.RD.inp.str);
  expect(half).toBeGreaterThan(0.2);
  expect(half).toBeLessThan(0.9);
  await pad.dispatchEvent('pointerup', { pointerId: 2 });
  expect(await page.evaluate(() => __t.RD.inp.str)).toBe(0);
  /* every control is on the screen */
  for (const s of ['#r-str', '#p-up', '#p-dn', '[data-p=brk]', '[data-p=thr]']) {
    const q = await page.locator(s).boundingBox();
    expect(q.x, s).toBeGreaterThanOrEqual(0);
    expect(q.x + q.width, s).toBeLessThanOrEqual(page.viewportSize().width);
  }
  clean(errors);
});

test('ride: a phone that is turned, called or put away lets go of the throttle', async ({ page, isMobile }) => {
  test.skip(!isMobile);
  const errors = await open(page, { hash: 'ride' });
  await page.locator('#go').click();
  const thr = page.locator('[data-p=thr]');
  for (const [target, type] of [
    ['window', 'blur'],
    ['window', 'orientationchange'],
    ['document', 'visibilitychange'],
  ]) {
    await thr.dispatchEvent('pointerdown', { pointerId: 3 });
    await page.locator('#r-str').dispatchEvent('pointerdown', { pointerId: 4, clientX: 60 });
    await page.locator('#r-str').dispatchEvent('pointermove', { pointerId: 4, clientX: 120 });
    expect(await page.evaluate(() => [__t.RD.inp.thr, __t.RD.inp.str > 0.2])).toEqual([1, true]);
    await page.evaluate(([t, e]) => window[t === 'window' ? 'self' : 'document'].dispatchEvent(new Event(e)), [target, type]);
    expect(await page.evaluate(() => [__t.RD.inp.thr, __t.RD.inp.str]), type).toEqual([0, 0]);
  }
  clean(errors);
});

test('ride: every control is on the screen, upright and on its side, clear of the corners', async ({ page, isMobile }) => {
  test.skip(!isMobile);
  const errors = await open(page, { hash: 'ride' });
  await page.locator('#go').click();
  const cdp = await page.context().newCDPSession(page);
  for (const [size, insets] of [
    [{ width: 393, height: 660 }, { bottom: 34 }],
    [
      { width: 734, height: 343 },
      { left: 59, right: 59, bottom: 21 },
    ],
    [{ width: 568, height: 270 }, {}],
  ]) {
    await page.setViewportSize(size);
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets });
    const q = await page.evaluate(() =>
      ['.spd', '.gear', '#r-cam', '#r-gear', '#r-open', '#r-end', '#r-str', '#p-up', '#p-dn', '[data-p=brk]', '[data-p=thr]'].map(s => {
        const r = document.querySelector(s).getBoundingClientRect();
        return [s, r.left, r.top, r.right, r.bottom];
      }),
    );
    for (const [s, l, t, r, b] of q) {
      const at = `${s} at ${size.width} by ${size.height}`;
      expect(l, at).toBeGreaterThanOrEqual(insets.left || 0);
      expect(t, at).toBeGreaterThanOrEqual(0);
      expect(r, at).toBeLessThanOrEqual(size.width - (insets.right || 0));
      expect(b, at).toBeLessThanOrEqual(size.height - (insets.bottom || 0));
    }
    /* and none lies on another */
    const box = Object.fromEntries(q.map(([s, ...r]) => [s, r])),
      over = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3],
      k = Object.keys(box);
    const hits = k.flatMap((a, i) => k.slice(i + 1).map(b => [a, b])).filter(([a, b]) => over(box[a], box[b]));
    expect(hits, `${size.width} by ${size.height}`).toEqual([]);
  }
  await page.locator('#r-end').click();
  await expect(page.locator('.top')).toBeVisible();
  clean(errors);
});

test('ride: nobody steers for you, unless you ask', async ({ page }) => {
  const errors = await open(page, { hash: 'ride' });
  await page.locator('[data-route=city]').click();
  await page.locator('[data-from=s32]').click();
  await page.locator('[data-to=s31]').click();
  const off = async easy => {
    await real(page, easy);
    await page.locator('#go').click();
    const corner = await page.evaluate(() => __t.RD.line.turns[0].s);
    await stand(page, corner - 40, 9);
    await page.evaluate(corner => {
      const R = __t.RD,
        line = R.line;
      R.inp.thr = 0.25;
      for (let i = 0; i < 260 && !R.fall.on && R.st.s < corner + 40 && R.line === line; i++) {
        R.cars.forEach(c => (c.live = c.g.visible = false));
        __t.S.step(0.033, i * 0.033, true);
      }
      window.__left = R.line !== line; // it went another way, and got a new line from there
    }, corner);
    const r = await page.evaluate(() => ({
      d: Math.abs(__t.RD.st.d) / (__t.RD.w / 2),
      down: __t.RD.fall.on,
      falls: __t.RD.st.falls,
      left: window.__left,
    }));
    await page.evaluate(() => (__t.RD.inp.thr = 0));
    await page.locator('#r-end').click({ force: true });
    return r;
  };
  const easy = await off(1);
  expect(easy.falls).toBe(0);
  expect(easy.d).toBeLessThan(1);
  expect(easy.left).toBe(false);
  const own = await off(0);
  expect(own.down || own.left || own.d > 1, 'the bike went round the corner by itself').toBe(true);
  clean(errors);
});

test('ride: a crash is a crash, and you can carry on', async ({ page }) => {
  const errors = await open(page, { hash: 'ride' });
  await page.locator('[data-route=highway]').click();
  await page.locator('#go').click();
  await stand(page, 700, 14);
  /* a car stopped in your lane */
  await page.evaluate(() => {
    const c = __t.RD.cars[0];
    Object.assign(c, { dir: 1, v: 0, v0: 0, lane: 1 });
    c.s = __t.RD.st.s + 16;
  });
  await step(page, 60);
  expect(await page.evaluate(() => ({ on: __t.RD.fall.on, why: __t.RD.st.down.why, falls: __t.RD.st.falls }))).toEqual({
    on: true,
    why: 'hit',
    falls: 1,
  });
  await step(page, 260);
  await expect(page.locator('#r-fall')).toBeVisible();
  await expect(page.locator('#f-h')).toHaveText(/^You hit an? /);
  await expect(page.locator('#f-p')).toContainText('km/h');
  await expect(page.locator('#f-p')).toContainText('Broken');
  /* it lies on the road, not in it and not in the sky */
  const lie = await page.evaluate(() => {
    const R = __t.RD,
      r = R.scene.children.find(o => o.children.includes(R.fall.on && R.scene.children[1]?.children[0])) ?? R.scene.children[1];
    return { y: r.position.y - R.at(R.st.s).y, up: Math.abs(R.fall.mid.y - R.at(R.st.s).y) };
  });
  expect(lie.up).toBeLessThan(1.2);
  await page.locator('#f-up').click();
  await expect(page.locator('#r-fall')).toBeHidden();
  expect(await page.evaluate(() => ({ on: __t.RD.fall.on, down: __t.RD.st.down, v: __t.RD.m.v }))).toEqual({ on: false, down: null, v: 0 });
  /* and it still rides */
  await page.evaluate(() => (__t.RD.inp.thr = 0.8));
  await step(page, 90);
  expect(await page.evaluate(() => __t.RD.m.v)).toBeGreaterThan(3);
  await page.evaluate(() => (__t.RD.inp.thr = 0));
  await page.keyboard.press('Escape');
  await expect(page.locator('#r-sum')).toContainText('went down once');
  clean(errors);
});

test('ride: leave in the middle of a crash without a trace', async ({ page }) => {
  const errors = await open(page, { hash: 'ride' });
  await page.locator('[data-route=highway]').click();
  await page.locator('#go').click();
  await stand(page, 700, 17);
  await page.evaluate(() => (__t.RD.inp.str = 1));
  await step(page, 70);
  expect(await page.evaluate(() => __t.RD.fall.on)).toBe(true);
  await go(page, 'garage');
  /* the bike is whole and upright again for the next page */
  const r = await page.evaluate(() => {
    const b = __t.G.bike;
    return { on: __t.RD.fall.on, x: b.root.rotation.x, mirrors: b.parts.mirrors.visible };
  });
  expect(r).toEqual({ on: false, x: 0, mirrors: true });
  clean(errors);
});

test('ride: a careful rider gets from Sector 39 to the chai with no help at all', async ({ page }) => {
  test.slow();
  const errors = await open(page, { hash: 'ride' });
  await page.locator('[data-from=s39]').click();
  await page.locator('[data-to=s31]').click();
  await page.locator('#go').click();
  const r = await page.evaluate(() => {
    const R = __t.RD,
      h = R.road;
    for (let T = 0; T < 260 && !(R.st.done && R.st.told) && !R.fall.on; T += 1 / 30) {
      const s = R.st.s,
        v = R.m.v,
        left = R.stall - s;
      let want = 13;
      for (let q = 4; q < 60; q += 4) {
        const k = Math.abs(R.at(s + q).k);
        if (k > 0.004) want = Math.min(want, Math.sqrt(3.2 / k) + q * 0.09);
      }
      want = Math.min(want, Math.max(0, left * 0.35));
      for (const c of R.cars) {
        if (!c.g.visible) continue;
        const dx = c.g.position.x - h.x,
          dz = c.g.position.z - h.z,
          g = dx * Math.cos(h.psi) + dz * Math.sin(h.psi),
          o = Math.abs(-dx * Math.sin(h.psi) + dz * Math.cos(h.psi));
        if (g > 0 && g < 34 && o < 2.4) want = Math.min(want, Math.max(0, (g - 10) * 0.55));
      }
      R.inp.thr = Math.max(0, Math.min(1, (want - v) * 0.5));
      R.inp.brk = v < 0.3 && Math.abs(left) < 12 ? 1 : Math.max(0, Math.min(0.7, (v - want) * 0.35 - 0.1));
      const L = 4 + v * 0.7,
        a = R.at(s + L),
        d = -R.w * 0.2,
        x = a.x - Math.sin(a.h) * d - h.x,
        z = a.z + Math.cos(a.h) * d - h.z,
        e = Math.atan2(z, x) - h.psi,
        k = (2 * Math.sin(e)) / Math.hypot(x, z),
        u = k / Math.min(1 / 3.1, 12.56 / Math.max(0.01, v * v));
      R.inp.str = Math.max(-1, Math.min(1, Math.sign(u) * Math.abs(u) ** 0.74));
      if (R.m.rpm > 5200) R.gear(1);
      if (R.m.rpm < 1900 && R.m.gear > 1) R.gear(-1);
      __t.S.step(1 / 30, T, true);
    }
    return { done: R.st.done, falls: R.st.falls, hits: R.st.hits };
  });
  expect(r).toEqual({ done: true, falls: 0, hits: 0 });
  await expect(page.locator('#r-h')).toContainText('Chai in');
  await expect(page.locator('#r-sum')).toContainText('Sector 39 to Sector 31 market, 0.9 km');
  clean(errors);
});

const picture = (page, sel) => page.evaluate(q => document.querySelector(q).toDataURL().length, sel);
test('ride: Gurgaon has places to leave from, two places for chai, and a map that follows', async ({ page }) => {
  const errors = await open(page, { hash: 'ride' });
  await expect(page.locator('[data-route=city]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#r-map')).toContainText('OpenStreetMap');
  await expect(page.locator('#r-map')).toContainText('Overture');
  const seen = new Set();
  for (const from of ['s32', 's39', 'cyber'])
    for (const to of ['s31', 'dhaba']) {
      await page.locator(`[data-from=${from}]`).click();
      await page.locator(`[data-to=${to}]`).click();
      await expect(page.locator('#go')).toBeEnabled();
      seen.add((await page.locator('#r-map p').textContent()).split(' km')[0]);
      await step(page, 2);
    }
  expect([...seen].map(Number).every(k => k > 0.8 && k < 14)).toBe(true);
  expect(seen.size).toBe(6);
  expect(await picture(page, '#r-map canvas')).toBeGreaterThan(8000);
  await page.locator('[data-from=s32]').click();
  await page.locator('[data-to=s31]').click();
  await expect(page.locator('#go')).toBeEnabled();
  await page.locator('#go').click();
  await page.evaluate(() => (__t.RD.inp.thr = 0.6));
  await step(page, 60);
  const a = await page.evaluate(() => document.querySelector('#h-m').toDataURL());
  await expect(page.locator('#h-n')).toBeVisible();
  await step(page, 60);
  expect(await page.evaluate(() => document.querySelector('#h-m').toDataURL())).not.toBe(a);
  await expect(page.locator('#h-d')).toContainText('to chai');
  clean(errors);
});

test('ride: Sector 31 market is there, with shops, parked cars and the stall', async ({ page }) => {
  const errors = await open(page, { hash: 'ride' });
  await page.locator('[data-from=s39]').click();
  await page.locator('[data-to=s31]').click();
  await expect(page.locator('#go')).toBeEnabled();
  await page.locator('#go').click();
  await page.evaluate(() => __t.RD.place(__t.RD.line.length - 30));
  expect(await built(page)).toBe(true);
  const r = await page.evaluate(() => {
    const R = __t.RD,
      kinds = R.solidsNear(R.st.s, 70).map(o => o.kind),
      n = k => kinds.filter(q => q === k).length;
    return { shops: n('a shop'), cars: n('a parked car'), stall: n('the chai stall'), left: R.stall - R.st.s, name: R.dest.name };
  });
  expect(r.shops).toBeGreaterThan(5);
  expect(r.cars).toBeGreaterThan(10);
  expect(r.stall).toBe(1);
  expect(r.left).toBeLessThan(40);
  expect(r.name).toBe('Sector 31 market');
  await step(page, 3);
  clean(errors);
});

test('ride: you cannot ride through what stands in town', async ({ page }) => {
  const errors = await open(page, { hash: 'ride' });
  await page.locator('#go').click();
  expect(await built(page)).toBe(true);
  await page.evaluate(() => {
    const R = __t.RD,
      o = R.solidsNear(R.st.s, 60)
        .filter(o => /house|building|tree|wall|pole/.test(o.kind))
        .sort((a, b) => Math.hypot(a.x - R.road.x, a.z - R.road.z) - Math.hypot(b.x - R.road.x, b.z - R.road.z))
        .find(o => Math.hypot(o.x - R.road.x, o.z - R.road.z) > o.R + 4);
    R.cars.forEach(c => (c.live = c.g.visible = false));
    R.road.place(R.road.x, R.road.z, Math.atan2(o.z - R.road.z, o.x - R.road.x));
    R.m.v = 13;
  });
  await step(page, 90);
  expect(await page.evaluate(() => __t.RD.st.falls)).toBe(1);
  await step(page, 260);
  await expect(page.locator('#f-h')).toHaveText(/^You hit an? /);
  await page.locator('#f-up').click();
  expect(await page.evaluate(() => Math.abs(__t.RD.st.d) < __t.RD.w / 2), 'back on the road').toBe(true);
  clean(errors);
});

test('ride: free roam has no finish, goes on past every junction and starts where you tap', async ({ page }) => {
  const errors = await open(page, { hash: 'ride' });
  await page.locator('[data-to=free]').click();
  await expect(page.locator('#go')).toBeEnabled();
  await expect(page.locator('#r-map p')).toContainText('Tap the map');
  const before = await page.evaluate(() => [__t.RD.road.x, __t.RD.road.z]);
  const m = page.locator('#r-map canvas');
  await m.scrollIntoViewIfNeeded();
  const q = await m.boundingBox();
  await m.click({ position: { x: q.width * 0.7, y: q.height * 0.35 } });
  await expect(page.locator('#r-map p')).toContainText('Use the list');
  const after = await page.evaluate(() => [__t.RD.road.x, __t.RD.road.z]);
  expect(Math.hypot(after[0] - before[0], after[1] - before[1])).toBeGreaterThan(80);
  await real(page, 1);
  await page.locator('#go').click();
  await expect(page.locator('#h-d')).toBeAttached();
  const r = await page.evaluate(async () => {
    const R = __t.RD,
      lines = new Set();
    let far = 0;
    R.inp.thr = 1;
    for (let i = 0; i < 2700; i++) {
      /* now and then, lean on the bars: the next street on that side */
      R.inp.str = i % 400 > 360 ? (i % 800 > 400 ? 0.8 : -0.8) : 0;
      __t.S.step(1 / 30, i / 30, true);
      lines.add(R.line);
      far = Math.max(far, Math.hypot(R.road.x - R.line.pts[0].x, R.road.z - R.line.pts[0].z));
      if (R.fall.on) R.pick();
      if (i % 60 === 0) await new Promise(r => setTimeout(r));
    }
    R.inp.thr = R.inp.str = 0;
    return { lines: lines.size, km: R.m.dist / 1000, done: R.st.done, off: R.town.net.edge(R.road.x, R.road.z, 0).e };
  });
  expect(r.done).toBe(false);
  expect(r.km).toBeGreaterThan(0.4);
  expect(r.lines, 'the way ahead was laid out again').toBeGreaterThan(2);
  expect(r.off).toBeLessThan(3);
  await expect(page.locator('#h-d')).toHaveText('Free roam');
  clean(errors);
});

test('ride: the map during a ride waits for you, takes you somewhere and puts you somewhere', async ({ page }) => {
  const errors = await open(page, { hash: 'ride' });
  await page.locator('[data-to=free]').click();
  await expect(page.locator('#go')).toBeEnabled();
  await page.locator('#go').click();
  await page.locator('#r-open').click();
  const map = page.locator('#a-map');
  await expect(map).toBeVisible();
  await expect(page.locator('#a-go')).toBeDisabled();
  const q = await map.boundingBox();
  await map.click({ position: { x: q.width * 0.62, y: q.height * 0.4 } });
  await expect(page.locator('#a-go')).toBeEnabled();
  await page.locator('#a-go').click();
  await expect(map).toBeHidden();
  await step(page, 6);
  await expect(page.locator('#h-d')).toContainText(/\d (m|km) to /);
  const was = await page.evaluate(() => [__t.RD.road.x, __t.RD.road.z]);
  await page.keyboard.press('m');
  await expect(map).toBeVisible();
  await map.click({ position: { x: q.width * 0.3, y: q.height * 0.3 } });
  await page.locator('#a-put').click();
  const now = await page.evaluate(() => [__t.RD.road.x, __t.RD.road.z, __t.RD.town.net.edge(__t.RD.road.x, __t.RD.road.z).e]);
  expect(Math.hypot(now[0] - was[0], now[1] - was[1])).toBeGreaterThan(50);
  expect(now[2]).toBeLessThan(0);
  /* Escape closes the map first, then ends the ride */
  await page.keyboard.press('m');
  await page.keyboard.press('Escape');
  await expect(map).toBeHidden();
  expect(await page.evaluate(() => __t.RD.on)).toBe(true);
  await page.keyboard.press('Escape');
  expect(await page.evaluate(() => __t.RD.on)).toBe(false);
  clean(errors);
});

test('ride: a page that may not start a worker builds the town by itself', async ({ page }) => {
  await page.addInitScript(() => delete window.Worker);
  const errors = await open(page, { hash: 'ride' });
  await page.locator('#go').click();
  expect(await page.evaluate(() => __t.RD.town.alone)).toBe(true);
  expect(await built(page)).toBe(true);
  expect(await page.evaluate(() => __t.RD.solidsNear(__t.RD.st.s, 50).length)).toBeGreaterThan(5);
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

test('ride: Easy keeps you on the road with the throttle held open all the way', async ({ page, isMobile }) => {
  test.skip(isMobile);
  test.slow();
  const errors = await open(page, { hash: 'ride' });
  for (const from of ['s39', 's32']) {
    await page.locator(`[data-from=${from}]`).click();
    await page.locator('[data-to=s31]').click();
    await real(page, 1);
    await expect(page.locator('#go')).toBeEnabled();
    await page.locator('#go').click();
    const r = await page.evaluate(async () => {
      const R = __t.RD;
      let top = 0;
      R.inp.thr = 1;
      for (let i = 0; i < 9000 && !R.st.done && !R.fall.on; i++) {
        __t.S.step(1 / 30, i / 30, true);
        top = Math.max(top, R.m.v * 3.6);
        if (i % 20 === 0) await new Promise(r => setTimeout(r)); // the town needs a moment now and then
      }
      R.inp.thr = 0;
      return { done: R.st.done, falls: R.st.falls, quick: top > 50 };
    });
    expect(r, from).toEqual({ done: true, falls: 0, quick: true });
    await page.locator('#r-end').click({ force: true });
  }
  clean(errors);
});

test('ride: the choices come first, and Start waits for the road', async ({ page, isMobile }) => {
  const errors = await open(page, { live: true });
  /* note what is on the screen each time it changes, from the tap on */
  await page.evaluate(() => {
    const seen = (window.__seen = []);
    const look = () => {
      const go = document.querySelector('#go'),
        now = [
          document.querySelector('#menu').getAttribute('aria-expanded') === 'true' && 'menu',
          !!document.querySelector('[data-from]') && 'choices',
          go && (go.disabled ? go.textContent.trim() : 'start'),
        ]
          .filter(Boolean)
          .join(' ');
      if (seen.at(-1) !== now) seen.push(now);
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  if (isMobile) await page.locator('#menu').click();
  await page.locator('#nav a[href="#ride"]').click();
  await ready(page, 'ride');
  await page.waitForTimeout(200);
  const seen = await page.evaluate(() => window.__seen);
  expect(seen, 'the menu stays open while the page works').not.toContain('menu choices Getting the road ready');
  expect(seen).toContain('choices Getting the road ready');
  expect(seen.at(-1)).toBe('choices start');
  clean(errors);
});
test('ride: Delhi has its own places, and Gurgaon is as you left it', async ({ page }) => {
  const errors = await open(page, { hash: 'ride', storage: { thumper: JSON.stringify({ v: 1, data: { way: 's39-s31' } }) } });
  const city = () =>
    page.evaluate(() => ({ city: __t.RD.town.city, roads: __t.RD.town.net?.map.roads.length, g: __t.S.R.info.memory.geometries }));
  const start = await city();
  expect(start.city).toBe('city');
  await page.locator('[data-route=delhi]').click();
  await expect(page.locator('#go')).toBeEnabled({ timeout: 60_000 });
  const d = await city();
  expect(d.city).toBe('delhi');
  expect(d.roads).toBeGreaterThan(7_500);
  for (const n of ['Paryavaran Complex', 'Ashutosh Apartments', 'Saket', 'India Gate', 'Connaught Place', 'Red Fort'])
    await expect(page.locator('#r-from')).toContainText(n);
  await expect(page.locator('#r-from')).not.toContainText('Sector');
  await expect(page.locator('[data-from=parya]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-to=free]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-from=gate]').click();
  await expect(page.locator('#go')).toBeEnabled();
  /* there and back again, twice: the city that you leave takes its things with it */
  for (let i = 0; i < 2; i++) {
    await page.locator('[data-route=city]').click();
    await expect(page.locator('#go')).toBeEnabled({ timeout: 60_000 });
    await expect(page.locator('[data-from=s39]')).toHaveAttribute('aria-pressed', 'true');
    expect((await city()).city).toBe('city');
    await page.locator('[data-route=delhi]').click();
    await expect(page.locator('#go')).toBeEnabled({ timeout: 60_000 });
    await expect(page.locator('[data-from=gate]')).toHaveAttribute('aria-pressed', 'true');
  }
  await page.locator('[data-route=city]').click();
  await expect(page.locator('#go')).toBeEnabled({ timeout: 60_000 });
  const end = await city();
  expect(end.city).toBe('city');
  expect(end.g, 'nothing of Delhi is left in memory').toBeLessThan(start.g * 1.5 + 60);
  /* the last city is there again next time */
  await page.locator('[data-route=delhi]').click();
  await page.reload();
  await ready(page, 'ride');
  await expect(page.locator('[data-route=delhi]')).toHaveAttribute('aria-pressed', 'true');
  expect((await city()).city).toBe('delhi');
  clean(errors);
});
test('ride: from Hauz Khas to the chai in Saket in Easy, all the way', async ({ page, isMobile }) => {
  test.skip(isMobile);
  test.slow();
  const errors = await open(page, {
    hash: 'ride',
    storage: { thumper: JSON.stringify({ v: 1, data: { city: 'delhi', 'way-delhi': 'hauz-saket' } }) },
  });
  await expect(page.locator('[data-from=hauz]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-to=saket]')).toHaveAttribute('aria-pressed', 'true');
  await real(page, 1);
  await page.locator('#go').click();
  await expect(page.locator('#h-d')).toBeAttached();
  const r = await page.evaluate(async () => {
    const R = __t.RD;
    R.inp.thr = 1;
    for (let i = 0; i < 18_000 && !R.st.done; i++) {
      __t.S.step(1 / 30, i / 30, true);
      if (R.fall.on) R.pick();
      if (i % 20 === 0) await new Promise(r => setTimeout(r));
    }
    R.inp.thr = 0;
    return { done: R.st.done, km: R.m.dist / 1000, off: R.town.net.edge(R.road.x, R.road.z, 0).e };
  });
  expect(r.done).toBe(true);
  expect(r.km).toBeGreaterThan(3);
  expect(r.off).toBeLessThan(6);
  clean(errors);
});
