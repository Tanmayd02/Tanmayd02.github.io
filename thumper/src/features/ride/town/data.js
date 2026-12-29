/* Reads the packed map (tools/ride/town.py). No page and no graphics in here: the page, the builder and the tests share it.
   Metres; x is east, z is south, and 0, 0 is latitude 28.46, longitude 77.0675. */
export const LAND = { plots: 1, shops: 2, park: 3, wood: 4, golf: 5, water: 6, pitch: 7, works: 8, site: 9 };

const reader = bytes => {
  let at = 0;
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const big = () => {
    let n = 0,
      s = 1;
    for (;;) {
      const b = bytes[at++];
      n += (b & 127) * s;
      if (b < 128) return n;
      s *= 128;
    }
  };
  return {
    byte: () => bytes[at++],
    big,
    zig: () => {
      const n = big();
      return n % 2 ? -(n + 1) / 2 : n / 2;
    },
    short: () => ((at += 2), v.getUint16(at - 2, true)),
    long: () => ((at += 4), v.getUint32(at - 4, true)),
    take: n => bytes.subarray(at, (at += n)),
  };
};

/* every road: { i, cls, w, one, bridge, name, p: [x, z, x, z ...], y: heights or null } */
export function readNet(bytes) {
  const r = reader(bytes),
    size = r.long(),
    n = r.long(),
    head = JSON.parse(new TextDecoder().decode(r.take(size))),
    roads = [];
  for (let i = 0; i < n; i++) {
    const cls = r.byte(),
      flags = r.byte(),
      w = r.byte() / 10,
      name = r.big(),
      k = r.big(),
      p = new Float32Array(k * 2);
    let x = 0,
      z = 0;
    for (let j = 0; j < k; j++) {
      p[j * 2] = (x += r.zig()) * head.unit;
      p[j * 2 + 1] = (z += r.zig()) * head.unit;
    }
    roads.push({
      i,
      cls: head.classes[cls],
      rank: cls,
      w,
      one: !!(flags & 1),
      bridge: !!(flags & 2),
      name: head.names[name],
      p,
      y: flags & 4 ? Float32Array.from({ length: k }, () => r.byte() / 10) : null,
    });
  }
  return { ...head, roads };
}

/* one block: { buildings: [{ type, h, p: [x, z ...] }], land(x, z) } */
export function readBlock(bytes, i, j, { half, blocks, unit }) {
  const r = reader(bytes),
    n = r.long(),
    w = r.short(),
    h = r.short(),
    size = r.long(),
    side = (2 * half) / blocks,
    list = [];
  void size;
  for (let b = 0; b < n; b++) {
    const type = r.byte(),
      high = r.byte() / 2,
      k = r.byte(),
      p = new Float32Array(k * 2);
    let x = 0,
      z = 0;
    for (let q = 0; q < k; q++) {
      p[q * 2] = (x += r.zig()) * unit;
      p[q * 2 + 1] = (z += r.zig()) * unit;
    }
    list.push({ type, h: high, p });
  }
  const map = new Uint8Array(w * h);
  for (let o = 0; o < map.length;) {
    const k = r.byte(),
      len = r.big();
    map.fill(k, o, o + len);
    o += len;
  }
  const x0 = i * side - half,
    z0 = j * side - half;
  return {
    buildings: list,
    land: (x, z) =>
      map[
        Math.max(0, Math.min(h - 1, Math.floor(((z - z0) / side) * h))) * w +
          Math.max(0, Math.min(w - 1, Math.floor(((x - x0) / side) * w)))
      ],
  };
}
export const toWorld = (lat, lon, { origin, per }) => [(lon - origin[1]) * per[0], -(lat - origin[0]) * per[1]];
