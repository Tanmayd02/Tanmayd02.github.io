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

/* puts the bike somewhere along the road, facing the way it goes */
const stand = (page, s, v = 0) =>
  page.evaluate(
    ([s, v]) => {
      const R = __t.RD,
        p = R.at(s),
        d = -R.w * 0.22;
      R.st.s = s;
      R.road.place(p.x - Math.sin(p.h) * d, p.z + Math.cos(p.h) * d, p.h);
      R.m.v = v;
      R.cars.forEach((c, i) => (c.s = s + 200 + i * 40));
    },
    [s, v],
  );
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
      ['.spd', '.gear', '#r-cam', '#r-gear', '#r-end', '#r-str', '#p-up', '#p-dn', '[data-p=brk]', '[data-p=thr]'].map(s => {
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
  const off = async easy => {
    await real(page, easy);
    await page.locator('#go').click();
    await stand(page, 380, 9);
    await page.evaluate(() => {
      const R = __t.RD;
      R.inp.thr = 0.25;
      for (let i = 0; i < 260 && !R.fall.on && R.st.s < 480; i++) __t.S.step(0.033, i * 0.033, true);
    });
    const r = await page.evaluate(() => ({ d: Math.abs(__t.RD.st.d) / (__t.RD.w / 2), down: __t.RD.fall.on, falls: __t.RD.st.falls }));
    await page.evaluate(() => (__t.RD.inp.thr = 0));
    await page.locator('#r-end').click({ force: true });
    return r;
  };
  const easy = await off(1);
  expect(easy.falls).toBe(0);
  expect(easy.d).toBeLessThan(1);
  const own = await off(0);
  expect(own.down || own.d > 1, 'the bike went round the corner by itself').toBe(true);
  clean(errors);
});

test('ride: a crash is a crash, and you can carry on', async ({ page }) => {
  const errors = await open(page, { hash: 'ride' });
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
        const g = c.s - s;
        if (g > 0 && g < 30 && Math.abs((c.o ?? 0) - R.st.d) < 1.5) want = Math.min(want, Math.max(0, (g - 9) * 0.6));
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
    await page.locator('#go').click();
    const r = await page.evaluate(() => {
      const R = __t.RD;
      let top = 0;
      R.inp.thr = 1;
      for (let i = 0; i < 9000 && !R.st.done && !R.fall.on; i++) {
        __t.S.step(1 / 30, i / 30, true);
        top = Math.max(top, R.m.v * 3.6);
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
