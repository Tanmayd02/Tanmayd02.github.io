import { expect, test } from '@playwright/test';
import { open, clean } from './helpers.js';

/* put the bike somewhere on the road and hand back what is on the canvas, with and without effects */
const look = (page, { time, wet = 0, s = 500, kmh = 0, chase = true, level = 'quality' }) =>
  page.evaluate(
    async ([time, wet, s, kmh, chase, level]) => {
      const { RD, S, quality } = __t,
        gl = S.R.getContext();
      quality.pin(level);
      document.querySelector('#r-end')?.click();
      document.querySelector(`[data-time=${time}]`).click();
      document.querySelector(`[data-wet="${wet}"]`).click();
      document.querySelector('#go').click();
      RD.reset();
      RD.set({ chase });
      await new Promise(r => setTimeout(r, 600));
      const p = RD.at(s);
      RD.st.s = s;
      RD.road.place(p.x, p.z, p.h);
      RD.cars.forEach((c, i) => ((c.s = s + 40 + i * 13), (c.v = c.v0 = 0)));
      for (let i = 0; i < 12; i++) {
        RD.m.v = kmh / 3.6;
        S.step(0.016, i * 0.016, true);
      }
      const W = gl.drawingBufferWidth,
        H = gl.drawingBufferHeight,
        shot = off => {
          S.effects.off = off;
          S.step(0.00001, 1);
          const a = new Uint8Array(W * H * 4);
          gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, a);
          S.effects.off = false;
          return a;
        };
      const plain = shot(true),
        done = shot(false),
        /* how much a part of the picture changed: x, y from the bottom left, 0 to 1 */
        part = (x0, y0, x1, y1) => {
          let up = 0,
            darker = 0,
            sum = 0,
            n = 0;
          for (let y = Math.floor(y0 * H); y < y1 * H; y += 2)
            for (let x = Math.floor(x0 * W); x < x1 * W; x += 2)
              for (let k = 0; k < 3; k++) {
                const d = done[(y * W + x) * 4 + k] - plain[(y * W + x) * 4 + k];
                up = Math.max(up, d);
                darker += d < -2;
                sum += Math.abs(d);
                n++;
              }
          return { up, darker: darker / n, mean: sum / n };
        };
      return {
        all: part(0, 0, 1, 1),
        bike: part(0.47, 0.42, 0.51, 0.52),
        road: part(0.02, 0.02, 0.4, 0.25),
        mirror: RD.mirror,
        broken: S.effects.broken,
      };
    },
    [time, wet, s, kmh, chase, level],
  );

test('effects: bloom only adds light, most of it at night', async ({ page }) => {
  const errors = await open(page, { hash: 'ride' });
  await page.waitForFunction(() => __t.RD?.m);
  const night = await look(page, { time: 'night' }),
    noon = await look(page, { time: 'noon' });
  expect(night.broken).toBe(false);
  expect(night.all.up).toBeGreaterThan(20);
  expect(night.all.darker, 'the engine shakes the picture a little, nothing more').toBeLessThan(0.002);
  expect(noon.all.mean, 'a day hardly changes').toBeLessThan(2);
  clean(errors);
});

test('effects: at speed the road blurs and the bike does not', async ({ page }) => {
  const errors = await open(page, { hash: 'ride' });
  await page.waitForFunction(() => __t.RD?.m);
  const still = await look(page, { time: 'noon' }),
    fast = await look(page, { time: 'noon', kmh: 70 });
  expect(still.road.mean).toBeLessThan(0.5);
  expect(fast.road.mean).toBeGreaterThan(1.5);
  expect(fast.bike.mean).toBeLessThan(0.6);
  /* one level down there is no blur */
  expect((await look(page, { time: 'noon', kmh: 70, level: 'balanced' })).road.mean).toBeLessThan(0.5);
  clean(errors);
});

test('effects: someone who asked for less motion gets no blur', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors = await open(page, { hash: 'ride' });
  await page.waitForFunction(() => __t.RD?.m);
  expect((await look(page, { time: 'noon', kmh: 70 })).road.mean).toBeLessThan(0.5);
  clean(errors);
});

test('effects: a wet road mirrors the street, a dry one and a lower level do not', async ({ page }) => {
  const errors = await open(page, { hash: 'ride' });
  await page.waitForFunction(() => __t.RD?.m);
  expect((await look(page, { time: 'night', wet: 1 })).mirror).toBe(true);
  expect((await look(page, { time: 'night', wet: 1, level: 'balanced' })).mirror).toBe(false);
  expect((await look(page, { time: 'night', wet: 0 })).mirror).toBe(false);
  clean(errors);
});

test('effects: a device that cannot do them shows the plain picture', async ({ page }) => {
  await page.addInitScript(() => {
    WebGL2RenderingContext.prototype.copyTexSubImage2D = () => {
      throw new Error('not here');
    };
  });
  const errors = await open(page, { hash: 'ride' });
  await page.waitForFunction(() => __t.RD?.m);
  const r = await look(page, { time: 'night', kmh: 50 });
  expect(r.broken).toBe(true);
  expect(r.all.mean).toBeLessThan(0.5);
  /* and the ride goes on, bike included */
  expect(
    await page.evaluate(() => {
      __t.S.step(0.016, 1);
      return __t.S.R.info.render.calls;
    }),
  ).toBeGreaterThan(60);
  clean(errors);
});
