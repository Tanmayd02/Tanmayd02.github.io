/* Pictures and materials for the ride. Everything here is shared by all roads and made once.
   The pictures are our own, made by tools/ride. Until they arrive, plain colours stand in. */
import * as T from 'three';
import { coarse } from '../../core/renderer.js';
import RECTS from '../../assets/ride/walls.json';

const URLS = import.meta.glob('../../assets/ride/*.webp', { eager: true, query: '?url', import: 'default' }),
  url = n => URLS[`../../assets/ride/${n}.webp`];
export { RECTS };
export const now = { value: 0 }, // seconds, for the wind
  night = { value: 0 }, // 0 day, 1 night
  wet = { value: 0 };

let waiting = 0,
  told = [];
const done = () => {
  if (!--waiting) told.splice(0).forEach(f => f());
};
export const settled = () => (waiting ? new Promise(r => told.push(r)) : Promise.resolve());

/* a picture that starts as one flat colour. Phones get it at half size: a quarter of the memory */
function pic(name, { data = false, repeat = true, half = coarse, flat = [150, 146, 138, 255], aniso = 8 } = {}) {
  const c = document.createElement('canvas');
  c.width = c.height = 1;
  const t = new T.Texture(c);
  c.getContext('2d').fillStyle = `rgba(${flat.join()})`;
  c.getContext('2d').fillRect(0, 0, 1, 1);
  t.colorSpace = data ? T.NoColorSpace : T.SRGBColorSpace;
  t.wrapS = t.wrapT = repeat ? T.RepeatWrapping : T.ClampToEdgeWrapping;
  t.anisotropy = coarse ? Math.min(4, aniso) : aniso;
  t.needsUpdate = true;
  waiting++;
  const im = new Image();
  im.onload = () => {
    let src = im;
    if (half && im.width > 600) {
      src = document.createElement('canvas');
      src.width = im.width / 2;
      src.height = im.height / 2;
      src.getContext('2d').drawImage(im, 0, 0, src.width, src.height);
    }
    t.dispose(); // the size changes, so the graphics card needs a new one
    t.image = src;
    t.needsUpdate = true;
    done();
  };
  im.onerror = done;
  im.src = url(name);
  return t;
}
const patch = (m, key, f) => {
  m.onBeforeCompile = f;
  m.customProgramCacheKey = () => key;
  return m;
};

let L = null;
export function looks() {
  if (L) return L;
  const tarmac = pic('road', { flat: [92, 92, 90, 255], aniso: 16 }),
    tarmacN = pic('road-n', { data: true, flat: [128, 128, 255, 255], aniso: 8 }),
    wear = pic('road-wear', { data: true, flat: [128, 128, 128, 255], half: false }),
    paint = pic('paint', { data: true, half: false, flat: [255, 255, 255, 255] }),
    paver = pic('paver', { flat: [140, 134, 124, 255], half: false }),
    paverN = pic('paver-n', { data: true, flat: [128, 128, 255, 255], half: false }),
    earth = pic('earth', { flat: [140, 122, 94, 255] }),
    concrete = pic('concrete', { half: false }),
    walls = pic('walls', { repeat: false, flat: [176, 168, 154, 255] }),
    lit = pic('walls-lit', { repeat: false, flat: [0, 0, 0, 255], aniso: 2 }),
    leaves = pic('leaves', { repeat: false, flat: [60, 80, 40, 0] });

  /* tarmac: two sizes of the same stone so it never lines up, then what traffic did to it */
  const laid = (map, track) =>
    patch(
      Object.assign(new T.MeshStandardMaterial({ map, normalMap: tarmacN, roughness: 0.93, normalScale: new T.Vector2(0.55, 0.55) }), {
        defines: { STANDARD: '', ...(track ? { TRACK: '' } : {}) },
      }),
      track ? 'ride-track' : 'ride-road',
      s => {
        s.uniforms.wear = { value: wear };
        s.uniforms.wetness = wet;
        s.vertexShader = s.vertexShader
          .replace('#include <common>', '#include <common>\nattribute vec2 lane;\nvarying vec2 vLane;')
          .replace('#include <uv_vertex>', '#include <uv_vertex>\nvLane = lane;');
        s.fragmentShader = s.fragmentShader
          .replace(
            '#include <common>',
            '#include <common>\nvarying vec2 vLane;\nuniform sampler2D wear;\nuniform float wetness;\nfloat worn, pool;',
          )
          .replace(
            '#include <map_fragment>',
            `vec3 a_ = texture2D(map, vMapUv).rgb, b_ = texture2D(map, vec2(vMapUv.y, -vMapUv.x) * 0.31).rgb;
          worn = texture2D(wear, vec2(vLane.x, vLane.y)).r * 0.65 + texture2D(wear, vec2(1.0 - vLane.x, vLane.y * 0.37 + 0.31)).r * 0.35;
          float far_ = texture2D(wear, vec2(vLane.x * 0.23 + 0.4, vLane.y * 0.11)).r;
          vec3 mix_ = mix(a_, b_, 0.35);
          #ifdef TRACK
          mix_ *= vec3(1.12, 1.0, 0.86);
          #else
          mix_ = mix(vec3(dot(mix_, vec3(0.333))), vec3(0.17, 0.165, 0.155), 0.45) * 0.86;
          #endif
          diffuseColor.rgb *= mix_ * (0.2 + worn * 1.9) * (0.7 + far_ * 0.6) * vec3(1.04, 1.0, 0.94);
          pool = wetness * smoothstep(0.5, 0.38, worn * 0.5 + far_ * 0.5);
          diffuseColor.rgb *= 1.0 - 0.42 * wetness;`,
          )
          .replace(
            '#include <roughnessmap_fragment>',
            'float roughnessFactor = mix(roughness - (0.5 - worn) * 0.5, 0.34, wetness);\nroughnessFactor = clamp(mix(roughnessFactor, 0.04, pool), 0.04, 1.0);',
          )
          .replace(
            '#include <normal_fragment_maps>',
            '#include <normal_fragment_maps>\nnormal = normalize(mix(normal, nonPerturbedNormal, max(pool, wetness * 0.35)));',
          );
      },
    );
  /* houses, shops and towers. aux: how lit this piece is at night, how much it mirrors */
  const wall = patch(
    new T.MeshStandardMaterial({
      map: walls,
      emissive: 0xffffff,
      emissiveMap: lit,
      vertexColors: true,
      alphaTest: 0.5,
      roughness: 0.88,
      side: T.FrontSide,
    }),
    'ride-wall',
    s => {
      s.uniforms.night = night;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 aux;\nvarying vec2 vAux;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\nvAux = aux;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vAux;\nuniform float night;')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, 0.07, vAux.y);')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = 0.62 * vAux.y;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vAux.x * night;');
    },
  );
  const sway = `
    vec4 far_ = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    float up_ = max(0.0, transformed.y - 1.8);
    transformed.x += sin(now * 1.1 + far_.x * 0.3 + transformed.y * 0.5) * 0.012 * up_ + sin(now * 3.7 + transformed.x * 2.1 + far_.z) * 0.012 * min(1.0, up_);
    transformed.z += cos(now * 0.9 + far_.z * 0.3 + transformed.x * 0.5) * 0.01 * up_;`;
  const wind = s => {
    s.uniforms.now = now;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float now;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n' + sway + '\n#endif');
  };
  const leaf = patch(
    new T.MeshStandardMaterial({ map: leaves, color: 0xc3cba6, alphaTest: 0.42, side: T.DoubleSide, vertexColors: true, roughness: 0.75 }),
    'ride-leaf',
    s => {
      wind(s);
      /* the same soft light on both faces of a card, and a little sun shining through */
      s.fragmentShader = s.fragmentShader
        .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;')
        .replace(
          '#include <alphatest_fragment>',
          'diffuseColor.a *= 1.0 + max(0.0, fwidth(vMapUv.x) * 180.0) * 0.4;\n#include <alphatest_fragment>',
        );
    },
  );
  L = {
    road: laid(tarmac),
    track: laid(earth, true),
    wall,
    leaf,
    earth,
    concrete,
    tarmac,
    line: new T.MeshStandardMaterial({
      color: 0xd9d6cb,
      alphaMap: paint,
      alphaTest: 0.35,
      roughness: 0.75,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
    path: new T.MeshStandardMaterial({ map: paver, normalMap: paverN, roughness: 0.95 }),
    conc: new T.MeshStandardMaterial({ map: concrete, vertexColors: true, roughness: 0.92 }),
    earthy: new T.MeshStandardMaterial({ map: earth, roughness: 1, color: 0xd8dcb8 }),
    bark: patch(new T.MeshStandardMaterial({ map: concrete, vertexColors: true, roughness: 1 }), 'ride-bark', wind),
  };
  return L;
}

/* A growing pile of flat pieces that becomes one mesh. Every piece is cut from the sheet of walls and windows */
export class Pile {
  P = [];
  N = [];
  U = [];
  C = [];
  A = [];
  I = [];
  /* p: bottom left corner seen from the front, u: unit vector to the right, v: up or away. w, h in metres */
  quad(p, u, v, w, h, tile, col = [1, 1, 1], { lit = 0, gloss = 0, crop = null, flip = false } = {}) {
    const R = RECTS[tile] || RECTS.concrete,
      k = this.P.length / 3,
      nx = u[1] * v[2] - u[2] * v[1],
      ny = u[2] * v[0] - u[0] * v[2],
      nz = u[0] * v[1] - u[1] * v[0];
    let [a, b, c, d] = crop || [0, 0, 1, 1];
    if (flip) [a, c] = [c, a];
    for (const [i, j] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      this.P.push(p[0] + u[0] * w * i + v[0] * h * j, p[1] + u[1] * w * i + v[1] * h * j, p[2] + u[2] * w * i + v[2] * h * j);
      this.N.push(nx, ny, nz);
      this.U.push(R[0] + R[2] * (i ? c : a), R[1] + R[3] * (j ? d : b));
      this.C.push(...col);
      this.A.push(lit, gloss);
    }
    this.I.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  /* a stretch of plain wall: pieces no bigger than the picture, each cut from another place in it */
  wall(p, u, v, w, h, tile, col, r = Math.random) {
    const R = RECTS[tile],
      nw = Math.max(1, Math.ceil(w / R[4] - 0.05)),
      nh = Math.max(1, Math.ceil(h / R[5] - 0.05)),
      a = w / nw,
      b = h / nh,
      fw = Math.min(1, a / R[4]),
      fh = Math.min(1, b / R[5]);
    for (let i = 0; i < nw; i++)
      for (let j = 0; j < nh; j++) {
        const x = r() * (1 - fw),
          y = r() * (1 - fh),
          q = [0, 1, 2].map(k => p[k] + u[k] * a * i + v[k] * b * j);
        this.quad(q, u, v, a, b, tile, col, { crop: [x, y, x + fw, y + fh], flip: r() > 0.5 });
      }
  }
  /* a box by its front bottom left corner: w to the right, h up, d away from you */
  box(p, u, w, h, d, tile, col, { front = tile, lit = 0, top = true, under = false } = {}) {
    const n = [-u[2], 0, u[0]], // towards you
      b = [u[2], 0, -u[0]],
      up = [0, 1, 0],
      at = (i, j, k) => [p[0] + u[0] * i + b[0] * k, p[1] + j, p[2] + u[2] * i + b[2] * k],
      m = [-u[0], 0, -u[2]],
      crop = (x, y, t) => [0, 0, Math.min(1, x / RECTS[t][4]), Math.min(1, y / RECTS[t][5])],
      whole = front !== tile;
    this.quad(at(0, 0, 0), u, up, w, h, front, col, { lit, crop: whole ? null : crop(w, h, front) });
    this.quad(at(w, 0, 0), b, up, d, h, tile, col, { crop: crop(d, h, tile) });
    this.quad(at(0, 0, d), n, up, d, h, tile, col, { crop: crop(d, h, tile) });
    this.quad(at(w, 0, d), m, up, w, h, tile, col, { crop: crop(w, h, tile) });
    if (top) this.quad(at(0, h, 0), u, b, w, d, tile, col, { crop: crop(w, d, tile) });
    if (under)
      this.quad(
        at(0, 0, d),
        u,
        n,
        w,
        d,
        tile,
        col.map(c => c * 0.7),
        { crop: crop(w, d, tile) },
      );
  }
  mesh(m) {
    if (!this.I.length) return null;
    const g = new T.BufferGeometry(),
      f = (k, a, n) => g.setAttribute(k, new T.Float32BufferAttribute(a, n));
    f('position', this.P, 3);
    f('normal', this.N, 3);
    f('uv', this.U, 2);
    f('color', this.C, 3);
    f('aux', this.A, 2);
    g.setIndex(this.I);
    const q = new T.Mesh(g, m);
    q.castShadow = q.receiveShadow = true;
    return q;
  }
}

/* ---------- trees ---------- */
/* spray: which quarter of the leaf picture. The crown is a cloud of cards turned every way, lit as if it were one round shape */
const KINDS = {
  neem: { h: 7.2, stem: 2.3, r: [2.5, 2.1], n: 74, card: 1.9, spray: 0, limbs: 5 },
  fig: { h: 8.4, stem: 2.4, r: [3.3, 2.5], n: 84, card: 2.2, spray: 1, limbs: 6 },
  ashoka: { h: 8.8, stem: 1.1, r: [0.85, 3.9], n: 60, card: 1.35, spray: 2, limbs: 0, hang: true },
  shrub: { h: 1.5, stem: 0.1, r: [0.75, 0.6], n: 12, card: 1.1, spray: 3, limbs: 0 },
  pine: { h: 12, stem: 1.6, r: [2.3, 5.2], n: 88, card: 1.9, spray: 0, limbs: 0, cone: true },
};
const TREES = {};
export function tree(kind, seed = 0) {
  const id = kind + seed;
  if (TREES[id]) return TREES[id];
  const K = KINDS[kind];
  let q = seed * 977 + kind.length * 131 + 7;
  const r = () => {
    q = (q * 16807) % 2147483647;
    return (q % 100000) / 100000;
  };
  const P = [],
    N = [],
    U = [],
    C = [],
    I = [],
    wood = [[], [], [], [], []];
  const [rx, ry] = K.r,
    cy = K.h - ry,
    lean = [(r() - 0.5) * 0.5, (r() - 0.5) * 0.5];
  /* trunk and limbs: five-sided tubes */
  const tube = (a, b, ra, rb) => {
    const [Pw, Nw, Uw, Cw, Iw] = wood,
      k = Pw.length / 3,
      d = new T.Vector3().subVectors(b, a),
      x = new T.Vector3(d.y, -d.x, 0.01).normalize(),
      z = new T.Vector3().crossVectors(d, x).normalize(),
      S = 6;
    for (let e = 0; e < 2; e++)
      for (let i = 0; i <= S; i++) {
        const t = (i / S) * 6.2832,
          n = x.clone().multiplyScalar(Math.cos(t)).addScaledVector(z, Math.sin(t)),
          p = (e ? b : a).clone().addScaledVector(n, e ? rb : ra);
        Pw.push(p.x, p.y, p.z);
        Nw.push(n.x, n.y, n.z);
        Uw.push(i / S / 2, p.y * 0.35);
        Cw.push(0.42, 0.33, 0.25);
      }
    for (let i = 0; i < S; i++) Iw.push(k + i, k + i + S + 1, k + i + 1, k + i + 1, k + i + S + 1, k + i + S + 2);
  };
  if (kind !== 'shrub') {
    const w = K.h * 0.022 + 0.03,
      a = new T.Vector3(0, -0.2, 0),
      m = new T.Vector3(lean[0] * 0.4, K.stem, lean[1] * 0.4),
      t = new T.Vector3(lean[0], cy + (K.limbs ? 0 : ry * 0.7), lean[1]);
    tube(a, m, w * 1.25, w);
    tube(m, t, w, w * 0.35);
    for (let i = 0; i < K.limbs; i++) {
      const g = (i / K.limbs) * 6.28 + r(),
        e = new T.Vector3(lean[0] + Math.cos(g) * rx * 0.72, cy + (r() - 0.35) * ry * 0.8, lean[1] + Math.sin(g) * rx * 0.72);
      const s = m.clone().lerp(t, 0.1 + r() * 0.4),
        mid = s
          .clone()
          .lerp(e, 0.5)
          .add(new T.Vector3(0, -0.25, 0));
      tube(s, mid, w * 0.5, w * 0.34);
      tube(mid, e, w * 0.34, w * 0.12);
    }
  }
  const u0 = (K.spray % 2) * 0.5,
    v0 = K.spray < 2 ? 0.5 : 0,
    X = new T.Vector3(),
    Y = new T.Vector3(),
    D = new T.Vector3(),
    at = new T.Vector3(),
    n = new T.Vector3();
  for (let i = 0; i < K.n; i++) {
    /* spread evenly over a ball, most of them near its skin */
    const y = 1 - (2 * (i + 0.5)) / K.n,
      a = i * 2.39996 + r() * 0.5,
      f = Math.sqrt(1 - y * y),
      d = 0.62 + 0.4 * Math.sqrt(r()),
      thin = K.cone ? 0.18 + 0.82 * ((1 - y) / 2) ** 0.8 : 1;
    D.set(Math.cos(a) * f, y, Math.sin(a) * f);
    if (K.cone) D.set(Math.cos(a) * thin, y, Math.sin(a) * thin);
    at.set(lean[0] + D.x * rx * d, cy + D.y * ry * (K.cone ? 1 : d), lean[1] + D.z * rx * d);
    /* the spray grows outwards from its foot, drooping on trees that hang */
    Y.copy(D)
      .add(X.set((r() - 0.5) * 0.9, K.hang ? -1.3 : K.cone ? -0.25 : 0.35 + (r() - 0.5) * 0.7, (r() - 0.5) * 0.9))
      .normalize();
    X.set(r() - 0.5, r() - 0.5, r() - 0.5)
      .cross(Y)
      .normalize();
    const s = K.card * (0.75 + r() * 0.5) * (K.cone ? 0.55 + thin * 0.6 : 1),
      k = P.length / 3,
      deep = 0.5 + 0.5 * d * (0.55 + 0.45 * (D.y * 0.5 + 0.5)),
      warm = 0.94 + r() * 0.14;
    n.copy(D)
      .add(new T.Vector3(0, 0.45, 0))
      .normalize();
    for (const [i2, j2] of [
      [-0.5, -0.35],
      [0.5, -0.35],
      [0.5, 0.65],
      [-0.5, 0.65],
    ]) {
      const p = at
        .clone()
        .addScaledVector(X, i2 * s)
        .addScaledVector(Y, j2 * s);
      P.push(p.x, p.y, p.z);
      N.push(n.x, n.y, n.z);
      U.push(u0 + (i2 + 0.5) * 0.5, v0 + (j2 + 0.35) * 0.5);
      C.push(deep * warm * 1.25, deep * 1.25, deep * (2 - warm) * 1.15);
    }
    I.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  const geo = (p, nn, uv, c, ix) => {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nn, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
    g.setIndex(ix);
    return g;
  };
  return (TREES[id] = { leaf: geo(P, N, U, C, I), wood: wood[0].length ? geo(...wood) : null, trunk: K.h * 0.022 + 0.06 });
}
/* plants a list of [x, y, z, turn, size] as few instanced meshes */
export function plant(G, kind, list) {
  const { leaf, bark } = looks(),
    mt = new T.Matrix4(),
    qt = new T.Quaternion(),
    up = new T.Vector3(0, 1, 0);
  /* one of two shapes for a whole stretch: turned and scaled, nobody sees it twice */
  if (!list.length) return;
  const t = tree(kind, Math.abs(Math.round(list[0][0])) % 2);
  for (const [g, m] of [
    [t.leaf, leaf],
    [t.wood, bark],
  ]) {
    if (!g) continue;
    const im = new T.InstancedMesh(g, m, list.length);
    list.forEach(([x, y, z, a, k], i) =>
      im.setMatrixAt(i, mt.compose(new T.Vector3(x, y, z), qt.setFromAxisAngle(up, a), new T.Vector3(k, k, k))),
    );
    im.castShadow = im.receiveShadow = true;
    G.add(im);
    (G.userData.herd ??= []).push({ im, close: true });
  }
}
/* Past the reach of shadows, everything of one shape along the whole road is drawn at once.
   Each stretch lists its own in userData.herd: { im, close } where close says whether it also shows itself nearby. */
export function createHerd(world) {
  const pools = new Map();
  let was = '';
  return function gather(chunks, near) {
    const is = [...chunks].map(([k, G]) => k + ':' + G.id + (near(k) ? 'n' : 'f')).join();
    if (is === was) return;
    was = is;
    const lists = new Map();
    chunks.forEach((G, k) => {
      const n = near(k);
      for (const { im, close } of G.userData.herd || []) {
        im.visible = n && close;
        if (n) continue;
        const key = im.geometry.uuid + im.material.uuid;
        lists.has(key) ? lists.get(key).push(im) : lists.set(key, [im]);
      }
    });
    for (const [key, p] of pools) if (!lists.has(key)) p.visible = false;
    for (const [key, list] of lists) {
      const n = list.reduce((s, im) => s + im.count, 0);
      let p = pools.get(key);
      if (!p || p.instanceMatrix.count < n) {
        if (p) (world.remove(p), p.dispose());
        p = new T.InstancedMesh(list[0].geometry, list[0].material, Math.ceil(n * 1.3));
        if (list[0].instanceColor) p.setColorAt(0, new T.Color());
        p.receiveShadow = true;
        p.userData.shared = true;
        pools.set(key, p);
        world.add(p);
      }
      let at = 0;
      for (const im of list) {
        p.instanceMatrix.array.set(im.instanceMatrix.array.subarray(0, im.count * 16), at * 16);
        if (p.instanceColor) p.instanceColor.array.set(im.instanceColor.array.subarray(0, im.count * 3), at * 3);
        at += im.count;
      }
      p.count = n;
      p.visible = true;
      p.instanceMatrix.needsUpdate = true;
      if (p.instanceColor) p.instanceColor.needsUpdate = true;
      p.boundingSphere = p.boundingBox = null;
    }
  };
}

/* ---------- sky ---------- */
const SKIES = {};
/* the picture for a time of day, or null at night, when stars are drawn instead */
export function sky(name) {
  if (!url('sky-' + name)) return null;
  return (SKIES[name] ??= (() => {
    const t = pic('sky-' + name, { repeat: false, half: false, flat: [170, 180, 190, 255], aniso: 1 });
    t.wrapS = T.RepeatWrapping;
    return t;
  })());
}
