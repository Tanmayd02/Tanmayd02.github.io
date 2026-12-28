import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

/* The source page is src/index.html. scripts/build.js builds into .build/ and then copies the result to
   thumper/index.html and thumper/assets/, because GitHub Pages serves this branch as it is. Paths are relative, so the same build also works in a
   sub-folder, in a preview, or inside a Claude artifact. */
export default defineConfig({
  root: 'src',
  base: './',
  publicDir: false,
  assetsInclude: ['**/*.glb'],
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
