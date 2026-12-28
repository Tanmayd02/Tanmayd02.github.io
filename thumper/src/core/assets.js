/* One place that owns heavy things: built bikes, the studio light, loaders, imported models.
   - get():  build now, keep for next time
   - load(): the same for anything asynchronous. Two callers share one request, and a failure can be retried
   - hold(): "this view is using that". One owner holds one key per slot
   - trim(): free the least recently used items of a kind that nobody holds */
export function createAssets() {
  const items = new Map(), // key -> { value, dispose, used }
    pending = new Map(),
    held = new Map(), // owner -> key
    watchers = new Set();
  let clock = 0;
  const kind = key => key.split(':')[0];
  const tell = (key, state) => watchers.forEach(f => f({ key, state, pending: pending.size }));
  const inUse = key => [...held.values()].includes(key);

  const api = {
    get(key, build, dispose) {
      let i = items.get(key);
      if (!i) items.set(key, (i = { value: build(), dispose }));
      i.used = ++clock;
      return i.value;
    },
    async load(key, fetcher, dispose) {
      if (items.has(key)) return api.get(key);
      if (pending.has(key)) return pending.get(key);
      const job = (async () => {
        try {
          const value = await fetcher();
          items.set(key, { value, dispose, used: ++clock });
          return value;
        } finally {
          pending.delete(key);
          tell(key, items.has(key) ? 'ready' : 'failed');
        }
      })();
      pending.set(key, job);
      tell(key, 'loading');
      return job;
    },
    peek: key => items.get(key)?.value,
    has: key => items.has(key),
    keys: k => [...items.keys()].filter(x => !k || kind(x) === k),
    hold(owner, key) {
      if (key) held.set(owner, key);
      else held.delete(owner);
    },
    held: inUse,
    drop(key) {
      const i = items.get(key);
      if (!i || inUse(key)) return false;
      items.delete(key);
      i.dispose?.(i.value);
      return true;
    },
    trim(k, keep) {
      const free = api
        .keys(k)
        .filter(x => !inUse(x))
        .sort((a, b) => items.get(a).used - items.get(b).used);
      let over = api.keys(k).length - keep;
      while (over-- > 0 && free.length) api.drop(free.shift());
    },
    onChange: f => (watchers.add(f), () => watchers.delete(f)),
  };
  return api;
}
export const assets = createAssets();

/* free everything a three.js object put on the graphics card */
export function disposeObject(root) {
  const seen = new Set(),
    once = x => x?.dispose && !seen.has(x) && (seen.add(x), x.dispose());
  root.traverse(o => {
    once(o.geometry);
    if (o.isInstancedMesh) once(o);
    for (const m of [].concat(o.material || [])) {
      for (const v of Object.values(m)) if (v?.isTexture) once(v);
      once(m);
    }
  });
}
