import { defineConfig, devices } from '@playwright/test';

/* Runs against the production build, served at /thumper/ like GitHub Pages. Run `npm run build` first.
   CHROME=/path/to/chrome uses an installed browser instead of Playwright's own. */
const launchOptions = {
  executablePath: process.env.CHROME || undefined,
  args: [
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
    '--autoplay-policy=no-user-gesture-required',
  ],
};
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 120_000,
  workers: 1,
  reporter: 'list',
  use: { baseURL: 'http://localhost:4173/thumper/', launchOptions },
  webServer: { command: 'node scripts/serve.js', url: 'http://localhost:4173/thumper/', reuseExistingServer: true },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1400, height: 860 } } },
    { name: 'phone', use: { ...devices['Pixel 7'], launchOptions }, testMatch: /sections|ride|garage|detail|blueprint|graphics/ },
  ],
});
