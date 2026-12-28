/* Saved preferences, in one versioned record: localStorage.thumper = { v, data }.
   Version 1 was a set of loose keys (thumper-bike, thumper-cm, thumper-paint, ...). They are copied across once
   and left where they are, so going back to an older build still finds them. */
export const VERSION = 2;
export const KEY = 'thumper';
const OLD = 'thumper-';

const isRecord = x => x && typeof x === 'object' && !Array.isArray(x);

/* Each step takes the data of version n and returns version n + 1. Add new steps, never edit old ones. */
export const MIGRATIONS = {
  1: data => data,
};

function readOld(area) {
  const data = {};
  for (let i = 0; i < area.length; i++) {
    const k = area.key(i);
    if (!k || !k.startsWith(OLD)) continue;
    try {
      data[k.slice(OLD.length)] = JSON.parse(area.getItem(k));
    } catch {
      /* one unreadable value must not lose the others */
    }
  }
  return data;
}

const safeArea = () => {
  try {
    return globalThis.localStorage || null;
  } catch {
    return null; // storage can be blocked outright
  }
};

export function createStorage(area = safeArea()) {
  let memory = { v: VERSION, data: {} };

  function load() {
    if (!area) return memory;
    let raw;
    try {
      raw = area.getItem(KEY);
    } catch {
      return memory;
    }
    if (raw !== null) {
      try {
        const r = JSON.parse(raw);
        if (isRecord(r) && Number.isInteger(r.v) && isRecord(r.data)) return upgrade(r);
      } catch {
        /* falls through to the backup below */
      }
      try {
        area.setItem(KEY + '.broken', raw);
      } catch {
        /* no room for a backup */
      }
    }
    return upgrade({ v: 1, data: readOld(area) });
  }

  function upgrade(r) {
    let { v, data } = r;
    const from = v;
    while (v < VERSION) data = MIGRATIONS[v++](data);
    const next = { ...r, v, data }; // a record from a newer build keeps its own version number
    if (from !== v) save(next);
    return next;
  }

  function save(r) {
    memory = r;
    if (!area) return false;
    try {
      area.setItem(KEY, JSON.stringify(r));
      return true;
    } catch {
      return false; // full or blocked: carry on for this visit
    }
  }

  memory = load();
  return {
    get version() {
      return memory.v;
    },
    get(key, fallback) {
      const v = Object.hasOwn(memory.data, key) ? memory.data[key] : undefined;
      return v === undefined || v === null ? fallback : structuredClone(v);
    },
    set(key, value) {
      const now = area ? load() : memory; // another tab may have saved since
      return save({ ...now, data: { ...now.data, [key]: structuredClone(value) } });
    },
    remove(key) {
      const now = area ? load() : memory,
        data = { ...now.data };
      delete data[key];
      return save({ ...now, data });
    },
  };
}
