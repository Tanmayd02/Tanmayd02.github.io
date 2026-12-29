/* The eight bikes: made on first use, then kept. Three of the ways to ask for one:
   - bike(id)        at once. Whatever is there; if nothing is, the drawn model is built
   - ready(id)       waits for the detailed model where one exists. Never fails: without it you get the drawn one
   - improve(id)     fetches the finest level in the background and swaps it in
   The object handed out for a bike never changes, only what is inside it, so a view can keep hold of it. */
import { buildBike } from './procedural/models.js';
import { DETAILED, loadDetailed } from './detail.js';
import { assets } from '../core/assets.js';
import { coarse } from '../core/renderer.js';
import { quality } from '../app/graphics.js';
import { rest } from '../core/rest.js';
import { store } from '../app/state.js';
import { seal } from './seal.js';

export const paints = store.get('paint', {});
const resting = new Set(), // built, but off the graphics card
  failed = new Set(),
  watchers = new Set();
const key = id => 'bike:' + id;
const free = b => (resting.delete(key(b.id)), b.dispose());

export const bike = id => (
  resting.delete(key(id)), // whoever asks for it is about to draw it
  assets.get(
    key(id),
    () => {
      const b = buildBike(id);
      if (paints[id]) b.setPaint(paints[id]);
      seal(b, true);
      return b;
    },
    free,
  )
);
/* told when a bike's insides have been replaced */
export const onChange = f => (watchers.add(f), () => watchers.delete(f));
export const hasDetail = id => !!DETAILED[id];
export const madeHow = id => DETAILED[id]?.note; // when a model needs a caveat of its own
export const isReady = (id, lod = 1) => !DETAILED[id] || failed.has(id) || (assets.peek(key(id))?.lod ?? 9) <= lod;
export const detailFailed = id => failed.has(id);

/* put a new bike inside the object everyone already holds */
function adopt(old, b) {
  const root = old.root,
    was = [...root.children],
    M = old.M,
    shut = old.shut;
  b.drive.select(old.drive.gear, true); // the same gear is still in
  root.clear();
  root.add(...b.root.children);
  Object.assign(old, b, { root });
  old.dispose.call({ root: { traverse: f => was.forEach(c => c.traverse(f)) }, M });
  old.setPaint(paints[old.id]);
  old.shut = undefined; // the new insides have not been told yet
  seal(old, shut);
}

const jobs = new Map();
export async function ready(id, lod = 1) {
  if (isReady(id, lod)) return bike(id);
  const k = id + lod;
  if (!jobs.has(k))
    jobs.set(
      k,
      loadDetailed(id, lod)
        .then(b => {
          const old = assets.peek(key(id));
          if (old && (old.lod ?? 9) <= lod) return b.dispose(); // something as good came first
          if (paints[id]) b.setPaint(paints[id]);
          if (old) {
            adopt(old, b);
            watchers.forEach(f => f(id));
          } else {
            seal(b, true);
            assets.get(key(id), () => b, free);
          }
        })
        .catch(e => {
          console.warn(e);
          if ((assets.peek(key(id))?.lod ?? 9) > 2) failed.add(id); // keep a coarser detailed one if there is one
        })
        .finally(() => jobs.delete(k)),
    );
  await jobs.get(k);
  return bike(id);
}
/* phones stay on the middle level, unless someone asks for the best: they show it at the size it was made for */
export const improve = id => (hasDetail(id) && quality.get('lod') === 0 && !failed.has(id) ? ready(id, 0) : Promise.resolve(bike(id)));

export const repaint = (id, o) => {
  if (o) paints[id] = o;
  else delete paints[id];
  bike(id).setPaint(o);
  store.set('paint', paints);
};
/* a view says which bike it shows, so memory can be freed for the rest */
export function showing(view, id) {
  assets.hold(view, id && key(id));
  /* the others stay built, but off the graphics card until someone looks at them again */
  for (const k of assets.keys('bike')) if (!assets.held(k) && !resting.has(k)) (rest(assets.peek(k).root), resting.add(k));
  if (id) resting.delete(key(id));
}
/* phones have less room, and going back to a third bike there is rare */
export const tidy = (keep = coarse ? 2 : 4) => assets.trim('bike', keep);
