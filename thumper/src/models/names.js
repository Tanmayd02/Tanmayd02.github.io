/* The maker's name on the tank and the model's on the side panel, as raised metal letters that follow the surface.
   Cut from this site's own typeface by tools/models/names.py. They name the bike; they are not the makers' badges. */
import * as T from 'three';

const FINISH = {
  chrome: [0xe3e6e9, 1, 0.16],
  brass: [0xd0a65a, 1, 0.24],
  black: [0x1b1c1e, 0.7, 0.3], // on white panels
  red: [0xc4281e, 0.2, 0.38],
  white: [0xe8e8e4, 0.1, 0.4],
};
/* where along the part (0 back, 1 front), how high (0 bottom, 1 top), letter height in millimetres, slope in degrees */
export const PLACE = {
  cb350rs: { tank: ['honda', 0.6, 0.56, 21, 0], panel: [0.47, 0.2, 9.5, 0] },
  hness: { tank: ['honda', 0.62, 0.75, 18, 0], panel: [0.5, 0.755, 8.5, 0] },
  meteor350: { tank: ['royal-enfield', 0.6, 0.55, 13, 0], panel: [0.5, 0.62, 10.5, 0] },
  classic350: { tank: ['royal-enfield', 0.58, 0.55, 13, 0], panel: [0.5, 0.62, 10.5, 0], finish: 'brass' },
  bullet350: { tank: ['royal-enfield', 0.58, 0.55, 13, 0], panel: [0.5, 0.62, 10.5, 0], finish: 'brass' },
  hunter350: { tank: ['royal-enfield', 0.42, 0.5, 13, 0], panel: [0.5, 0.62, 10.5, 0] },
  scrambler400x: { tank: ['triumph', 0.25, 0.52, 15, 0], panel: [0.5, 0.6, 8, 0] },
  speed400: { tank: ['triumph', 0.4, 0.5, 16, 0], panel: [0.5, 0.6, 9.5, 0] },
};
let words = null,
  job = null;
export const loadNames = () =>
  (job ??= (async () => {
    const [{ default: uri }, { parse }] = await Promise.all([import('../assets/models/names.glb?inline'), import('./detail.js')]),
      g = await parse(Uint8Array.from(atob(uri.slice(uri.indexOf(',') + 1)), c => c.charCodeAt(0)).buffer),
      out = {};
    g.scene.updateMatrixWorld(true);
    g.scene.traverse(o => {
      if (!o.isMesh) return;
      const { position: p, normal: n } = o.geometry.attributes,
        P = new Float32Array(p.count * 3),
        N = new Float32Array(p.count * 3),
        v = new T.Vector3();
      let half = 0;
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i)
          .applyMatrix4(o.matrixWorld)
          .toArray(P, i * 3);
        half = Math.max(half, Math.abs(P[i * 3]));
        v.fromBufferAttribute(n, i)
          .transformDirection(o.matrixWorld)
          .toArray(N, i * 3);
      }
      const name = o.userData.name || o.name || o.parent.name;
      out[name] = { P, N, half, index: o.geometry.index };
    });
    return (words = out);
  })().catch(e => {
    console.warn('Names not loaded', e);
    return null;
  }));

const ray = new T.Raycaster(),
  mats = {};
const finish = k => {
  const [c, metalness, roughness] = FINISH[k];
  return (mats[k] ??= new T.MeshStandardMaterial({ color: c, metalness, roughness, envMapIntensity: 1.3 }));
};
/* least squares for z = a + bx + cy + dx² + exy + fy². A cast badge is one smooth piece, whatever is under it */
function smooth(pts) {
  const n = 6,
    A = Array.from({ length: n }, () => new Float64Array(n + 1)),
    row = (x, y) => [1, x, y, x * x, x * y, y * y];
  for (const [x, y, z] of pts) {
    const r = row(x, y);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) A[i][j] += r[i] * r[j];
      A[i][n] += r[i] * z;
    }
  }
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let k = i + 1; k < n; k++) if (Math.abs(A[k][i]) > Math.abs(A[p][i])) p = k;
    [A[i], A[p]] = [A[p], A[i]];
    if (Math.abs(A[i][i]) < 1e-14) return null;
    for (let k = 0; k < n; k++) {
      if (k === i) continue;
      const f = A[k][i] / A[i][i];
      for (let j = i; j <= n; j++) A[k][j] -= f * A[i][j];
    }
  }
  const c = A.map((r, i) => r[n] / r[i]);
  return {
    z: (x, y) => row(x, y).reduce((s, v, i) => s + v * c[i], 0),
    dx: (x, y) => c[1] + 2 * c[3] * x + c[4] * y,
    dy: (x, y) => c[2] + c[4] * x + 2 * c[5] * y,
  };
}
/* one word on one side of one part. Works in the part's own space, so it does not matter where the bike is standing */
function stick(P, pid, side, word, [u, v, mm, slope], look) {
  const W = words[word];
  if (!W) return;
  P.updateWorldMatrix(true, true);
  const back = P.matrixWorld.clone().invert(),
    solid = [],
    box = new T.Box3(),
    one = new T.Box3(),
    m = new T.Matrix4();
  P.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || o.userData.decal) return;
    solid.push(o);
    o.geometry.boundingBox || o.geometry.computeBoundingBox();
    box.union(one.copy(o.geometry.boundingBox).applyMatrix4(m.multiplyMatrices(back, o.matrixWorld)));
  });
  if (box.isEmpty()) return;
  const h = mm / 1000,
    cx = T.MathUtils.lerp(box.min.x, box.max.x, u),
    cy = T.MathUtils.lerp(box.min.y, box.max.y, v),
    a = (side * slope * Math.PI) / 180,
    ca = Math.cos(a),
    sa = Math.sin(a),
    at = (x, y) => [cx + side * (x * ca - y * sa), cy + x * sa + y * ca],
    o = new T.Vector3(),
    d = new T.Vector3(0, 0, -side).transformDirection(P.matrixWorld),
    pts = [];
  let under = null;
  for (let i = 0; i <= 14; i++)
    for (let j = 0; j <= 3; j++) {
      const x = (i / 14 - 0.5) * 2 * W.half * h,
        y = (j / 3 - 0.5) * h * 1.2,
        [px, py] = at(x, y);
      ray.set(o.set(px, py, side * 1.5).applyMatrix4(P.matrixWorld), d);
      const q = ray.intersectObjects(solid, false).find(k => k.face);
      if (!q) continue;
      const z = o.copy(q.point).applyMatrix4(back).z * side;
      if (z <= 0) continue;
      pts.push([x, y, z]);
      if (i === 7 && j === 1) under = [].concat(q.object.material)[0].color;
    }
  if (pts.length < 42) return;
  const f = smooth(pts);
  if (!f) return;
  /* rest on the highest point underneath, so no letter sinks in */
  const lift = Math.max(0, ...pts.map(([x, y, z]) => z - f.z(x, y))) * 0.6,
    n = W.P.length / 3,
    pos = new Float32Array(n * 3),
    nor = new Float32Array(n * 3),
    X = new T.Vector3(),
    Y = new T.Vector3(),
    Z = new T.Vector3(),
    q = new T.Vector3();
  for (let i = 0; i < n; i++) {
    const x = W.P[i * 3] * h,
      y = W.P[i * 3 + 1] * h,
      t = W.P[i * 3 + 2] * h,
      [px, py] = at(x, y);
    X.set(side * ca, sa, side * f.dx(x, y)).normalize();
    Y.set(-side * sa, ca, side * f.dy(x, y)).normalize();
    Z.crossVectors(X, Y).normalize();
    Y.crossVectors(Z, X);
    q.set(px, py, side * (f.z(x, y) + lift)).addScaledVector(Z, t);
    q.toArray(pos, i * 3);
    q.set(0, 0, 0)
      .addScaledVector(X, W.N[i * 3])
      .addScaledVector(Y, W.N[i * 3 + 1])
      .addScaledVector(Z, W.N[i * 3 + 2])
      .normalize()
      .toArray(nor, i * 3);
  }
  const inner = P.children[0],
    g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(pos, 3));
  g.setAttribute('normal', new T.BufferAttribute(nor, 3));
  g.setIndex(W.index);
  g.applyMatrix4(m.multiplyMatrices(back, inner.matrixWorld).invert());
  const light = under && under.r * 0.3 + under.g * 0.6 + under.b * 0.1 > 0.42,
    mesh = new T.Mesh(g, finish(light ? 'black' : look));
  mesh.userData = { pid, decal: true };
  mesh.castShadow = mesh.receiveShadow = true;
  inner.add(mesh);
}
function put(b) {
  const p = b.names || PLACE[b.id]; // a detailed model says where its own surfaces take a name
  if (!p) return;
  const [maker, ...tank] = p.tank;
  const [onTank, onPanel = onTank] = [].concat(p.finish || 'chrome');
  for (const [pid, word, where, look] of [
    ['fuel-tank', maker, tank, onTank],
    ['side-panels', b.id, p.panel, onPanel],
  ]) {
    if (b.parts[pid]) for (const side of [1, -1]) stick(b.parts[pid], pid, side, word, where, look);
  }
}
/* at once if the letters are here, otherwise as soon as they are */
export function addNames(b) {
  if (words) return put(b);
  const { id, parts, names } = b;
  loadNames().then(ok => ok && !b.gone && put({ id, names, parts: { ...parts } }));
}
