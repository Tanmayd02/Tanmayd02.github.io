/* Bikes in and out of .glb files. */
import * as T from 'three';
import { buildBike } from './procedural/models.js';
import { detailFailed, hasDetail, paints } from './bikes.js';
import { loadDetailed } from './detail.js';
import { checkModel } from './check-model.js';
import { PARTS } from '../data/parts.js';

export async function readModel(file) {
  const buf = await file.arrayBuffer();
  checkModel(file.name, buf);
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  return new GLTFLoader().parseAsync(buf, '');
}
export async function toGLB(id) {
  const [{ GLTFExporter }, { mergeVertices, mergeGeometries }] = await Promise.all([
    import('three/addons/exporters/GLTFExporter.js'),
    import('three/addons/utils/BufferGeometryUtils.js'),
  ]);
  /* a fresh one, so what is on screen may be in pieces or half hidden */
  const src = hasDetail(id) && !detailFailed(id) ? await loadDetailed(id, 0).catch(() => buildBike(id)) : buildBike(id);
  if (paints[id]) src.setPaint(paints[id]);
  const out = new T.Group();
  out.name = id;
  src.root.updateMatrixWorld(true);
  for (const k in src.parts) {
    const g = new T.Group();
    g.name = PARTS[k] ? PARTS[k][0] : k;
    src.parts[k].traverse(o => {
      if (!o.isMesh) return;
      let q = o.geometry;
      if (o.isInstancedMesh) {
        const l = [],
          m = new T.Matrix4();
        for (let i = 0; i < o.count; i++) {
          o.getMatrixAt(i, m);
          l.push(q.clone().applyMatrix4(m));
        }
        q = mergeGeometries(l);
      } else q = q.clone();
      q.applyMatrix4(o.matrixWorld);
      q = mergeVertices(q, 1e-4);
      const m = o.material.clone();
      m.side = o.material.side;
      const n = new T.Mesh(q, m);
      n.name = o.material.name || k;
      g.add(n);
    });
    out.add(g);
  }
  const file = await new Promise((ok, no) => new GLTFExporter().parse(out, ok, no, { binary: true }));
  src.dispose();
  return file;
}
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
