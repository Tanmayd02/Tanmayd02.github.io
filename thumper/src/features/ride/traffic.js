/* The vehicles you share the road with. Modelled in Blender (tools/ride/cars.py); none copies a real make.
   They arrive after the road does, so until then the simple ones drawn in scene.js stand in. */
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { parse } from '../../models/detail.js';
import { night } from './looks.js';

/* half length, half width, height, what to call it when you hit it */
export const SIZE = {
  hatch: [1.9, 0.84, 1.5, 'a car'],
  suv: [2.16, 0.92, 1.78, 'an SUV'],
  auto: [1.32, 0.67, 1.8, 'an auto'],
  bus: [4.76, 1.24, 3.05, 'a bus'],
  truck: [3.36, 1.22, 2.95, 'a lorry'],
  scooter: [0.92, 0.36, 1.2, 'a scooter'],
};
export const PAINTS = [0xf1f1ee, 0xe4e4e0, 0xaeb3b7, 0x565b60, 0x7c1a18, 0x20324c, 0xc9c2b2, 0x18191b, 0x8f9aa3, 0x5a2a1c];
let mats = null;
const materials = () => {
  if (mats) return mats;
  const m = (roughness, metalness, more = {}) => new T.MeshStandardMaterial({ vertexColors: true, roughness, metalness, ...more });
  mats = {
    paint: m(0.24, 0.12, { envMapIntensity: 1.25 }),
    dull: m(0.72, 0),
    glass: m(0.04, 0.35, { envMapIntensity: 1.6 }),
    metal: m(0.3, 0.85),
    lamp: m(0.12, 0),
  };
  /* lamps shine in their own colour once it gets dark */
  mats.lamp.onBeforeCompile = s => {
    s.uniforms.night = night;
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float night;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor.rgb * (0.12 + night * 2.4);');
  };
  return mats;
};
let shapes = null,
  job = null;
export const ready = () => shapes;
export const load = () =>
  (job ??= (async () => {
    const { default: uri } = await import('../../assets/ride/cars.glb?inline'),
      g = await parse(Uint8Array.from(atob(uri.slice(uri.indexOf(',') + 1)), c => c.charCodeAt(0)).buffer),
      out = {};
    g.scene.updateMatrixWorld(true);
    for (const o of g.scene.children.flatMap(q => (q.isMesh || q.children.length ? [q] : []))) {
      const l = [];
      o.traverse(q => {
        if (!q.isMesh) return;
        const a = q.geometry.clone();
        /* packed whole numbers back to metres, in the ride's own frame */
        const n = a.attributes.position.count,
          P = new Float32Array(n * 3),
          N = new Float32Array(n * 3),
          C = new Float32Array(n * 3),
          c = a.attributes.color;
        for (let i = 0; i < n; i++)
          for (let k = 0; k < 3; k++) {
            P[i * 3 + k] = a.attributes.position.getComponent(i, k);
            N[i * 3 + k] = a.attributes.normal.getComponent(i, k);
            C[i * 3 + k] = c ? c.getComponent(i, k) : 1;
          }
        const b = new T.BufferGeometry();
        b.setAttribute('position', new T.BufferAttribute(P, 3));
        b.setAttribute('normal', new T.BufferAttribute(N, 3));
        b.setAttribute('color', new T.BufferAttribute(C, 3));
        b.setIndex(a.index);
        b.applyMatrix4(q.matrixWorld);
        l.push([q.material.name, b]);
      });
      out[o.userData.name || o.name] = l;
    }
    return (shapes = out);
  })().catch(e => {
    console.warn('Traffic models not loaded', e);
    return null;
  }));

const tints = {};
/* one vehicle that can be moved about */
export function vehicle(kind, colour) {
  const M = materials(),
    g = new T.Group();
  tints[colour] ??= Object.assign(M.paint.clone(), { color: new T.Color(colour) });
  for (const [m, geo] of shapes[kind]) {
    const q = new T.Mesh(geo, m === 'paint' ? tints[colour] : M[m] || M.dull);
    q.castShadow = m !== 'lamp';
    q.receiveShadow = true;
    g.add(q);
  }
  return g;
}
/* a thing that stands still beside the road, or nothing if the models are not here */
export function prop(G, kind, [x, y, z], turn = 0, colour = 0xffffff) {
  if (!shapes?.[kind]) return;
  const g = vehicle(kind, colour);
  g.position.set(x, y, z);
  g.rotation.y = turn;
  g.traverse(o => (o.userData.shared = true));
  G.add(g);
}
/* the light shape as one mesh: far enough away, tinted lamps and glass do not matter */
const light = {};
const whole = kind =>
  (light[kind] ??= (() => {
    const l = (shapes[kind + '-lo'] || shapes[kind]).map(([, g]) => g);
    return mergeGeometries(l, false);
  })());
/* many standing ones. list: { a: [x, y, z], turn, r }. Returns a switch: near(true) shows the full shapes */
export function parked(G, list) {
  const M = materials(),
    mt = new T.Matrix4(),
    qt = new T.Quaternion(),
    up = new T.Vector3(0, 1, 0),
    one = new T.Vector3(1, 1, 1),
    at = new T.Vector3(),
    col = new T.Color(),
    full = new T.Group(),
    far = new T.Group();
  for (const kind of ['hatch', 'suv']) {
    const l = list.filter(o => o.r * 7 - Math.floor(o.r * 7) > 0.38 === (kind === 'hatch'));
    if (!l.length) continue;
    for (const [m, geo, to] of [...shapes[kind].map(([m, g]) => [m, g, full]), ['paint', whole(kind), far]]) {
      const im = new T.InstancedMesh(geo, M[m] || M.dull, l.length);
      l.forEach(({ a, turn, r }, i) => {
        im.setMatrixAt(i, mt.compose(at.set(...a), qt.setFromAxisAngle(up, turn), one));
        if (m === 'paint') im.setColorAt(i, col.set(PAINTS[Math.floor(r * 977) % PAINTS.length]));
      });
      im.castShadow = to === full && (m === 'paint' || m === 'dull');
      im.receiveShadow = true;
      to.add(im);
    }
  }
  G.add(full, far);
  full.visible = false;
  G.userData.near = v => {
    full.visible = v;
    far.visible = !v;
  };
}
