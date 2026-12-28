/* The only state shared between sections: which bike is chosen, and saved preferences.
   `cur` is a live binding. Read it anywhere, change it only through setBike(). */
import { BIKES } from '../data/bikes.js';
import { GARAGE } from '../data/garage.js';
import { createStorage } from '../core/storage.js';

export const store = createStorage();
const saved = store.get('bike');
export let cur = GARAGE.includes(saved) ? saved : 'cb350rs';

const mark = id => document.documentElement.style.setProperty('--mark', BIKES[id].mark);
const watchers = new Set();
export function setBike(id) {
  if (!GARAGE.includes(id)) throw new Error(`Unknown bike: ${id}`);
  cur = id;
  store.set('bike', id);
  mark(id);
  watchers.forEach(f => f(id));
}
/* returns a function that stops watching; pass it to scope.onLeave() */
export const onBike = f => (watchers.add(f), () => watchers.delete(f));
mark(cur);
