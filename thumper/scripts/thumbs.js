/* Redraws the pictures in the garage's collection strip from the models. Run after changing a bike's shape:
   npm run thumbs   (CHROME=/path/to/chrome uses an installed browser) */
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const server = await createServer({ configFile: root + 'vite.config.js', server: { port: 5199, open: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({
  executablePath: process.env.CHROME || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage();
await page.goto('http://localhost:5199/#manual');
await page.waitForFunction(() => window.__t?.router?.current === 'manual');
const all = await page.evaluate(async () => {
  const [{ side }, { GARAGE }, S, { ready }, { loadNames }] = await Promise.all([
    import('/ui/pieces.js'),
    import('/data/garage.js'),
    import('/core/stage.js'),
    import('/models/bikes.js'),
    import('/models/names.js'),
  ]);
  await S.loadLight();
  await loadNames();
  await Promise.all(GARAGE.map(id => ready(id)));
  return Object.fromEntries(GARAGE.map(id => [id, side(id, 264, 148, true)]));
});
for (const [id, uri] of Object.entries(all)) {
  const file = Buffer.from(uri.split(',')[1], 'base64');
  await writeFile(`${root}src/assets/thumbs/${id}.webp`, file);
  console.log(id, file.length);
}
await browser.close();
await server.close();
process.exit(0);
