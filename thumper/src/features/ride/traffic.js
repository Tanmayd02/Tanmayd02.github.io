/* The vehicles you share the road with. Modelled in Blender (tools/ride/cars.py); none copies a real make.
   They arrive after the road does, so until then the simple ones drawn in scene.js stand in. */
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { parse } from '../../models/detail.js';
import { rough, unseen } from '../../models/join.js';
import { average, disc } from '../../models/spin.js';
import { reduce } from '../../core/stage.js';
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
/* All moving traffic in one go per shape and material, however many there are. Each vehicle is still an object of its own
   that can be placed, turned and hidden; every frame the ones worth drawing are copied into the lists.
   cars: { g } with g.userData.kind and g.userData.colour */
export function fleet(scene, cars) {
  const M = materials(),
    lists = [],
    eye = new T.Vector3(),
    seen = new T.Frustum(),
    view = new T.Matrix4(),
    ball = new T.Sphere(),
    col = new T.Color();
  for (const kind of new Set(cars.map(c => c.g.userData.kind))) {
    const mine = cars.filter(c => c.g.userData.kind === kind),
      all = shapes[kind].map(([m, geo]) => {
        const im = new T.InstancedMesh(geo, M[m] || M.dull, mine.length);
        im.instanceMatrix.setUsage(T.DynamicDrawUsage);
        im.receiveShadow = true;
        im.frustumCulled = false; // the lists below already leave out what is behind you
        if (m === 'paint') mine.forEach((_, i) => im.setColorAt(i, col));
        scene.add(im);
        return [m, im];
      });
    /* one plain shape per kind for the shadows */
    const solid = rough(
      mergeGeometries(
        shapes[kind]
          .filter(([m]) => m !== 'lamp')
          .map(([, g]) => new T.BufferGeometry().setAttribute('position', g.attributes.position).setIndex(g.index)),
        false,
      ),
      0.03,
    );
    const sh = new T.InstancedMesh(solid, unseen, mine.length);
    sh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    sh.castShadow = true;
    sh.frustumCulled = false;
    sh.count = 0;
    sh.onBeforeShadow = () => (sh.count = sh.userData.n);
    sh.onAfterShadow = () => (sh.count = 0);
    scene.add(sh);
    lists.push([mine, all, sh]);
  }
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
  return camera => {
    camera.getWorldPosition(eye);
    if (blurs) spin();
    camera.updateMatrixWorld();
    seen.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const [mine, all, sh] of lists) {
      let n = 0,
        k = 0;
      for (const { g } of mine) {
        if (!g.visible) continue;
        const d = g.position.distanceTo(eye);
        if (d > 620) continue;
        g.updateMatrixWorld();
        if (d < 75) sh.setMatrixAt(k++, g.matrixWorld); // further off no shadow is drawn
        ball.center.copy(g.position).y += 1;
        ball.radius = g.userData.half + 1;
        if (!seen.intersectsSphere(ball)) continue;
        for (const [m, im] of all) {
          im.setMatrixAt(n, g.matrixWorld);
          if (m === 'paint') im.setColorAt(n, col.set(g.userData.colour));
        }
        n++;
      }
      sh.userData.n = k;
      sh.visible = k > 0;
      sh.instanceMatrix.needsUpdate = true;
      for (const [, im] of all) {
        im.count = n;
        im.visible = n > 0;
        im.instanceMatrix.needsUpdate = true;
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
      }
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
      if (to === far) (G.userData.herd ??= []).push({ im, close: false });
    }
  }
  G.add(full, far);
  full.visible = false;
  /* between the full shapes and the ones drawn with the whole road, a stretch draws its own light ones */
  G.userData.near = (v, listed) => {
    full.visible = v;
    far.visible = !v;
    if (!v && !listed) far.children.forEach(im => (im.visible = true));
  };
}
