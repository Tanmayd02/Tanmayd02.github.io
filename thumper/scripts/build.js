/* Production build. Builds into a temporary folder first and only then replaces the published files,
   so a failed build can never leave the live page half written. */
import { build } from 'vite';
import { cp, rm, readdir, stat, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)),
  tmp = join(root, '.build');
await rm(tmp, { recursive: true, force: true });
await build({ configFile: join(root, 'vite.config.js') });

const html = await readFile(join(tmp, 'index.html'), 'utf8');
for (const [, url] of html.matchAll(/(?:src|href)="(?!https?:|#|data:)([^"]+)"/g)) await stat(join(tmp, url)); // every file the page names must exist

await rm(join(root, 'assets'), { recursive: true, force: true });
await cp(join(tmp, 'assets'), join(root, 'assets'), { recursive: true });
await cp(join(tmp, 'index.html'), join(root, 'index.html'));
await rm(tmp, { recursive: true, force: true });
console.log(`Published build: index.html and ${(await readdir(join(root, 'assets'))).length} files in assets/`);
