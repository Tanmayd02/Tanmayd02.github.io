import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const { version } = JSON.parse(readFileSync(new URL('package.json', import.meta.url), 'utf8'));

/* The source page is src/index.html. scripts/build.js builds into .build/ and then copies the result to
   thumper/index.html and thumper/assets/, because GitHub Pages serves this branch as it is. Paths are relative, so the same build also works in a
   sub-folder, in a preview, or inside a Claude artifact. */
export default defineConfig({
  root: 'src',
  base: './',
  publicDir: false,
  define: { __VERSION__: JSON.stringify(version) },
  assetsInclude: ['**/*.glb', '**/*.bin'],
  resolve: {
    alias: {
      'meshoptimizer/decoder-reference': fileURLToPath(new URL('node_modules/meshoptimizer/meshopt_decoder_reference.js', import.meta.url)),
    },
  },
  server: { port: 5173, open: '/' },
  preview: { port: 4173 },
  build: {
    outDir: '../.build',
    emptyOutDir: true,
    assetsDir: 'assets',
    target: 'es2022',
    modulePreload: { polyfill: false },
    chunkSizeWarningLimit: 900,
    rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'three', test: /node_modules[\\/]three[\\/](build|src)/ }] } } },
  },
  test: { root: '.', include: ['tests/unit/**/*.test.js'], environment: 'node' },
});
