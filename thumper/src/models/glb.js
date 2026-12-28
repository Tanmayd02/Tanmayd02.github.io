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
export { zip } from '../core/zip.js';
