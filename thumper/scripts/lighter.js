/* Adds lighter shapes of every vehicle to cars.glb: NAME-lo for the middle distance, NAME-far for the end of the street.
   One mesh each, coloured per corner. Run after pack.js: node scripts/lighter.js */
import { readFile, stat, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { Logger, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize, meshopt } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

const WANT = {
  hatch: [0, 170],
  suv: [0, 170],
  auto: [900, 170],
  bus: [760, 130],
  truck: [860, 150],
  scooter: [760, 120],
  moped: [620, 110],
};
const file = fileURLToPath(new URL('../src/assets/ride/cars.glb', import.meta.url));
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
MeshoptSimplifier.useExperimentalFeatures = true;
const io = new NodeIO()
    .setLogger(new Logger(Logger.Verbosity.ERROR))
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder }),
  doc = await io.readBinary(new Uint8Array(await readFile(file)));
await doc.transform(dequantize());
const root = doc.getRoot(),
  scene = root.listScenes()[0],
  name = n => n.getName(),
  mul = (m, p, w) => [0, 1, 2].map(i => m[i] * p[0] + m[4 + i] * p[1] + m[8 + i] * p[2] + m[12 + i] * w);
for (const n of scene.listChildren()) if (/-(far)$/.test(name(n))) (scene.removeChild(n), n.dispose());
const paint = root.listMaterials().find(m => m.getName() === 'paint') || root.listMaterials()[0];
for (const [id, [lo, far]] of Object.entries(WANT)) {
  const top = scene.listChildren().find(n => name(n) === id),
    P = [],
    N = [],
    C = [],
    I = [];
  if (!top) throw new Error('no ' + id);
  top.traverse(n => {
    const mesh = n.getMesh();
    if (!mesh) return;
    const M = n.getWorldMatrix();
    for (const q of mesh.listPrimitives()) {
      const k = P.length / 3,
        p = q.getAttribute('POSITION'),
        nn = q.getAttribute('NORMAL'),
        c = q.getAttribute('COLOR_0');
      for (let i = 0; i < p.getCount(); i++) {
        P.push(...mul(M, p.getElement(i, []), 1));
        const e = mul(M, nn.getElement(i, []), 0),
          L = Math.hypot(...e) || 1;
        N.push(...e.map(v => v / L));
        C.push(...(c ? c.getElement(i, []).slice(0, 3) : [1, 1, 1]));
      }
      for (const i of q.getIndices().getArray()) I.push(i + k);
    }
  });
  const pos = new Float32Array(P),
    att = new Float32Array((P.length / 3) * 6);
  for (let i = 0; i < P.length / 3; i++) att.set([N[i * 3], N[i * 3 + 1], N[i * 3 + 2], C[i * 3], C[i * 3 + 1], C[i * 3 + 2]], i * 6);
  for (const [tag, tris] of [
    ['-lo', lo],
    ['-far', far],
  ]) {
    if (!tris) continue;
    /* close gaps between pieces first, or nothing could be left out */
    let [ix] = MeshoptSimplifier.simplifyWithAttributes(
      new Uint32Array(I),
      pos,
      3,
      att,
      6,
      [0.4, 0.4, 0.4, 1.2, 1.2, 1.2],
      null,
      tris * 3,
      0.12,
      ['Prune', 'Permissive'],
    );
    if (ix.length > tris * 3 * 1.35) [ix] = MeshoptSimplifier.simplifySloppy(new Uint32Array(I), pos, 3, null, tris * 3, 0.2);
    const map = new Map(),
      p2 = [],
      n2 = [],
      c2 = [],
      i2 = [];
    for (const i of ix) {
      if (!map.has(i)) {
        map.set(i, map.size);
        p2.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
        n2.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]);
        c2.push(C[i * 3], C[i * 3 + 1], C[i * 3 + 2]);
      }
      i2.push(map.get(i));
    }
    const buf = root.listBuffers()[0],
      acc = (type, a) => doc.createAccessor().setType(type).setArray(a).setBuffer(buf),
      prim = doc
        .createPrimitive()
        .setAttribute('POSITION', acc('VEC3', new Float32Array(p2)))
        .setAttribute('NORMAL', acc('VEC3', new Float32Array(n2)))
        .setAttribute('COLOR_0', acc('VEC3', new Float32Array(c2)))
        .setIndices(acc('SCALAR', new Uint16Array(i2)))
        .setMaterial(paint);
    const was = scene.listChildren().find(n => name(n) === id + tag);
    if (was) (scene.removeChild(was), was.dispose());
    scene.addChild(doc.createNode(id + tag).setMesh(doc.createMesh(id + tag).addPrimitive(prim)));
    console.log(id + tag, i2.length / 3);
  }
}
await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeNormal: 8, quantizeColor: 8 }));
await writeFile(file, await io.writeBinary(doc));
console.log(Math.round((await stat(file)).size / 1024), 'kB');
