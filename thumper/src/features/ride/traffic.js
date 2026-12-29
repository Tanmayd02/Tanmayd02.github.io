/* The vehicles you share the road with. Modelled in Blender (tools/ride/cars.py); none copies a real make.
   They arrive after the road does, so until then the simple ones drawn in scene.js stand in. */
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { parse } from '../../models/detail.js';
import { unseen } from '../../models/join.js';
import { average, disc } from '../../models/spin.js';
import { reduce } from '../../core/stage.js';
import { quality } from '../../app/graphics.js';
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
/* wheels with spokes: along, out from the middle, height of the axle, radius of the rim. Steel ones look the same turning */
const WHEELS = {
  hatch: [1.16, 0.862, 0.3, 0.186, -1.14, 0.862],
  suv: [1.34, 0.962, 0.36, 0.223, -1.3, 0.962],
  scooter: [0.62, 0.052, 0.235, 0.141, -0.6, 0.052],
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
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor.rgb * (0.12 + night * 4.0);');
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
/* the lighter shapes of a vehicle, each one mesh: '-lo' for the middle distance, '-far' for the end of the street */
const light = {};
const single = (kind, tag) =>
  (light[kind + tag] ??= (() => {
    const l = (shapes[kind + tag] || shapes[kind]).map(([, g]) => g);
    return l.length === 1 ? l[0] : mergeGeometries(l, false);
  })());
const NEAR = { performance: [14, 46], balanced: [20, 62], quality: [28, 85] };
/* All vehicles in one go per shape and material, however many there are, moving or parked. Every frame the ones worth drawing
   are copied into the lists: right beside you in full, further off as a lighter shape, far away as little more than a box.
   cars: { g } with g.userData.kind and g.userData.colour. most: how many of a kind can be in one picture */
export function fleet(scene, cars, most = 150) {
  const M = materials(),
    lists = new Map(),
    eye = new T.Vector3(),
    seen = new T.Frustum(),
    view = new T.Matrix4(),
    ball = new T.Sphere(),
    col = new T.Color();
  const listOf = kind => {
    if (lists.has(kind)) return lists.get(kind);
    const make = (geo, m, n, painted) => {
      const im = new T.InstancedMesh(geo, m, n);
      im.instanceMatrix.setUsage(T.DynamicDrawUsage);
      im.receiveShadow = true;
      im.frustumCulled = false; // what is behind you never gets into the lists
      if (painted) for (let i = 0; i < n; i++) im.setColorAt(i, col.set(0xffffff));
      im.count = 0;
      im.visible = false;
      scene.add(im);
      return im;
    };
    const l = {
      n: [0, 0, 0, 0],
      full: shapes[kind].map(([m, geo]) => [m, make(geo, M[m] || M.dull, 24, m === 'paint')]),
      lo: make(single(kind, '-lo'), M.paint, 60, true),
      far: make(single(kind, '-far'), M.paint, most, true),
      shade: make(single(kind, '-lo'), unseen, 40, false),
    };
    l.far.receiveShadow = false;
    l.shade.castShadow = true;
    l.shade.onBeforeShadow = () => (l.shade.count = l.n[3]);
    l.shade.onAfterShadow = () => (l.shade.count = 0);
    lists.set(kind, l);
    return l;
  };
  /* e: the sixteen numbers of its place */
  const add = (kind, e, colour, long) => {
    const dx = e[12] - eye.x,
      dy = e[13] - eye.y,
      dz = e[14] - eye.z,
      d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (d > 420) return;
    const l = listOf(kind),
      put = (im, k) => {
        im.instanceMatrix.array.set(e, k * 16);
        if (im.instanceColor) col.set(colour).toArray(im.instanceColor.array, k * 3);
      };
    if (d < 48 && l.n[3] < 40) l.shade.instanceMatrix.array.set(e, l.n[3]++ * 16);
    ball.center.set(e[12], e[13] + 1, e[14]);
    ball.radius = long + 1;
    if (!seen.intersectsSphere(ball)) return;
    const [a, b] = NEAR[quality.level];
    if (d < a && l.n[0] < 24) {
      for (const [, im] of l.full) put(im, l.n[0]);
      l.n[0]++;
    } else if (d < b && l.n[1] < 60) put(l.lo, l.n[1]++);
    else if (l.n[2] < most) put(l.far, l.n[2]++);
  };
  /* the wheels of whatever drives faster than a walk, as one list of soft discs over the spokes */
  let blurs = null;
  const one = new T.Vector3(1, 1, 1),
    hub = new T.Matrix4();
  if (!reduce && shapes.hatch) {
    const [x, , y, r] = WHEELS.hatch,
      rings = average(
        shapes.hatch.map(([, geometry]) => ({
          geometry,
          matrix: new T.Matrix4().makeTranslation(-x, -y, 0),
          keep: (a, b, c) => a.z > 0.7 && b.z > 0.7 && c.z > 0.7,
        })),
        r,
      );
    const g = disc(rings, [0, rings.length], [0.03, 0.03, 0.034]);
    g.scale(1 / r, 1 / r, 1);
    blurs = new T.InstancedMesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.7 }), cars.length * 4);
    blurs.instanceMatrix.setUsage(T.DynamicDrawUsage);
    blurs.frustumCulled = false;
    blurs.receiveShadow = true;
    scene.add(blurs);
  }
  const spin = () => {
    let n = 0;
    for (const { g, now = 0 } of cars) {
      const w = g.visible && now > 3 && WHEELS[g.userData.kind];
      if (!w || g.position.distanceTo(eye) > 90) continue;
      g.updateMatrixWorld();
      for (const [x, out] of [
        [w[0], w[1]],
        [w[4], w[5]],
      ])
        for (const e of [-1, 1]) {
          hub
            .makeRotationY(e > 0 ? 0 : Math.PI)
            .scale(one.set(w[3], w[3], 1))
            .setPosition(x, w[2], out * e);
          blurs.setMatrixAt(n++, hub.premultiply(g.matrixWorld));
        }
    }
    blurs.count = n;
    blurs.visible = n > 0;
    blurs.instanceMatrix.needsUpdate = true;
  };
  /* parked: { kind, e, colour }, or nothing */
  return (camera, parked) => {
    camera.updateMatrixWorld();
    camera.getWorldPosition(eye);
    if (blurs) spin();
    seen.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const l of lists.values()) l.n.fill(0);
    for (const { g } of cars) {
      if (!g.visible) continue;
      g.updateMatrixWorld();
      add(g.userData.kind, g.matrixWorld.elements, g.userData.colour, g.userData.half);
    }
    if (parked) for (const p of parked) add(p.kind, p.e, p.colour, 2.4);
    for (const l of lists.values()) {
      const [a, b, c, d] = l.n,
        send = (im, n) => {
          im.count = n;
          im.visible = n > 0;
          if (!n) return;
          im.instanceMatrix.clearUpdateRanges();
          im.instanceMatrix.addUpdateRange(0, n * 16);
          im.instanceMatrix.needsUpdate = true;
          if (im.instanceColor) {
            im.instanceColor.clearUpdateRanges();
            im.instanceColor.addUpdateRange(0, n * 3);
            im.instanceColor.needsUpdate = true;
          }
        };
      for (const [, im] of l.full) send(im, a);
      send(l.lo, b);
      send(l.far, c);
      send(l.shade, d);
      l.shade.count = 0; // only while shadows are drawn
    }
  };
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
/* a parked vehicle for the lists above, from where it stands and a number between 0 and 1 */
const mt = new T.Matrix4(),
  qt = new T.Quaternion(),
  up = new T.Vector3(0, 1, 0),
  one = new T.Vector3(1, 1, 1),
  at = new T.Vector3();
export const parked = (kind, x, y, z, turn, r) => ({
  kind: kind || (r * 7 - Math.floor(r * 7) > 0.38 ? 'hatch' : 'suv'),
  e: Float32Array.from(mt.compose(at.set(x, y, z), qt.setFromAxisAngle(up, turn), one).elements),
  colour: PAINTS[Math.floor(r * 977) % PAINTS.length],
});
