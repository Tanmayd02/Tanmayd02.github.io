/* Weighs the garage on the production build: files, draw calls, triangles and an estimate of graphics memory.
   npm run build && npm run measure   (CHROME=/path/to/chrome uses an installed browser)
   Speed is left out on purpose. It has to be read on real devices, not here. */
import { chromium, devices } from '@playwright/test';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)),
  url = 'http://localhost:4173/thumper/';
const serve = spawn('node', [root + 'scripts/serve.js'], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 1000));
const browser = await chromium.launch({
  executablePath: process.env.CHROME || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const rows = [];
for (const [device, options] of [
  ['computer', { viewport: { width: 1400, height: 860 } }],
  ['phone', devices['Pixel 7']],
])
  for (const id of ['cb350rs', 'meteor350']) {
    const page = await (await browser.newContext(options)).newPage();
    await page.addInitScript(b => localStorage.setItem('thumper-bike', JSON.stringify(b)), id);
    const files = [];
    page.on('response', r => r.url().includes('/thumper/') && files.push(r));
    await page.goto(url);
    await page.waitForFunction(() => window.__t?.G?.bike && !__t.G.busy, null, { timeout: 120_000 });
    const size = async () => {
      const { gzipSync } = await import('node:zlib');
      const all = await Promise.all(files.map(async r => [r.url(), await r.body().catch(() => Buffer.alloc(0))]));
      return Math.round(all.reduce((n, [u, b]) => n + (/\.(js|css|html)$|\/$/.test(u) ? gzipSync(b).length : b.length), 0) / 1024);
    };
    const first = await size();
    const weigh = () =>
      page.evaluate(() => {
        __t.S.pause(true);
        const geo = new Set(),
          tex = new Set();
        let calls = 0,
          tri = 0;
        __t.G.bike.root.traverse(o => {
          if (!o.isMesh) return;
          const g = o.geometry,
            n = o.isInstancedMesh ? o.count : 1;
          if (o.visible && o.layers.mask & 1) (calls++, (tri += ((g.index || g.attributes.position).count / 3) * n));
          geo.add(g);
          for (const m of [].concat(o.material)) for (const v of Object.values(m)) if (v?.isTexture && v.image) tex.add(v);
        });
        const bytes = [...geo].reduce(
          (s, g) => s + [...Object.values(g.attributes), g.index].reduce((t, a) => t + ((a?.data || a)?.array?.byteLength || 0), 0),
          0,
        );
        const pic = [...tex].reduce((s, t) => s + (t.image.width || 1) * (t.image.height || 1) * 4 * 1.33, 0);
        __t.S.pause(false);
        return {
          lod: __t.G.bike.lod ?? 'drawn',
          calls,
          triangles: Math.round(tri),
          geometryMB: +(bytes / 1048576).toFixed(1),
          textureMB: +(pic / 1048576).toFixed(1),
        };
      });
    /* on a slow machine the finest model may already be in by now, so a computer is weighed once it is */
    if (id !== 'cb350rs' || device === 'phone')
      rows.push({ device, bike: id, when: 'first shown', 'download kB': first, ...(await weigh()) });
    else {
      await page.waitForFunction(() => __t.G.bike.lod === 0, null, { timeout: 120_000 });
      rows.push({ device, bike: id, when: 'sharpened', 'download kB': await size(), ...(await weigh()) });
    }
    await page.close();
  }
console.table(rows);
await browser.close();
serve.kill();
