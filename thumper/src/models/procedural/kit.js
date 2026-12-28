/* Geometry kit: small helpers that every model file uses. Metres; +x forward, +y up, +z the rider's right. */
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const V = (x, y, z = 0) => new T.Vector3(x, y, z);
export const lerp = (a, b, t) => a + (b - a) * t,
  clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/* 1 on a computer, lower on phones: scales curve segments, never the shape */
export const DETAIL = { k: 1 };
const sg = n => (n <= 12 ? n : Math.max(10, Math.round(n * DETAIL.k)));
const AX = { x: g => g.rotateZ(Math.PI / 2), y: g => g, z: g => g.rotateX(Math.PI / 2) };

export const cyl = (r1, r2, h, ax = 'y', n = 28, open = false) => AX[ax](new T.CylinderGeometry(r1, r2, h, sg(n), 1, open));
export const box = (w, h, d, r = 0.004) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const ball = (r, n = 20) => new T.SphereGeometry(r, sg(n), Math.ceil(sg(n) * 0.7));
export const lathe = (pts, ax = 'z', n = 48) =>
  AX[ax](
    new T.LatheGeometry(
      pts.map(p => new T.Vector2(p[0], p[1])),
      sg(n),
    ),
  );
export const ring = (R, r, ax = 'z', n = 64, m = 10) => {
  const g = new T.TorusGeometry(R, r, DETAIL.k < 1 ? Math.min(m, 7) : m, sg(n));
  return ax === 'x' ? g.rotateY(Math.PI / 2) : ax === 'y' ? g.rotateX(Math.PI / 2) : g;
};
export const tube = (pts, r, n = 0, m = 12, tension = 0.5) =>
  new T.TubeGeometry(
    new T.CatmullRomCurve3(
      pts.map(p => V(...p)),
      false,
      'catmullrom',
      tension,
    ),
    sg(n || pts.length * 9),
    r,
    DETAIL.k < 1 ? Math.min(m, 9) : m,
    false,
  );
export const rod = (a, b, r, r2 = r, n = 18) => {
  const A = V(...a),
    B = V(...b),
    d = B.clone().sub(A),
    g = new T.CylinderGeometry(r2, r, d.length(), n);
  return g.applyMatrix4(
    new T.Matrix4().compose(A.add(B).multiplyScalar(0.5), new T.Quaternion().setFromUnitVectors(V(0, 1), d.normalize()), V(1, 1, 1)),
  );
};
export const poly = pts => {
  const s = new T.Shape();
  pts.forEach((p, i) => (i ? s.lineTo(...p) : s.moveTo(...p)));
  s.closePath();
  return s;
};
/* closed smooth outline through points */
export const blob = (pts, k = 0.5) =>
  new T.Shape(
    new T.CatmullRomCurve3(
      pts.map(p => V(p[0], p[1])),
      true,
      'catmullrom',
      k,
    )
      .getPoints(pts.length * 7)
      .map(p => new T.Vector2(p.x, p.y)),
  );
export const rr = (w, h, r, hole = 0) => {
  const s = new T.Shape(),
    a = w / 2,
    b = h / 2;
  s.moveTo(-a + r, -b);
  s.lineTo(a - r, -b);
  s.absarc(a - r, -b + r, r, -Math.PI / 2, 0);
  s.lineTo(a, b - r);
  s.absarc(a - r, b - r, r, 0, Math.PI / 2);
  s.lineTo(-a + r, b);
  s.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI);
  s.lineTo(-a, -b + r);
  s.absarc(-a + r, -b + r, r, Math.PI, Math.PI * 1.5);
  if (hole) {
    const p = new T.Path();
    p.absarc(0, 0, hole, 0, Math.PI * 2, true);
    s.holes.push(p);
  }
  return s;
};
export const circ = (r, hole = 0) => {
  const s = new T.Shape();
  s.absarc(0, 0, r, 0, Math.PI * 2);
  if (hole) {
    const p = new T.Path();
    p.absarc(0, 0, hole, 0, Math.PI * 2, true);
    s.holes.push(p);
  }
  return s;
};
/* extrude centred on z = 0 */
export const ext = (shape, d, bev = 0.002, seg = 14) => {
  const b = Math.min(bev, d * 0.45),
    g = new T.ExtrudeGeometry(shape, {
      depth: d - 2 * b,
      bevelEnabled: b > 0,
      bevelSize: b,
      bevelThickness: b,
      bevelSegments: DETAIL.k < 1 ? 1 : 2,
      curveSegments: DETAIL.k < 1 ? Math.ceil(seg * 0.7) : seg,
    });
  return g.translate(0, 0, -(d - 2 * b) / 2);
};
export const gear = (r, teeth, d, hole = 0.008, depth = 0.0045) => {
  const p = [];
  for (let i = 0; i < teeth; i++)
    for (const [o, q] of [
      [-0.27, 0],
      [-0.14, 1],
      [0.14, 1],
      [0.27, 0],
    ]) {
      const a = ((i + o) / teeth) * Math.PI * 2,
        R = r + (q ? depth : -depth) * 0.5;
      p.push([Math.cos(a) * R, Math.sin(a) * R]);
    }
  const s = poly(p),
    h = new T.Path();
  h.absarc(0, 0, hole, 0, Math.PI * 2, true);
  s.holes.push(h);
  return ext(s, d, 0.0006, 10);
};
export const helix = (a, b, R, r, turns, n = 0) => {
  const A = V(...a),
    B = V(...b),
    d = B.clone().sub(A),
    L = d.length(),
    q = new T.Quaternion().setFromUnitVectors(V(0, 1), d.clone().normalize()),
    P = [],
    N = turns * 14;
  for (let i = 0; i <= N; i++) {
    const t = i / N,
      w = t * turns * Math.PI * 2;
    P.push(
      V(Math.cos(w) * R, t * L, Math.sin(w) * R)
        .applyQuaternion(q)
        .add(A),
    );
  }
  return new T.TubeGeometry(new T.CatmullRomCurve3(P), n || N, r, 7);
};
/* skin stretched over cross-sections: [x, centre y, half width, height above, height below, corner power, z centre] */
export const loft = (sec, { a0 = 0, a1 = Math.PI * 2, n = 40, K = 0, u0 = 0, u1 = 1, grow = 0, shear = 0, rib = null, p = 0.8 } = {}) => {
  K = K || (sec.length - 1) * 8;
  if (K > 24) K = sg(K);
  if (n > 24) n = sg(n);
  const pos = [],
    ix = [],
    M = sec.length - 1;
  const at = t => {
    const f = clamp(t, 0, 1) * M,
      i = Math.min(M - 1, Math.floor(f)),
      u = f - i,
      c = k => sec[clamp(k, 0, M)];
    return [0, 1, 2, 3, 4, 5, 6].map(q => {
      const d = q === 5 ? p : 0,
        [A, B, C, D] = [c(i - 1)[q] ?? d, c(i)[q] ?? d, c(i + 1)[q] ?? d, c(i + 2)[q] ?? d];
      return B + 0.5 * u * (C - A + u * (2 * A - 5 * B + 4 * C - D + u * (3 * (B - C) + D - A)));
    });
  };
  const e = (v, q) => Math.sign(v) * Math.pow(Math.abs(v), q);
  for (let i = 0; i <= K; i++)
    for (let j = 0; j <= n; j++) {
      const a = lerp(a0, a1, j / n),
        s = Math.sin(a),
        k = Math.cos(a),
        t = lerp(u0, u1, i / K) + shear * (1 - k) * 0.5,
        [x, y, w, hu, hd, q, z] = at(t),
        g = grow + (rib ? rib(t, a) : 0);
      pos.push(x, y + e(k, q) * ((k > 0 ? hu : hd) + g), z + e(s, q) * (w + g));
      if (i < K && j < n) {
        const o = i * (n + 1) + j;
        ix.push(o, o + 1, o + n + 1, o + 1, o + n + 2, o + n + 1);
      }
    }
  const G = new T.BufferGeometry();
  G.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  G.setIndex(ix);
  G.computeVertexNormals();
  if (Math.abs(a1 - a0 - Math.PI * 2) < 1e-6) {
    const N = G.attributes.normal;
    for (let i = 0; i <= K; i++) {
      const o = i * (n + 1),
        b = o + n,
        v = V(N.getX(o) + N.getX(b), N.getY(o) + N.getY(b), N.getZ(o) + N.getZ(b)).normalize();
      N.setXYZ(o, v.x, v.y, v.z);
      N.setXYZ(b, v.x, v.y, v.z);
    }
  }
  return G;
};
/* mudguard: curved strip wrapped round a wheel centre; angles in degrees, 0 = forward, 90 = up */
export const guard = (cx, cy, R, d0, d1, w, crown = 0.03, t = 0.003, skirt = 0) => {
  const K = 44,
    n = 18,
    pos = [],
    ix = [];
  for (const o of [0, 1])
    for (let i = 0; i <= K; i++)
      for (let j = 0; j <= n; j++) {
        const a = (lerp(d0, d1, i / K) * Math.PI) / 180,
          s = lerp(-1, 1, j / n),
          end = Math.min(1, Math.min(i, K - i) / 4),
          ww = w * (0.72 + 0.28 * Math.sqrt(end)),
          r = R - crown * Math.pow(Math.abs(s), 2.4) - skirt * Math.pow(Math.abs(s), 8) - o * t;
        pos.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r, s * ww);
      }
  const S = (K + 1) * (n + 1);
  for (let i = 0; i < K; i++)
    for (let j = 0; j < n; j++) {
      const o = i * (n + 1) + j,
        f = (a, b, c) => {
          ix.push(a, c, b);
          ix.push(a + S, b + S, c + S);
        };
      f(o, o + n + 1, o + 1);
      f(o + 1, o + n + 1, o + n + 2);
    }
  for (let i = 0; i < K; i++)
    for (const j of [0, n]) {
      const a = i * (n + 1) + j,
        b = a + n + 1;
      ix.push(a, b, a + S, b, b + S, a + S, a, a + S, b, b, a + S, b + S);
    }
  const G = new T.BufferGeometry();
  G.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  G.setIndex(ix);
  G.computeVertexNormals();
  return G;
};
/* tyre as a revolved section with real cut tread */
export const tyre = (R, w, rim, tread, seg = 420) => {
  seg = Math.round(seg * (DETAIL.k < 1 ? 0.62 : 1));
  const prof = [],
    m = DETAIL.k < 1 ? 26 : 34;
  for (let j = 0; j <= m; j++) {
    const s = lerp(-1, 1, j / m),
      q = Math.abs(s);
    prof.push([
      q < 0.8 ? R - (R - rim) * 0.3 * Math.pow(q / 0.8, 2.3) : lerp(R - (R - rim) * 0.3, rim, Math.pow((q - 0.8) / 0.2, 0.8)),
      ((q < 0.8 ? s * 1.18 : Math.sign(s) * lerp(0.944, 0.72, Math.pow((q - 0.8) / 0.2, 1.6))) * w) / 2 / 0.985,
      s,
    ]);
  }
  const pos = [],
    ix = [];
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    prof.forEach(([r, z, s]) => {
      const d = tread(a, s);
      pos.push(Math.cos(a) * (r - d), Math.sin(a) * (r - d), z);
    });
  }
  for (let i = 0; i < seg; i++)
    for (let j = 0; j < m; j++) {
      const o = i * (m + 1) + j;
      ix.push(o, o + m + 1, o + 1, o + 1, o + m + 1, o + m + 2);
    }
  const G = new T.BufferGeometry();
  G.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  G.setIndex(ix);
  G.computeVertexNormals();
  return G;
};
export const place = (g, p, r, s) => {
  if (s) g.scale(...(Array.isArray(s) ? s : [s, s, s]));
  if (r) {
    if (r[0]) g.rotateX(r[0]);
    if (r[1]) g.rotateY(r[1]);
    if (r[2]) g.rotateZ(r[2]);
  }
  if (p) g.translate(...p);
  return g;
};
export const fuse = list => {
  const a = list.map(g => {
    let o = g.index ? g.toNonIndexed() : g;
    if (o !== g) g.dispose();
    for (const k of Object.keys(o.attributes)) if (k !== 'position' && k !== 'normal') o.deleteAttribute(k);
    o.morphAttributes = {};
    return o;
  });
  const m = a.length === 1 ? a[0] : mergeGeometries(a, false);
  return m;
};
/* two-bone reach: middle joint between a and b */
export const joint = (a, b, l1, l2, pole) => {
  const d = b.clone().sub(a),
    L = clamp(d.length(), 0.05, (l1 + l2) * 0.999),
    u = d.normalize(),
    x = (l1 * l1 - l2 * l2 + L * L) / (2 * L),
    h = Math.sqrt(Math.max(0, l1 * l1 - x * x)),
    q = pole.clone().addScaledVector(u, -pole.dot(u)).normalize();
  return a.clone().addScaledVector(u, x).addScaledVector(q, h);
};
