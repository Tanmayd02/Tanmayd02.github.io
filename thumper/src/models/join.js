/* A bike is about three hundred pieces, because the garage takes it apart. On the road nobody does, so pieces that
   move together are drawn as one. The pieces themselves stay where they are, on a layer no camera looks at.

   Two things decide what can be joined:
   - what moves it: the joined mesh hangs under the same hinge (wheel, fork, suspension) as the pieces it replaces
   - what it looks like: plain materials that differ only in colour, roughness and shine become one material, with
     those three stored in the shape. Everything else is joined only with its own material */
import * as T from 'three';

const still = () => {};
const ASIDE = 3; // the layer for pieces that have been joined
const MAPS = ['aoMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'bumpMap'];
const plain = m =>
  m.isMeshStandardMaterial &&
  !m.transparent &&
  !m.map &&
  !m.emissiveMap &&
  !m.alphaMap &&
  !m.alphaTest &&
  !m.wireframe &&
  m.emissive.getHex() === 0 &&
  (m.userData.grain || m.onBeforeCompile === T.Material.prototype.onBeforeCompile); // grain is too fine to see on the road
/* everything that has to be equal before two plain materials can be one */
const family = m =>
  [
    m.type,
    m.side,
    m.flatShading,
    m.envMapIntensity,
    ...MAPS.map(k => m[k]?.uuid || ''),
    m.aoMap ? m.aoMapIntensity : '',
    m.normalMap ? m.normalScale.toArray() : '',
    ...(m.isMeshPhysicalMaterial ? [m.clearcoat, m.clearcoatRoughness, m.sheen, m.transmission, m.anisotropy, m.iridescence, m.ior] : []),
  ].join();

function shared(m, vertexColors = true) {
  const c = m.clone();
  c.name = 'joined';
  c.color.set(0xffffff);
  c.roughness = c.metalness = 1;
  c.vertexColors = vertexColors;
  c.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 finish;\nvarying vec2 vFinish;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFinish = finish;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vFinish;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor *= vFinish.x;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= vFinish.y;');
  };
  c.customProgramCacheKey = () => 'joined';
  return c;
}

const local = o => {
  if (o.matrixAutoUpdate) o.updateMatrix();
  return o.matrix;
};
/* the nodes that turn when the wheels roll or the bars are turned, found by trying it */
function hinges(b) {
  const at = () => {
    const m = new Map();
    b.root.traverse(o => m.set(o, local(o).toArray()));
    return m;
  };
  b.setSteer(0);
  b.setSpin(0);
  const rest = at(),
    out = new Set();
  b.setSteer(0.3);
  b.setSpin(0.7);
  const moved = at();
  b.setSteer(0);
  b.setSpin(0);
  for (const [o, m] of rest) if (moved.get(o).some((v, i) => Math.abs(v - m[i]) > 1e-9)) out.add(o);
  return out;
}

/* A rough copy for the shadow: corners closer together than `cell` metres become one, and what falls flat is left out.
   A dot of the bike's shadow on the road is about 3 cm, so nothing of this can be seen. */
export function rough(g, cell = 0.012) {
  const { array: P, count } = g.attributes.position,
    I = g.index.array,
    at = new Map(),
    to = new Uint32Array(count),
    out = [];
  for (let i = 0; i < count; i++) {
    const k =
      (Math.round(P[i * 3] / cell) + 1024) * 4194304 +
      (Math.round(P[i * 3 + 1] / cell) + 1024) * 2048 +
      Math.round(P[i * 3 + 2] / cell) +
      1024;
    if (!at.has(k)) {
      at.set(k, out.length / 3);
      out.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
    }
    to[i] = at.get(k);
  }
  const J = [];
  for (let i = 0; i < I.length; i += 3) {
    const a = to[I[i]],
      b = to[I[i + 1]],
      c = to[I[i + 2]];
    if (a !== b && b !== c && c !== a) J.push(a, b, c);
  }
  const r = new T.BufferGeometry();
  r.setAttribute('position', new T.Float32BufferAttribute(out, 3));
  r.setIndex(J);
  return r;
}
/* A shape that only throws a shadow. It is drawn as a list of one while the shadow is made and as a list of none after,
   and three.js sends nothing to the graphics card for an empty list. */
export const unseen = new T.MeshBasicMaterial();
const IDENT = new T.Matrix4();
export function caster(geometry) {
  const m = new T.InstancedMesh(geometry, unseen, 1);
  m.setMatrixAt(0, IDENT);
  m.count = 0;
  m.castShadow = true;
  m.frustumCulled = false;
  m.onBeforeShadow = () => (m.count = 1);
  m.onAfterShadow = () => (m.count = 0);
  m.userData.joined = true;
  return m;
}
/* one list of pieces -> one shape, in the space of `to` */
export function weld(list, to, rich, bare) {
  const inv = to.matrixWorld.clone().invert(),
    m = new T.Matrix4(),
    n3 = new T.Matrix3(),
    v = new T.Vector3(),
    uvs = bare ? [] : ['uv', 'uv1'].filter(k => list.some(o => o.geometry.attributes[k]));
  let n = 0,
    k = 0;
  for (const o of list) {
    n += o.geometry.attributes.position.count;
    k += (o.geometry.index || o.geometry.attributes.position).count;
  }
  const P = new Float32Array(n * 3),
    N = !bare && new Float32Array(n * 3),
    U = Object.fromEntries(uvs.map(q => [q, new Float32Array(n * 2)])),
    C = rich && new Float32Array(n * 3),
    F = rich && new Float32Array(n * 2),
    I = n > 65535 ? new Uint32Array(k) : new Uint16Array(k);
  let a = 0,
    i = 0;
  for (const o of list) {
    const g = o.geometry,
      { position, normal, color } = g.attributes,
      c = position.count,
      mat = o.material;
    m.multiplyMatrices(inv, o.matrixWorld);
    n3.getNormalMatrix(m);
    const flip = m.determinant() < 0;
    for (let j = 0; j < c; j++) {
      v.fromBufferAttribute(position, j)
        .applyMatrix4(m)
        .toArray(P, (a + j) * 3);
      if (normal && !bare)
        v.fromBufferAttribute(normal, j)
          .applyMatrix3(n3)
          .normalize()
          .toArray(N, (a + j) * 3);
      for (const q of uvs) {
        const u = g.attributes[q];
        if (u) ((U[q][(a + j) * 2] = u.getX(j)), (U[q][(a + j) * 2 + 1] = u.getY(j)));
      }
      if (rich) {
        const own = mat.vertexColors && color;
        C[(a + j) * 3] = mat.color.r * (own ? color.getX(j) : 1);
        C[(a + j) * 3 + 1] = mat.color.g * (own ? color.getY(j) : 1);
        C[(a + j) * 3 + 2] = mat.color.b * (own ? color.getZ(j) : 1);
        F[(a + j) * 2] = mat.roughness;
        F[(a + j) * 2 + 1] = mat.metalness;
      }
    }
    const x = g.index,
      t = (x || position).count;
    for (let j = 0; j < t; j += 3)
      for (let q = 0; q < 3; q++) {
        const w = j + (flip ? [0, 2, 1][q] : q);
        I[i++] = a + (x ? x.getX(w) : w);
      }
    a += c;
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(P, 3));
  if (!bare) g.setAttribute('normal', new T.BufferAttribute(N, 3));
  for (const q of uvs) g.setAttribute(q, new T.BufferAttribute(U[q], 2));
  if (rich) {
    g.setAttribute('color', new T.BufferAttribute(C, 3));
    g.setAttribute('finish', new T.BufferAttribute(F, 2));
  }
  g.setIndex(new T.BufferAttribute(I, 1));
  return g;
}

/* Where on the bike a piece sits: tail, engine room, or what a rider sees. Joined pieces are skipped as a whole when they are
   out of view, so pieces far apart are kept apart. */
const ball = new T.Sphere();
const place = (o, home) => {
  o.geometry.boundingSphere || o.geometry.computeBoundingSphere();
  ball.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld).applyMatrix4(home);
  const { x, y } = ball.center;
  return x < -0.22 ? 'tail' : y < 0.62 && x < 0.3 ? 'low' : 'top';
};
/* Smaller than this, a piece is less than one dot of the shadow */
const SPECK = 0.032;

/* loose: part ids that must be able to move or vanish on their own. Returns { undo } */
export function join(b, loose = []) {
  const stops = hinges(b),
    groups = new Map(),
    aside = [],
    dark = new Map(), // hinge -> pieces that throw a shadow
    made = [],
    owned = [],
    quiet = [];
  for (const id of loose) if (b.parts[id]) stops.add(b.parts[id]);
  b.root.updateMatrixWorld(true);
  const home = b.root.matrixWorld.clone().invert();
  b.root.traverse(o => {
    if (o.isInstancedMesh && o.castShadow) ((o.castShadow = false), quiet.push(o)); // the chain: inside the bike's own shadow
    if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material) || !(o.layers.mask & 1) || o.userData.joined) return;
    if (Object.keys(o.geometry.morphAttributes).length || !o.geometry.attributes.normal) return;
    let to = o,
      seen = true;
    while (to && to !== b.root && !stops.has(to)) to = to.parent;
    for (let q = o; q && q !== b.root.parent; q = q.parent) seen &&= q.visible;
    if (!seen) return;
    const rich = plain(o.material),
      where = to === b.root ? place(o, home) : (place(o, home), ''),
      key = to.uuid + where + (rich ? family(o.material) : o.material.uuid) + (o.receiveShadow ? 1 : 0);
    if (!groups.has(key)) groups.set(key, { to, rich, where, list: [], material: o.material, receive: o.receiveShadow });
    groups.get(key).list.push(o);
    if (o.castShadow && ball.radius > SPECK) dark.has(to) ? dark.get(to).push(o) : dark.set(to, [o]);
  });
  const below = [];
  for (const { to, rich, where, list, material, receive } of groups.values()) {
    for (const o of list) if (o.castShadow) ((o.castShadow = false), quiet.push(o)); // the joined shadow has it
    if (list.length === 1) continue; // nothing to gain by joining
    let look = material;
    if (rich) owned.push((look = shared(material)));
    const m = new T.Mesh(weld(list, to, rich), look);
    m.receiveShadow = receive;
    m.userData.joined = true;
    m.userData.pid = list[0].userData.pid;
    m.renderOrder = list[0].renderOrder;
    made.push([to, m]);
    if (where === 'tail' || where === 'low') below.push(m);
    aside.push(...list);
  }
  for (const [to, list] of dark) made.push([to, caster(rough(weld(list, to, false, true)))]);
  for (const [to, m] of made) to.add(m);
  for (const o of aside) {
    o.layers.set(ASIDE);
    if (!o.children.length) o.updateMatrixWorld = still; // nobody asks where it is
    o.geometry.dispose(); // off the graphics card; it goes back by itself when it is drawn again
  }
  return {
    pieces: aside.length,
    meshes: made.length,
    /* the engine and the tail are out of sight from the saddle: behind you, or under the tank */
    seat: v => below.forEach(m => (m.visible = !v)),
    undo() {
      for (const [to, m] of made) {
        to.remove(m);
        m.geometry.dispose();
        if (m.isInstancedMesh) m.dispose();
      }
      for (const m of owned) m.dispose();
      for (const o of aside) {
        o.layers.set(0);
        delete o.updateMatrixWorld;
      }
      for (const o of quiet) o.castShadow = true;
    },
  };
}

/* Pieces of one shape that each move by themselves, such as a rider's arms and legs: drawn as one list.
   They must hang under the same parent. Returns a function that copies where they are now. */
export function gang(list) {
  const n = list.length,
    shape = list[0].geometry.clone(),
    im = new T.InstancedMesh(shape, shared(list[0].material, false), n),
    finish = new T.InstancedBufferAttribute(new Float32Array(n * 2), 2);
  shape.setAttribute('finish', finish);
  im.setColorAt(0, list[0].material.color);
  im.instanceMatrix.setUsage(T.DynamicDrawUsage);
  im.castShadow = true;
  im.receiveShadow = list[0].receiveShadow;
  im.frustumCulled = false;
  list[0].parent.add(im);
  for (const o of list) o.layers.set(ASIDE);
  return () => {
    let i = 0;
    for (const o of list) {
      if (!o.visible) continue;
      o.updateMatrix();
      im.setMatrixAt(i, o.matrix);
      im.setColorAt(i, o.material.color);
      finish.setXY(i++, o.material.roughness, o.material.metalness);
    }
    im.count = i;
    im.instanceMatrix.needsUpdate = im.instanceColor.needsUpdate = finish.needsUpdate = true;
  };
}
