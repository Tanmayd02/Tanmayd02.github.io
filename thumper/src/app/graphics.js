/* The one quality setting of the site, tied to saved preferences. */
import { createQuality } from '../core/quality.js';
import { store } from './state.js';

export const quality = createQuality({
  touch: typeof matchMedia === 'function' && matchMedia('(pointer:coarse)').matches,
  store,
});
