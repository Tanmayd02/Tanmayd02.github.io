/* The eight engineering models: built from code on first use, then kept. Paint choices are applied as they are built. */
import { buildBike } from './procedural/models.js';
import { assets, disposeObject } from '../core/assets.js';
import { store } from '../app/state.js';

export const paints = store.get('paint', {});
export const bike = id =>
  assets.get(
    'bike:' + id,
    () => {
      const b = buildBike(id);
      if (paints[id]) b.setPaint(paints[id]);
      return b;
    },
    b => disposeObject(b.root),
  );
export const repaint = (id, o) => {
  if (o) paints[id] = o;
  else delete paints[id];
  bike(id).setPaint(o);
  store.set('paint', paints);
};
/* a view says which bike it shows, so memory can be freed for the rest */
export const showing = (view, id) => assets.hold(view, id && 'bike:' + id);
export const tidy = (keep = 4) => assets.trim('bike', keep);
