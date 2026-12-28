/* One file in a .zip, for places that only let a page save certain types. */
export function zip(name, buf) {
  // one stored file is all a zip needs to be
  const d = new Uint8Array(buf),
    n = new TextEncoder().encode(name);
  let c = ~0;
  const tb = new Uint32Array(256).map((_, i) => {
    for (let k = 0; k < 8; k++) i = i & 1 ? 0xedb88320 ^ (i >>> 1) : i >>> 1;
    return i;
  });
  for (let i = 0; i < d.length; i++) c = tb[(c ^ d[i]) & 255] ^ (c >>> 8);
  c = ~c >>> 0;
  const h = (sig, cen) => {
    const v = new DataView(new ArrayBuffer(cen ? 46 : 30));
    let p = 0;
    const w = x => {
        v.setUint16(p, x, true);
        p += 2;
      },
      q = x => {
        v.setUint32(p, x, true);
        p += 4;
      };
    q(sig);
    if (cen) w(20);
    w(20);
    w(0);
    w(0);
    w(0);
    w(0x5d9c);
    q(c);
    q(d.length);
    q(d.length);
    w(n.length);
    w(0);
    if (cen) {
      w(0);
      w(0);
      w(0);
      q(0);
      q(0);
    }
    return new Uint8Array(v.buffer);
  };
  const a = h(0x04034b50),
    b = h(0x02014b50, 1),
    e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true);
  e.setUint16(8, 1, true);
  e.setUint16(10, 1, true);
  e.setUint32(12, b.length + n.length, true);
  e.setUint32(16, a.length + n.length + d.length, true);
  return new Blob([a, n, d, b, n, e.buffer], { type: 'application/zip' });
}
