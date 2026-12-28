import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['assets/', 'node_modules/', 'src/assets/', 'test-results/', 'playwright-report/'] },
  js.configs.recommended,
  {
    files: ['src/**/*.js', 'js/main.js'],
    languageOptions: { globals: { ...globals.browser, __VERSION__: 'readonly' } },
  },
  {
    files: ['tests/**/*.js', 'scripts/**/*.js', '*.js'],
    languageOptions: { globals: { ...globals.node, ...globals.browser, __t: 'readonly', __count: 'readonly', __m: 'readonly' } },
  },
  { rules: { 'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none' }], 'no-empty': ['error', { allowEmptyCatch: true }] } },
];
