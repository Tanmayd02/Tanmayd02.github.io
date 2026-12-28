/* First-person ride. Path is generated as you go; the bike's numbers decide how it feels. */
import * as T from 'three';
import { bike, ready, showing } from '../../models/bikes.js';
import { buildRider, drawDial } from '../../models/procedural/models.js';
import { BIKES } from '../../data/bikes.js';
import { machine } from '../../physics/machine.js';
import { lerp, clamp, fuse, box, cyl } from '../../models/procedural/kit.js';
import * as S from '../../core/stage.js';
import * as A from '../../audio/engine.js';
import { PATHS, TO } from '../../data/gurgaon.js';
import { layRoad, zoneAt } from './roads.js';
import { createCity, DIVIDED, farSide } from './city.js';

export const ROUTES = {
  ghat: {
    name: 'Ghat road',
    note: 'Pine, parapets, hairpins, village speed breakers',
    w: 6.6,
    k: 1 / 62,
    kf: 0.011,
    grade: 0.062,
    bump: 0.0045,
    wave: 5.5,
    holes: 0.01,
    grip: 1,
    rough: 0.12,
    breaker: 420,
    sides: 'hill',
    tree: 'pine',
    col: [0x4e6140, 0x6b6a4a, 0x7a7468],
    traffic: 7,
  },
  highway: {
    name: 'Highway',
    note: 'Long, fast and a little boring, which is the point',
    w: 10.6,
    k: 1 / 900,
    kf: 0.0022,
    grade: 0.012,
    bump: 0.002,
    wave: 14,
    holes: 0.001,
    grip: 1,
    rough: 0.05,
    breaker: 0,
    sides: 'flat',
    tree: 'round',
    col: [0x7f8550, 0x9a8c5a, 0xa8946a],
    traffic: 9,
  },
  trail: {
    name: 'Broken trail',
    note: 'Ruts, stones and dust. Watch the suspension bar',
    w: 4.6,
    k: 1 / 48,
    kf: 0.014,
    grade: 0.05,
    bump: 0.02,
    wave: 2.6,
    holes: 0.05,
    grip: 0.55,
    rough: 0.8,
    breaker: 0,
    sides: 'dry',
    tree: 'scrub',
    col: [0x8d7a55, 0xa38a62, 0x7d6b4e],
    traffic: 3,
  },
  /* a real place: the shape comes from data/gurgaon.js instead of from noise */
  city: {
    name: 'Gurgaon',
    note: 'Real roads at real distances, from the sectors to Sohna Road',
    city: true,
    w: 9,
    k: 0,
    kf: 0,
    grade: 0.004,
    bump: 0.0032,
    wave: 9,
    holes: 0.006,
    grip: 1,
    rough: 0.08,
    breaker: 260,
    sides: 'city',
    tree: 'round',
    col: [0x6f7048, 0x9a8a68, 0xa39878],
    traffic: 9,
  },
};
export const TIMES = {
  dawn: { name: 'Dawn', top: 0x5c86b5, low: 0xf6c9a4, fog: 0xe9c5ab, sun: 0xffd2a1, si: 2.4, amb: 0.9, el: 0.24, az: 0.5 },
  noon: { name: 'Noon', top: 0x3f7fc0, low: 0xcfe2ec, fog: 0xc9dbe4, sun: 0xfff6e6, si: 3.2, amb: 1.2, el: 0.95, az: 1.2 },
  dusk: { name: 'Dusk', top: 0x3a3f6b, low: 0xee8a5a, fog: 0xb98078, sun: 0xff9a5c, si: 2, amb: 0.7, el: 0.15, az: -0.4 },
  night: { name: 'Night', top: 0x05070e, low: 0x141b2a, fog: 0x0b101a, sun: 0x8fa6d6, si: 0.35, amb: 0.22, el: 0.8, az: 2, night: 1 },
};
const hash = n => {
    const s = Math.sin(n * 127.1) * 43758.5453;
    return s - Math.floor(s);
  },
  noise = x => {
    const i = Math.floor(x),
      f = x - i,
      u = f * f * (3 - 2 * f);
    return lerp(hash(i), hash(i + 1), u) * 2 - 1;
  };
const FEEL = {
  cb350rs: { vib: 0.35, pitch: 0.8, sag: 0.92 },
  meteor350: { vib: 0.6, pitch: 0.7, sag: 1 },
  scrambler400x: { vib: 0.8, pitch: 1.25, sag: 1.1 },
  hness: { vib: 0.32, pitch: 0.8, sag: 1 },
  classic350: { vib: 0.55, pitch: 0.75, sag: 1 },
  bullet350: { vib: 0.6, pitch: 0.75, sag: 1 },
  hunter350: { vib: 0.58, pitch: 0.85, sag: 0.88 },
  speed400: { vib: 0.85, pitch: 1, sag: 0.95 },
};
export const GOAL = 3000; // metres to the chai stall

export function Ride(hud) {
  S.init();
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(66, 1, 0.06, 1400),
    world = new T.Group(),
    rig = new T.Group();
  scene.add(world, rig);
  const hemi = new T.HemisphereLight(0xffffff, 0x666655, 1),
    sun = new T.DirectionalLight(0xffffff, 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 70 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  scene.add(hemi, sun, sun.target);
  const beam = new T.SpotLight(0xfff0d8, 0, 110, 0.56, 0.95, 1.0);
  rig.add(beam, beam.target);
  beam.position.set(0.72, 0.88, 0);
  beam.target.position.set(14, -0.9, 0);
  const skyC = document.createElement('canvas');
  skyC.width = 4;
  skyC.height = 256;
  const skyT = new T.CanvasTexture(skyC);
  skyT.colorSpace = T.SRGBColorSpace;
  const sky = new T.Mesh(
    new T.SphereGeometry(1200, 24, 16),
    new T.MeshBasicMaterial({ map: skyT, side: T.BackSide, fog: false, depthWrite: false, toneMapped: false }),
  );
  scene.add(sky);
  const stars = new T.Points(
    new T.BufferGeometry().setAttribute(
      'position',
      new T.Float32BufferAttribute(
        Array.from({ length: 1500 }, (_, i) => {
          const a = hash(i) * 6.283,
            e = Math.asin(hash(i + 0.3) * 0.97 + 0.02);
          return [Math.cos(a) * Math.cos(e) * 1100, Math.sin(e) * 1100, Math.sin(a) * Math.cos(e) * 1100];
        }).flat(),
        3,
      ),
    ),
    new T.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.8 }),
  );
  scene.add(stars);
  /* ranges on the horizon */
  const ranges = [0, 1, 2].map(k => {
    const p = [],
      ix = [],
      N = 180,
      r = 1000 - k * 170;
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * 6.2832,
        x = Math.cos(a) * 4 + k * 9,
        y = Math.sin(a) * 4 + 7;
      const h =
        (120 - k * 28) * (0.55 + 0.45 * noise(x * 1.1 + y) + 0.3 * Math.abs(noise(x * 3.1 - y * 2.3)) + 0.12 * noise(x * 9 + y * 7));
      p.push(Math.cos(a) * r, -60, Math.sin(a) * r, Math.cos(a) * r, Math.max(6, h), Math.sin(a) * r);
      if (i < N) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.setIndex(ix);
    const m = new T.Mesh(g, new T.MeshBasicMaterial({ side: 2, fog: false, toneMapped: false }));
    scene.add(m);
    return m;
  });

  let wet = false,
    goal = true,
    rn = null,
    R = ROUTES.ghat,
    TM = TIMES.dawn,
    id = 'cb350rs',
    b,
    rider,
    eye = new T.Vector3(),
    M,
    pts = [],
    chunks = new Map(),
    snd,
    wind,
    on = false,
    chase = false,
    manual = false,
    seed = 3,
    way = 's32-s31',
    road = null, // laid out when the city is chosen
    STALL = 20 + GOAL,
    town = null;
  const st = {
    s: 20,
    d: -1.6,
    vd: 0,
    lean: 0,
    thr: 0,
    brk: 0,
    str: 0,
    f: [0, 0],
    fv: [0, 0],
    jolt: 0,
    wheel: 0,
    crank: 0,
    t60: 0,
    t100: 0,
    run: null,
    abs: 0,
    maxLean: 0,
    top: 0,
    bott: 0,
    yaw: 0,
    head: 0,
    time: 0,
    hits: 0,
    off: 0,
    jerk: 0,
    la: 0,
    done: false,
  };
  const keys = {},
    inp = { thr: 0, brk: 0, str: 0 };
  /* ---- path ---- */
  const DS = 4,
    grow = n => {
      while (pts.length <= n) {
        const i = pts.length,
          q = pts[i - 1] || { x: 0, y: 0, z: 0, h: 0, k: 0, g: 0 },
          s = i * DS;
        if (R.city) {
          const e = road.pts[i],
            a = pts[i - 1],
            g = noise(s * 0.004 + 11) * R.grade,
            y = q.y + g * DS;
          /* past the end the last street simply goes on */
          if (e) pts.push({ x: e[0], z: e[1], y, h: e[2], k: e[3], g });
          else pts.push({ x: a.x + Math.cos(a.h) * DS, z: a.z + Math.sin(a.h) * DS, y, h: a.h, k: 0, g });
          continue;
        }
        let k = noise(s * R.kf + seed) * 1.5;
        k = Math.sign(k) * Math.min(1, Math.pow(Math.abs(k), 1.3)) * R.k * clamp((s - 60) / 120, 0, 1);
        const g = noise(s * 0.0032 + seed * 7) * R.grade;
        const h = q.h + ((q.k + k) / 2) * DS;
        pts.push({ x: q.x + Math.cos(h) * DS, z: q.z + Math.sin(h) * DS, y: q.y + g * DS, h, k, g });
      }
    };
  const at = s => {
    const f = s / DS,
      i = Math.floor(f),
      u = f - i;
    grow(i + 2);
    const a = pts[i],
      c = pts[i + 1];
    return {
      x: lerp(a.x, c.x, u),
      y: lerp(a.y, c.y, u),
      z: lerp(a.z, c.z, u),
      h: lerp(a.h, c.h, u),
      k: lerp(a.k, c.k, u),
      g: lerp(a.g, c.g, u),
    };
  };
  const brkAt = s => {
    if (!R.breaker || (R.city && zoneAt(road, s).kind !== 'sector')) return 0;
    const n = Math.round(s / R.breaker),
      c = n * R.breaker + 30 * noise(n * 3.3);
    if (n < 1) return 0;
    const e = Math.abs(s - c);
    return e < 0.55 ? 0.072 * Math.cos((e / 0.55) * 1.5708) : 0;
  };
  const surf = (s, d) => {
    const o = Math.abs(d) > R.w / 2 ? 3.2 : 1;
    const i = Math.floor(s / 1.7),
      hole = hash(i * 1.37 + seed + Math.floor(d) * 5.1) < R.holes ? -0.05 * Math.sin(clamp(s / 1.7 - i, 0, 1) * Math.PI) : 0;
    return noise(s / R.wave + seed) * R.bump * o + noise((s / R.wave) * 3.7 + 9) * R.bump * 0.5 * o + hole + brkAt(s);
  };
  /* ---- scenery ---- */
  function turf() {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const x = c.getContext('2d');
    x.fillStyle = '#d8d8d2';
    x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 9000; i++) {
      const v = (150 + hash(i * 1.3) * 105) | 0,
        l = 1 + hash(i + 0.4) * 4;
      x.strokeStyle = `rgba(${v},${v},${v - 12},.5)`;
      x.beginPath();
      const a = hash(i) * 256,
        b = hash(i + 0.2) * 256;
      x.moveTo(a, b);
      x.lineTo(a + (hash(i + 0.6) - 0.5) * 3, b - l);
      x.stroke();
    }
    for (let i = 0; i < 60; i++) {
      const a = hash(i * 7) * 256,
        b = hash(i * 9) * 256,
        q = 10 + hash(i) * 30,
        g = x.createRadialGradient(a, b, 0, a, b, q),
        d = hash(i * 3) > 0.5 ? '255,255,245' : '70,66,50';
      g.addColorStop(0, `rgba(${d},.16)`);
      g.addColorStop(1, `rgba(${d},0)`);
      x.fillStyle = g;
      x.fillRect(0, 0, 256, 256);
    }
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }
  const tex = () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const x = c.getContext('2d'),
      tr = R === ROUTES.trail;
    x.fillStyle = tr ? '#93805f' : R === ROUTES.highway ? '#55575a' : '#4b4c4e';
    x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 5200; i++) {
      const v = hash(i * 1.7),
        g = tr ? [150 + v * 40, 128 + v * 34, 92 + v * 30] : [62 + v * 46, 63 + v * 46, 65 + v * 46];
      x.fillStyle = `rgba(${g.map(Math.round)},.5)`;
      const r = tr ? 1 + v * 3 : 1;
      x.fillRect(hash(i) * 256, hash(i + 0.5) * 256, r, r);
    }
    if (tr) {
      x.fillStyle = 'rgba(92,74,50,.35)';
      x.fillRect(56, 0, 34, 256);
      x.fillRect(168, 0, 34, 256);
    } else {
      x.fillStyle = 'rgba(30,30,32,.25)';
      x.fillRect(50, 0, 26, 256);
      x.fillRect(178, 0, 26, 256);
      x.fillStyle = '#e9e7df';
      x.fillRect(5, 0, 4, 256);
      x.fillRect(247, 0, 4, 256);
      x.fillRect(126, 0, 4, 120);
    }
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  const RN = 420,
    rp = new Float32Array(RN * 6),
    rg = new T.BufferGeometry();
  rg.setAttribute('position', new T.BufferAttribute(rp, 3));
  const drops = new T.LineSegments(rg, new T.LineBasicMaterial({ color: 0xcfdbe4, transparent: true, opacity: 0.55, fog: false }));
  drops.frustumCulled = false;
  drops.visible = false;
  scene.add(drops);
  const rd = Array.from({ length: RN }, (_, i) => [hash(i) * 18 - 9, hash(i + 0.3) * 9, hash(i + 0.6) * 18 - 9, 8 + hash(i + 0.9) * 4]);
  let roadM,
    landM = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, map: turf() }),
    wallM = new T.MeshStandardMaterial({ color: 0xe8e2d2, roughness: 0.9 }),
    wallY = new T.MeshStandardMaterial({ color: 0xd9a21b, roughness: 0.9 }),
    brkM = new T.MeshStandardMaterial({ color: 0xf0d25a, roughness: 0.8 }),
    stoneM = new T.MeshStandardMaterial({ color: 0x8a8176, roughness: 1, flatShading: true });
  const paintG = (g, c) => {
    const q = new T.Color(c),
      n = g.attributes.position.count,
      a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([q.r, q.g, q.b], i * 3);
    g.setAttribute('color', new T.BufferAttribute(a, 3));
    return g;
  };
  const join = l => {
    const a = l.map(([g, c]) => {
      const q = g.index ? g.toNonIndexed() : g;
      q.deleteAttribute('uv');
      return paintG(q, c);
    });
    const n = a.reduce((s, g) => s + g.attributes.position.count, 0),
      o = new T.BufferGeometry();
    for (const k of ['position', 'normal', 'color']) {
      const f = new Float32Array(n * 3);
      let p = 0;
      a.forEach(g => {
        f.set(g.attributes[k].array, p);
        p += g.attributes[k].array.length;
      });
      o.setAttribute(k, new T.BufferAttribute(f, 3));
    }
    return o;
  };
  const TREES = {
    pine: join([
      [new T.CylinderGeometry(0.14, 0.2, 2, 5).translate(0, 1, 0), 0x4a3a2a],
      [new T.ConeGeometry(1.7, 3.4, 7).translate(0, 3, 0), 0x2f4a32],
      [new T.ConeGeometry(1.35, 3, 7).translate(0, 4.8, 0), 0x37573a],
      [new T.ConeGeometry(0.9, 2.6, 7).translate(0, 6.5, 0), 0x416443],
    ]),
    round: join([
      [new T.CylinderGeometry(0.16, 0.24, 2.4, 6).translate(0, 1.2, 0), 0x5b4632],
      [new T.IcosahedronGeometry(1.9, 1).translate(0, 3.7, 0), 0x55702f],
      [new T.IcosahedronGeometry(1.3, 1).translate(1, 4.7, 0.5), 0x647f38],
      [new T.IcosahedronGeometry(1.2, 1).translate(-1.1, 4.2, -0.6), 0x4a6429],
    ]),
    scrub: join([
      [new T.IcosahedronGeometry(0.6, 0).scale(1.3, 0.7, 1.1).translate(0, 0.35, 0), 0x74713f],
      [new T.IcosahedronGeometry(0.4, 0).translate(0.6, 0.3, 0.3), 0x837b45],
    ]),
  };
  const treeM = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true });
  const EVERY = 750,
    village = s => {
      if (R.city) return [0, STALL, Math.abs(s - STALL)];
      const n = Math.round((s - 20 - GOAL) / EVERY),
        c = 20 + GOAL + n * EVERY;
      return c > 200 ? [n, c, Math.abs(s - c)] : [0, 0, 1e9];
    };
  const land = (s, off) => {
    if (R.city) return Math.abs(off) - R.w / 2 < 45 ? -0.07 : -0.07 + noise(s * 0.02 + off * 0.03) * 1.2;
    const y = land0(s, off),
      a = Math.abs(off) - R.w / 2;
    if (off > 0 || a > 34) return y;
    const e = village(s)[2];
    if (e > 62) return y;
    const k = clamp((62 - e) / 26, 0, 1) * clamp((34 - a) / 12, 0, 1);
    return lerp(y, -0.06, k * k * (3 - 2 * k));
  };
  const land0 = (s, off) => {
    const a = Math.abs(off) - R.w / 2,
      side = Math.sign(off),
      n = noise(s * 0.02 + side * 31) * 0.5 + 0.5,
      big = noise(s * 0.006 + side * 11 + a * 0.01);
    if (a < 1.2) return -0.04;
    if (R.sides === 'flat') return -0.25 + big * Math.min(6, a * 0.06) + noise(s * 0.05 + a) * 0.3;
    if (R.sides === 'hill') {
      const up = Math.sin(s * 0.004 + seed) > 0 ? 1 : -1;
      return side === up
        ? Math.pow(a - 1, 0.92) * (0.75 + n * 0.4) + noise(s * 0.11 + a * 0.4) * 0.8
        : -Math.pow(a - 1.2, 1.05) * (0.55 + n * 0.3) + noise(s * 0.1 + a) * 0.5;
    }
    return big * Math.min(14, a * 0.3) + Math.max(0, n - 0.4) * Math.min(10, a * 0.28) + noise(s * 0.16 + a) * 0.35;
  };
  const OFF = [0, 1.1, 2.6, 5, 9, 15, 24, 38, 62, 130],
    cA = new T.Color(),
    cB = new T.Color(),
    cC = new T.Color(),
    cq = new T.Color();
  /* speed breakers in this stretch */
  function humps(G, s0) {
    if (!R.breaker) return;
    for (let k = Math.max(1, Math.floor(s0 / R.breaker)); k <= Math.ceil((s0 + 100) / R.breaker); k++) {
      const c = k * R.breaker + 30 * noise(k * 3.3);
      if (c < s0 || c >= s0 + 100 || !brkAt(c)) continue;
      const p = at(c);
      for (let j = 0; j < 8; j++) {
        const o = ((j - 3.5) / 8) * R.w,
          g = cyl(0.55, 0.55, R.w / 8, 'z', 28);
        g.scale(1, 0.13, 1);
        g.rotateY(-p.h);
        g.translate(p.x - Math.sin(p.h) * o, p.y - 0.004, p.z + Math.cos(p.h) * o);
        const m = new T.Mesh(g, j % 2 ? brkM : roadDark);
        m.receiveShadow = true;
        G.add(m);
      }
    }
  }
  function chunk(n) {
    const G = new T.Group(),
      s0 = n * 100,
      N = 25;
    grow((s0 + 110) / DS + 2);
    const P = [],
      U = [],
      I = [],
      w = R.w / 2;
    for (let i = 0; i <= N; i++) {
      const s = s0 + i * DS,
        p = at(s),
        rx = -Math.sin(p.h),
        rz = Math.cos(p.h);
      for (const [j, e] of [
        [0, -1],
        [1, 0],
        [2, 1],
      ]) {
        P.push(p.x + rx * w * e, p.y + 0.0, p.z + rz * w * e);
        U.push(j / 2, s / 8);
      }
      if (i < N) {
        const o = i * 3;
        for (const j of [0, 1]) I.push(o + j, o + j + 3, o + j + 1, o + j + 1, o + j + 3, o + j + 4);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
    g.setIndex(I.map((_, i) => I[i - (i % 3) + [0, 2, 1][i % 3]]));
    g.computeVertexNormals();
    if (g.attributes.normal.getY(0) < 0) {
      g.setIndex(I);
      g.computeVertexNormals();
    }
    const rm = new T.Mesh(g, roadM);
    rm.receiveShadow = true;
    G.add(rm);
    cA.set(R.col[0]);
    cB.set(R.col[1]);
    cC.set(R.col[2]);
    for (const side of [-1, 1]) {
      const Q = [],
        C = [],
        J = [],
        UV = [],
        m = OFF.length;
      for (let i = 0; i <= N; i++) {
        const s = s0 + i * DS,
          p = at(s),
          rx = -Math.sin(p.h),
          rz = Math.cos(p.h),
          lim = side * p.k > 0 ? 0.8 / Math.max(1e-4, Math.abs(p.k)) : 1e9;
        OFF.forEach((o, j) => {
          const q = Math.min(w + o, Math.max(w + j * 0.3, lim)),
            y = land(s, side * (w + o));
          Q.push(p.x + rx * q * side, p.y + y - 0.02, p.z + rz * q * side);
          const v = hash(i * 7.7 + j * 3.1 + n * 13 + side);
          cq.copy(j < 2 ? cC : cA)
            .lerp(cB, v * 0.35 + 0.25 * (noise((s0 + i * DS) * 0.03 + j * 2 + side * 9) * 0.5 + 0.5))
            .multiplyScalar(1.02 + v * 0.16);
          C.push(cq.r, cq.g, cq.b);
          UV.push(Q[Q.length - 3] / 5, (Q[Q.length - 1] + Q[Q.length - 2] * 0.8) / 5);
          if (i < N && j < m - 1) {
            const a = i * m + j,
              t = [a, a + 1, a + m, a + 1, a + m + 1, a + m];
            J.push(...(side > 0 ? t : [t[0], t[2], t[1], t[3], t[5], t[4]]));
          }
        });
      }
      const q = new T.BufferGeometry();
      q.setAttribute('position', new T.Float32BufferAttribute(Q, 3));
      q.setAttribute('color', new T.Float32BufferAttribute(C, 3));
      q.setAttribute('uv', new T.Float32BufferAttribute(UV, 2));
      q.setIndex(J);
      q.computeVertexNormals();
      if (q.attributes.normal.getY(0) < 0) {
        q.setIndex(J.map((_, i) => J[i - (i % 3) + [0, 2, 1][i % 3]]));
        q.computeVertexNormals();
      }
      const lm = new T.Mesh(q, landM);
      lm.receiveShadow = true;
      G.add(lm);
    }
    if (R.city) {
      town ??= createCity({ join, solidM, board, glowM, treeM, treeGeo: TREES.round });
      town.night(TM.night ? 1 : TM === TIMES.dusk ? 0.55 : TM === TIMES.dawn ? 0.15 : 0);
      town.chunk(G, n, { at, w: R.w, road, end: STALL, asphalt: roadM });
      humps(G, s0);
      if (STALL >= s0 && STALL < s0 + 100) settle(G, STALL, true);
      world.add(G);
      chunks.set(n, G);
      return;
    }
    const near = village(s0 + 50),
      cnt = R.tree === 'pine' ? 62 : R.tree === 'round' ? 22 : 46,
      im = new T.InstancedMesh(TREES[R.tree], treeM, cnt),
      mt = new T.Matrix4(),
      q = new T.Quaternion(),
      V3 = T.Vector3;
    for (let i = 0; i < cnt; i++) {
      const s = s0 + hash(n * 91 + i) * 100,
        side = village(s)[2] < 60 ? 1 : hash(n * 17 + i * 3) > 0.5 ? 1 : -1,
        a = 3.4 + Math.pow(hash(n * 5 + i * 7), 1.7) * (R.tree === 'round' ? 40 : 52),
        p = at(s),
        lim = side * p.k > 0 ? 0.8 / Math.abs(p.k) : 1e9,
        o = Math.min(w + a, lim),
        k = 0.7 + hash(i * 3 + n) * 0.8;
      mt.compose(
        new V3(p.x - Math.sin(p.h) * o * side, p.y + land(s, side * (w + a)) - 0.15, p.z + Math.cos(p.h) * o * side),
        q.setFromAxisAngle(new V3(0, 1, 0), hash(i) * 6),
        new V3(k, k * (0.85 + hash(i + n) * 0.4), k),
      );
      im.setMatrixAt(i, mt);
    }
    im.castShadow = false;
    G.add(im);
    if (R.sides === 'hill') {
      const l = [[], []];
      for (let i = 0; i < N; i++) {
        if (i % 5 === 4) continue;
        const s = s0 + i * DS + 2,
          p = at(s);
        if (village(s)[2] < 58) continue;
        const up = Math.sin(s * 0.004 + seed) > 0 ? 1 : -1,
          o = -(w + 0.7) * up;
        const g = box(2.9, 0.62, 0.3, 0.03);
        g.rotateY(-p.h);
        g.translate(p.x - Math.sin(p.h) * o, p.y + 0.26, p.z + Math.cos(p.h) * o);
        l[i % 2].push(g);
      }
      l.forEach((a, i) => {
        if (a.length) {
          const m = new T.Mesh(fuse(a), i ? wallY : wallM);
          m.castShadow = m.receiveShadow = true;
          G.add(m);
        }
      });
    }
    if (R === ROUTES.highway) {
      const l = [];
      for (let i = 0; i < 9; i++)
        for (const e of [-1, 1]) {
          const s = s0 + i * 11.1,
            p = at(s),
            o = (w + 0.6) * e,
            g = box(0.1, 0.8, 0.1, 0.01);
          g.translate(p.x - Math.sin(p.h) * o, p.y + 0.3, p.z + Math.cos(p.h) * o);
          l.push(g);
        }
      const m = new T.Mesh(fuse(l), wallM);
      G.add(m);
    }
    if (R === ROUTES.trail) {
      const l = [];
      for (let i = 0; i < 26; i++) {
        const s = s0 + hash(i + n * 3) * 100,
          p = at(s),
          e = hash(i * 9 + n) > 0.5 ? 1 : -1,
          o = e * (w * (0.75 + hash(i * 2.2 + n) * 0.9)),
          r = 0.06 + hash(i * 5 + n) * 0.22,
          g = new T.IcosahedronGeometry(r, 0);
        g.translate(p.x - Math.sin(p.h) * o, p.y + r * 0.2, p.z + Math.cos(p.h) * o);
        l.push(g);
      }
      const m = new T.Mesh(fuse(l), stoneM);
      m.castShadow = true;
      G.add(m);
    }
    humps(G, s0);
    /* tufts along the verge */
    {
      const c = R.tree === 'scrub' ? 60 : 110,
        g = new T.InstancedMesh(TUFT, tuftM, c),
        mx = new T.Matrix4(),
        qq = new T.Quaternion(),
        e = new T.Euler(),
        cl = new T.Color();
      for (let i = 0; i < c; i++) {
        const s = s0 + hash(n * 3.3 + i) * 100,
          sd = hash(i * 5.1 + n) > 0.5 ? 1 : -1,
          a = 1.3 + Math.pow(hash(i * 2.7 + n), 2) * 8,
          p = at(s),
          o = w + a,
          k = 0.5 + hash(i * 1.9 + n) * 0.9,
          dz = village(s)[2] < 50 && sd < 0 ? 0 : 1;
        mx.compose(
          new T.Vector3(p.x - Math.sin(p.h) * o * sd, p.y + land(s, sd * o) - 0.04, p.z + Math.cos(p.h) * o * sd),
          qq.setFromEuler(e.set(0, hash(i) * 6, 0)),
          new T.Vector3(k * dz, k * dz * (0.7 + hash(i + 2) * 0.7), k * dz),
        );
        g.setMatrixAt(i, mx);
        g.setColorAt(
          i,
          cl
            .set(R.col[0])
            .lerp(cB, hash(i * 3 + n) * 0.8)
            .multiplyScalar(1.25),
        );
      }
      G.add(g);
    }
    /* power line on the left, a pole every fifty metres */
    {
      const l = [],
        wr = [];
      for (let i = 0; i < 2; i++) {
        const s = s0 + 25 + i * 50,
          top = q => {
            const p = at(q),
              o = -(w + 4.6);
            return new T.Vector3(p.x - Math.sin(p.h) * o, p.y + Math.max(-1.5, land(q, o)) + 7.2, p.z + Math.cos(p.h) * o);
          },
          a = top(s),
          b = top(s + 50);
        l.push(cyl(0.09, 0.13, 8.4, 'y', 7).translate(a.x, a.y - 4, a.z));
        const h = at(s).h,
          ar = box(0.09, 0.09, 1.7, 0.01);
        ar.rotateY(-h);
        l.push(ar.translate(a.x, a.y, a.z));
        const u = at(s + 50).h;
        for (const z of [-0.7, 0.7]) {
          let pv = null;
          for (let k = 0; k <= 8; k++) {
            const f = k / 8,
              v = a.clone().lerp(b, f);
            const an = lerp(h, u, f);
            v.x -= Math.sin(an) * z;
            v.z += Math.cos(an) * z;
            v.y -= Math.sin(f * Math.PI) * 1.1;
            if (pv) wr.push(pv.x, pv.y, pv.z, v.x, v.y, v.z);
            pv = v;
          }
        }
      }
      const m = new T.Mesh(fuse(l), poleM);
      G.add(m);
      const lg = new T.BufferGeometry();
      lg.setAttribute('position', new T.Float32BufferAttribute(wr, 3));
      const L = new T.LineSegments(lg, wireM);
      G.add(L);
    }
    if (near[1] >= s0 && near[1] < s0 + 100) settle(G, near[1], near[1] === STALL);
    if (n > 0 && n % 5 === 0) {
      const p = at(s0 + 3),
        o = -(w + 1.1),
        g = new T.Group(),
        c = document.createElement('canvas');
      c.width = 128;
      c.height = 160;
      const x = c.getContext('2d');
      x.fillStyle = '#f4f1e8';
      x.fillRect(0, 0, 128, 160);
      x.fillStyle = '#e0a816';
      x.fillRect(0, 0, 128, 62);
      x.fillStyle = '#16171a';
      x.textAlign = 'center';
      x.font = '700 30px Archivo,sans-serif';
      x.fillText(R === ROUTES.highway ? 'JAIPUR' : R === ROUTES.trail ? 'KAZA' : 'MANALI', 64, 42, 116);
      x.font = '700 56px Archivo,sans-serif';
      x.fillText(String(Math.max(1, 60 - Math.round(n / 5))), 64, 126);
      const tt = new T.CanvasTexture(c);
      tt.colorSpace = T.SRGBColorSpace;
      const m = new T.Mesh(new T.BoxGeometry(0.16, 0.72, 0.5), [
        wallM,
        new T.MeshStandardMaterial({ map: tt }),
        wallY,
        wallM,
        wallM,
        wallM,
      ]);
      m.position.y = 0.32;
      g.add(m);
      g.position.set(p.x - Math.sin(p.h) * o, p.y, p.z + Math.cos(p.h) * o);
      g.rotation.y = -p.h;
      G.add(g);
    }
    world.add(G);
    chunks.set(n, G);
  }
  const roadDark = new T.MeshStandardMaterial({ color: 0x2a2a2c, roughness: 0.9 });
  const drop = n => {
    const G = chunks.get(n);
    if (!G) return;
    world.remove(G);
    G.traverse(o => {
      if (o.isMesh && !o.isInstancedMesh) o.geometry.dispose();
      if (o.isInstancedMesh) o.dispose();
    });
    chunks.delete(n);
  };
  const TUFT = (() => {
      const a = [];
      for (let i = 0; i < 5; i++) {
        const g = new T.ConeGeometry(0.035, 0.34, 3, 1);
        g.translate(0, 0.16, 0);
        g.rotateZ((i - 2) * 0.22);
        g.rotateY(i * 1.3);
        g.translate(Math.cos(i * 1.3) * 0.06, 0, Math.sin(i * 1.3) * 0.06);
        a.push(g);
      }
      return fuse(a);
    })(),
    tuftM = new T.MeshStandardMaterial({ roughness: 1 }),
    poleM = new T.MeshStandardMaterial({ color: 0x8b8780, roughness: 0.9 }),
    wireM = new T.LineBasicMaterial({ color: 0x1a1a1a, transparent: true, opacity: 0.55 }),
    solidM = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }),
    glowM = new T.MeshBasicMaterial({ color: 0xffd58a });
  const board = (txt, w, h, bg, fg, sub) => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = Math.round((512 * h) / w);
    const x = c.getContext('2d');
    x.fillStyle = bg;
    x.fillRect(0, 0, 512, c.height);
    x.strokeStyle = fg;
    x.lineWidth = 8;
    x.strokeRect(10, 10, 492, c.height - 20);
    x.fillStyle = fg;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.font = `600 ${c.height * (sub ? 0.46 : 0.6)}px Archivo,sans-serif`;
    x.fillText(txt, 256, c.height * (sub ? 0.4 : 0.53), 460);
    if (sub) {
      x.font = `500 ${c.height * 0.2}px Archivo,sans-serif`;
      x.fillText(sub, 256, c.height * 0.76, 460);
    }
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    const m = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshStandardMaterial({ map: t, roughness: 0.8, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.25, side: 2 }),
    );
    return m;
  };
  /* a few houses and a stall; the last one is where the ride ends */
  function settle(G, c, end) {
    const p = at(c),
      g = new T.Group(),
      w = R.w / 2,
      bx = (a, b, d, x, y, z, col) => [box(a, b, d, 0.02).translate(x, y, z), col],
      L = [],
      wall = [0xd9c7a3, 0x9fc0c4, 0xd98f73, 0xe8e2d0, 0xb7c48d],
      n0 = Math.round(c);
    for (let i = 0; i < 5; i++) {
      const x = -34 + i * 15 + hash(i + n0) * 4,
        z = -(w + 13 + hash(i * 3 + n0) * 7),
        a = 6 + hash(i * 5 + n0) * 3,
        h = 3 + (hash(i * 7 + n0) > 0.6 ? 2.8 : 0),
        k = wall[(i + n0) % 5];
      if (Math.abs(x) < 8 || R.city) continue; // the city has its own houses
      L.push(
        bx(a, h, 5.5, x, h / 2, z, k),
        bx(a + 0.5, 0.16, 6, x, h + 0.08, z, 0x9a948a),
        bx(1, 2.1, 0.08, x - a * 0.2, 1.05, z + 2.78, 0x4d5b66),
        bx(1.1, 1, 0.08, x + a * 0.22, 1.7, z + 2.78, 0x2c3338),
      );
      if (hash(i + 4 + n0) > 0.5) L.push([cyl(0.55, 0.55, 1.1, 'y', 14).translate(x + 1.4, h + 0.7, z), 0x1c1d1f]);
    }
    /* stall: posts, tin roof, counter, stove, benches */
    const z0 = -(w + 5.4);
    for (const x of [-2.6, 2.6]) for (const z of [-1.8, 1.8]) L.push([cyl(0.06, 0.06, 2.6, 'y', 8).translate(x, 1.3, z0 + z), 0x6b5236]);
    const rf = box(6.4, 0.06, 4.8, 0.01);
    rf.rotateX(0.1);
    L.push([rf.translate(0, 2.72, z0), 0x7f8f98]);
    for (let i = 0; i < 16; i++) {
      const q = box(0.05, 0.05, 4.8, 0.01);
      q.rotateX(0.1);
      L.push([q.translate(-3 + i * 0.4, 2.77, z0), 0x94a3ab]);
    }
    L.push(
      bx(3.4, 0.95, 0.7, -0.6, 0.48, z0 + 0.7, 0x2f6f8f),
      bx(3.6, 0.06, 0.85, -0.6, 0.98, z0 + 0.7, 0xcfc8b8),
      bx(5.4, 2.4, 0.1, 0, 1.2, z0 - 1.9, 0xcaa46a),
    );
    L.push(
      [cyl(0.16, 0.13, 0.22, 'y', 16).translate(-1.5, 1.12, z0 + 0.7), 0xb9bcc0],
      [cyl(0.12, 0.1, 0.18, 'y', 16).translate(-1.0, 1.1, z0 + 0.7), 0x8f9397],
    );
    for (let i = 0; i < 6; i++) L.push([cyl(0.035, 0.028, 0.09, 'y', 10).translate(-0.3 + i * 0.13, 1.06, z0 + 0.8), 0xb8733c]);
    for (let i = 0; i < 4; i++)
      L.push([cyl(0.09, 0.09, 0.22, 'y', 12).translate(0.7 + i * 0.16, 1.12, z0 + 0.55), [0xd8412f, 0xe6c34a, 0x3f8f57, 0xd8412f][i]]);
    for (const x of [-4.4, 4.6]) {
      L.push(
        bx(1.7, 0.07, 0.4, x, 0.46, z0 + 1.6, 0x7a4f2c),
        bx(0.07, 0.46, 0.36, x - 0.7, 0.23, z0 + 1.6, 0x5b3a20),
        bx(0.07, 0.46, 0.36, x + 0.7, 0.23, z0 + 1.6, 0x5b3a20),
      );
    }
    L.push(bx(0.9, 0.7, 0.5, 3.9, 0.35, z0 - 0.6, 0xc23b2a));
    const m = new T.Mesh(join(L), solidM);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    const s = board(
      R.city ? TO[way.split('-')[1]].board : end ? 'CHAI' : ['DHABA', 'PUNCTURE', 'CHAI', 'COLD DRINKS'][Math.abs(n0) % 4],
      4.6,
      1.15,
      end ? '#b3261e' : '#1f5a7a',
      '#fff3cf',
      end ? 'You have arrived' : '',
    );
    s.position.set(0, 3.45, z0 + 2.1);
    g.add(s);
    const gl = [];
    for (let i = 0; i < 13; i++)
      gl.push(new T.SphereGeometry(0.05, 8, 6).translate(-3 + i * 0.5, 2.5 - Math.sin((i / 12) * Math.PI) * 0.22, z0 + 2.35));
    const gm = new T.Mesh(fuse(gl), glowM);
    g.add(gm);
    if (TM.night || TM === TIMES.dusk) {
      const pl = new T.PointLight(0xffc06a, 40, 22, 1.8);
      pl.position.set(0, 2.3, z0 + 1);
      g.add(pl);
    }
    g.position.set(p.x, p.y, p.z);
    g.rotation.y = -p.h;
    G.add(g);
  }
  /* ---- lorries ---- */
  const lampM = new T.MeshBasicMaterial({ color: 0xff3a24 }),
    headM = new T.MeshBasicMaterial({ color: 0xfff4d8 }),
    B_ = (a, b, d, x, y, z, c, r = 0.04) => [box(a, b, d, r).translate(x, y, z), c],
    W_ = (r, wd, x, z) => [cyl(r, r, wd, 'z', 18).translate(x, r, z), 0x141414],
    KIND = [
      i => {
        const C = [0xc8321f, 0x1f5fa8, 0xd98a12, 0x2c7a4b][i % 4],
          q = [
            B_(4.4, 1.7, 2.2, -1, 1.95, 0, C),
            B_(4.42, 0.3, 2.24, -1, 2.1, 0, 0xf0c93a),
            B_(4.42, 0.12, 2.24, -1, 2.72, 0, 0xf4efe0),
            B_(1.5, 1.9, 2.15, 2.1, 1.75, 0, i % 2 ? 0xf0c93a : 0xe9e4d6, 0.12),
            B_(1.2, 0.35, 2.0, 2.0, 2.9, 0, C),
            B_(0.1, 0.7, 1.8, 2.83, 2.1, 0, 0x14181c),
            B_(0.12, 0.5, 1.5, 2.85, 1.25, 0, 0x8d9196),
            B_(5.8, 0.3, 1, -0.2, 0.85, 0, 0x222222),
          ];
        for (const x of [2, -1.6, -2.6]) for (const z of [-0.95, 0.95]) q.push(W_(0.48, 0.3, x, z));
        return {
          q,
          back: ['HORN OK', -3.215, 1.95, 2.1, 1.5, '#' + new T.Color(C).getHexString(), 'PLEASE'],
          y: 0.95,
          z: 0.85,
          x0: -3.24,
          x1: 2.9,
          hy: 1.0,
          half: 3.2,
          wide: 1.1,
        };
      },
      i => {
        const g = i % 2 ? 0x2f8f4e : 0x1d1e20,
          q = [
            B_(1.5, 0.55, 1.2, -0.35, 0.75, 0, 0xe9c42e, 0.1),
            B_(0.75, 0.5, 1.05, 0.75, 0.72, 0, 0xe9c42e, 0.16),
            B_(1.9, 0.1, 1.25, -0.15, 1.78, 0, g, 0.05),
            B_(0.08, 0.95, 1.2, -1.08, 1.3, 0, g),
            B_(0.06, 0.8, 0.06, 0.55, 1.38, -0.55, 0x1a1a1a, 0.01),
            B_(0.06, 0.8, 0.06, 0.55, 1.38, 0.55, 0x1a1a1a, 0.01),
            B_(0.03, 0.55, 0.95, 0.66, 1.42, 0, 0x20282e),
            B_(0.7, 0.12, 1.0, -0.55, 1.02, 0, 0x5b2a22),
            B_(0.34, 0.5, 0.4, 0.1, 1.2, 0, 0xb9b3a4, 0.12),
            [new T.SphereGeometry(0.13, 14, 10).translate(0.12, 1.58, 0), 0x3a2a20],
          ];
        q.push(W_(0.23, 0.12, 1.0, 0), W_(0.23, 0.14, -0.75, -0.55), W_(0.23, 0.14, -0.75, 0.55));
        return {
          q,
          back: ['NO 1', -1.125, 1.0, 0.8, 0.28, '#e9c42e', ''],
          y: 0.7,
          z: 0.5,
          x0: -1.13,
          x1: 1.14,
          hy: 0.75,
          half: 1.3,
          wide: 0.65,
        };
      },
      i => {
        const C = i % 2 ? 0xb3342b : 0x2f6ea5,
          q = [
            B_(8.6, 2.2, 2.4, 0, 1.85, 0, 0xe9e4d4, 0.14),
            B_(8.62, 0.55, 2.42, 0, 1.15, 0, C),
            B_(8.62, 0.12, 2.42, 0, 2.72, 0, C),
            B_(7.4, 0.62, 2.43, -0.3, 2.2, 0, 0x1a2126),
            B_(0.06, 1.0, 2.1, 4.31, 2.1, 0, 0x1a2126),
            B_(6, 0.3, 1.7, -0.6, 3.05, 0, 0x6b6a63),
            B_(1.2, 0.5, 0.8, -1.6, 3.4, 0.1, 0x8a5a35),
            B_(0.8, 0.4, 0.7, 0.2, 3.35, -0.3, 0x41618a),
          ];
        for (const x of [2.9, -2.7]) for (const z of [-1.05, 1.05]) q.push(W_(0.5, 0.3, x, z));
        return {
          q,
          back: ['STATE BUS', -4.33, 2.1, 1.9, 0.5, '#e9e4d4', ''],
          y: 1.0,
          z: 0.95,
          x0: -4.33,
          x1: 4.33,
          hy: 0.95,
          half: 4.4,
          wide: 1.2,
        };
      },
      i => {
        const C = [0xd8d8d6, 0x9b1c1c, 0x3a4a5c, 0xe6e2d6][i % 4],
          q = [
            B_(3.6, 0.62, 1.6, 0, 0.68, 0, C, 0.2),
            B_(2.1, 0.56, 1.42, -0.25, 1.2, 0, 0x1a2126, 0.18),
            B_(1.7, 0.1, 1.36, -0.28, 1.49, 0, C, 0.05),
            B_(0.1, 0.16, 1.5, 1.79, 0.5, 0, 0x222222),
            B_(0.1, 0.16, 1.5, -1.79, 0.5, 0, 0x222222),
          ];
        for (const x of [1.15, -1.15]) for (const z of [-0.72, 0.72]) q.push(W_(0.3, 0.2, x, z));
        return { q, y: 0.82, z: 0.62, x0: -1.81, x1: 1.81, hy: 0.72, half: 1.8, wide: 0.8 };
      },
      i => {
        const C = [0x1b1c1f, 0x7a1116, 0x24406b][i % 3],
          J_ = [0x3b4a3a, 0x7b3a2e, 0x2d3440][i % 3],
          q = [
            B_(0.55, 0.22, 0.26, 0.08, 0.86, 0, C, 0.1),
            B_(0.62, 0.09, 0.24, -0.38, 0.82, 0, 0x151515, 0.04),
            B_(0.4, 0.4, 0.24, 0.0, 0.52, 0, 0x2d2f32, 0.06),
            B_(0.05, 0.05, 0.7, 0.42, 1.06, 0, 0x151515, 0.02),
            B_(0.12, 0.6, 0.12, 0.55, 0.72, 0, 0x1a1a1a, 0.03),
            B_(0.3, 0.6, 0.42, -0.24, 1.22, 0, J_, 0.14),
            B_(0.5, 0.16, 0.15, 0.0, 0.9, 0.17, 0x2c3a52, 0.07),
            B_(0.5, 0.16, 0.15, 0.0, 0.9, -0.17, 0x2c3a52, 0.07),
            B_(0.13, 0.42, 0.13, 0.16, 0.66, 0.19, 0x2c3a52, 0.06),
            B_(0.13, 0.42, 0.13, 0.16, 0.66, -0.19, 0x2c3a52, 0.06),
            B_(0.46, 0.1, 0.1, 0.1, 1.24, 0.27, J_, 0.05),
            B_(0.46, 0.1, 0.1, 0.1, 1.24, -0.27, J_, 0.05),
            [new T.SphereGeometry(0.15, 16, 12).translate(-0.2, 1.68, 0), [0xe8e4da, 0x17181a, 0xa3201f][i % 3]],
          ];
        for (const x of [0.68, -0.62]) q.push(W_(0.31, 0.11, x, 0));
        return { q, y: 0.8, z: 0, x0: -0.75, x1: 0.64, hy: 0.92, half: 1.0, wide: 0.4 };
      },
    ];
  const vehicle = (kind, i) => {
    const g = new T.Group(),
      v = KIND[kind](i),
      m = new T.Mesh(join(v.q), solidM);
    m.castShadow = true;
    g.add(m);
    const l = [],
      h = [];
    for (const z of v.z ? [-v.z, v.z] : [0]) {
      l.push(box(0.05, 0.13, 0.2, 0.01).translate(v.x0, v.y, z));
      h.push(new T.CircleGeometry(v.z > 0.6 ? 0.12 : 0.085, 14).rotateY(Math.PI / 2).translate(v.x1 + 0.02, v.hy, z));
    }
    g.add(new T.Mesh(fuse(l), lampM), new T.Mesh(fuse(h), headM));
    if (v.back) {
      const [t1, x, y, w, hh, bg, sub] = v.back,
        s = board(t1, w, hh, bg, bg === '#e9c42e' || bg === '#e9e4d4' ? '#17181a' : '#ffe9a8', sub);
      s.position.set(x, y, 0);
      s.rotation.y = -Math.PI / 2;
      g.add(s);
    }
    g.userData = v;
    scene.add(g);
    return g;
  };
  const cars = [
      [0, 1],
      [4, -1],
      [1, 1],
      [0, -1],
      [4, 1],
      [2, -1],
      [3, 1],
      [1, -1],
      [3, -1],
    ].map(([k, dir], i) => ({ k, g: vehicle(k, i), s: 0, dir, v: 9, hit: 0 })),
    SPD = [8.5, 8, 9.5, 12, 11];
  const seedCars = () =>
    cars.forEach((c, i) => {
      c.g.visible = i < R.traffic;
      c.s = st.s + 110 + i * 105;
      c.v = SPD[c.k] * (R === ROUTES.highway ? 1.55 : R === ROUTES.trail ? 0.7 : 1);
      c.lane = i % 4 === 2 ? -1 : 1;
    });

  function dress() {
    const x = skyC.getContext('2d'),
      g = x.createLinearGradient(0, 0, 0, 256),
      h = c => '#' + new T.Color(c).getHexString();
    g.addColorStop(0, h(TM.top));
    g.addColorStop(0.36, h(TM.top));
    g.addColorStop(0.5, h(TM.low));
    g.addColorStop(1, h(TM.fog));
    x.fillStyle = g;
    x.fillRect(0, 0, 4, 256);
    skyT.needsUpdate = true;
    scene.fog = new T.Fog(TM.fog, TM.night ? 30 : 90, TM.night ? 330 : 760);
    hemi.color.set(TM.low);
    hemi.groundColor.set(R.col[1]);
    hemi.intensity = TM.amb;
    sun.color.set(TM.sun);
    sun.intensity = TM.si;
    stars.visible = !!TM.night;
    beam.intensity = TM.night ? 110 : 0;
    ranges.forEach((m, k) => {
      m.material.color
        .set(TM.fog)
        .lerp(new T.Color(TM.top), 0.28 + k * 0.14)
        .multiplyScalar(TM.night ? 0.8 : 1);
      m.position.y = -14 - k * 6;
      m.visible = !R.city; // no hills there
    });
    roadM && roadM.map.dispose();
    roadM = new T.MeshStandardMaterial({
      map: tex(),
      roughness: wet && R !== ROUTES.trail ? 0.28 : 0.95,
      metalness: wet && R !== ROUTES.trail ? 0.15 : 0,
      color: wet ? 0x9a9ea4 : 0xffffff,
    });
    drops.visible = wet;
    if (wet) {
      scene.fog.near *= 0.35;
      scene.fog.far *= 0.55;
      sun.intensity *= 0.35;
      hemi.intensity *= 0.9;
    }
    scene.environment = S.studio(new T.Color(TM.low).lerp(new T.Color(TM.top), 0.5).getHex(), true);
    scene.environmentIntensity = TM.night ? (wet ? 0.2 : 0.1) : 0.62;
    glowM.color.set(TM.night || TM === TIMES.dusk ? 0xffd58a : 0xfff1d2);
  }
  function reset() {
    [...chunks.keys()].forEach(drop);
    pts = [];
    seed = 3 + Object.values(ROUTES).indexOf(R) * 5;
    road = R.city ? layRoad(PATHS[way], DS) : null;
    STALL = R.city ? Math.round(road.length) - 6 : 20 + GOAL;
    Object.assign(st, {
      s: 20,
      d: -R.w * 0.24,
      vd: 0,
      lean: 0,
      f: [0, 0],
      fv: [0, 0],
      jolt: 0,
      t60: 0,
      t100: 0,
      run: null,
      maxLean: 0,
      top: 0,
      bott: 0,
      time: 0,
      hits: 0,
      off: 0,
      jerk: 0,
      la: 0,
      done: false,
      told: false,
    });
    if (M) {
      M.v = 0;
      M.gear = 1;
      M.dist = 0;
    }
    seedCars();
    dress();
  }
  function mount() {
    if (b) rig.remove(b.root);
    b = bike(id);
    ready(id); // swaps the detailed parts in, if this bike has them and they were not here yet
    showing('ride', id);
    for (const k in b.parts) {
      b.parts[k].position.set(0, 0, 0);
      b.parts[k].visible = true;
    }
    rig.add(b.root);
    if (!rider) {
      rider = buildRider();
      rig.add(rider.root);
    }
    const p = rider.pose(b.geo, api.cm);
    eye.copy(p.eye);
    view();
    M = machine(id);
    M.auto = !manual;
    M.onshift = d => {
      on && A.hit('gear');
      st.jolt += 0.25;
    };
    if (snd) {
      snd.stop(0.05);
      snd = A.engine(A.MAIN_SOUND[id]);
    }
  }
  const view = () => {
    const fp = !chase;
    for (const k of ['torso', 'chest', 'neck', 'hips']) rider.limb[k].visible = !fp;
    rider.head.visible = !fp;
  };
  const UNF = ['front-tyre', 'front-wheel', 'front-disc', 'front-caliper', 'front-mudguard'],
    UNR = ['rear-tyre', 'rear-wheel', 'rear-disc', 'rear-caliper', 'rear-sprocket'];
  const vq = new T.Vector3(),
    vw = new T.Vector3();
  let dialT = 0,
    lc = new T.Vector3();
  const api = {
    scene,
    camera,
    cars,
    at,
    get w() {
      return R.w;
    },
    cm: 175,
    get on() {
      return on;
    },
    get m() {
      return M;
    },
    st,
    get chase() {
      return chase;
    },
    get manual() {
      return manual;
    },
    inp,
    set(o) {
      if (o.bike && o.bike !== id) {
        id = o.bike;
        if (b) {
          mount();
          reset();
        }
      }
      if (o.way) way = o.way;
      if (o.route || (o.way && R.city)) {
        if (o.route) R = ROUTES[o.route];
        if (b) reset();
      }
      if (o.time) {
        TM = TIMES[o.time];
        if (b) {
          dress();
          [...chunks.keys()].forEach(drop);
        }
      }
      if (o.wet !== undefined && o.wet !== wet) {
        wet = o.wet;
        if (b) (dress(), [...chunks.keys()].forEach(drop));
      }
      if (o.goal !== undefined) goal = o.goal;
      if (o.cm) {
        api.cm = o.cm;
        if (b) eye.copy(rider.pose(b.geo, o.cm).eye);
      }
      if (o.chase !== undefined) {
        chase = o.chase;
        if (rider) view();
      }
      if (o.manual !== undefined) {
        manual = o.manual;
        if (M) M.auto = !manual;
      }
    },
    gear(d) {
      M && M.change(d);
    },
    start() {
      on = true;
      A.hit('crank');
      setTimeout(() => {
        if (on && !snd) {
          snd = A.engine(A.MAIN_SOUND[id]);
          wind = A.air();
          if (wet) rn = A.rain();
        }
      }, 480);
    },
    stop() {
      on = false;
      snd && snd.stop();
      wind && wind.stop();
      rn && rn.stop();
      snd = wind = rn = null;
      for (const k in keys) keys[k] = 0;
      inp.thr = inp.brk = inp.str = 0;
      if (M) M.v = 0;
    },
    reset,
    enter() {
      mount();
      if (!roadM) reset();
      addEventListener('keydown', kd);
      addEventListener('keyup', ku);
    },
    leave() {
      api.stop();
      removeEventListener('keydown', kd);
      removeEventListener('keyup', ku);
      if (b) {
        b.setSteer(0);
        rig.remove(b.root);
        for (const k of [...UNF, ...UNR]) b.parts[k] && b.parts[k].position.set(0, 0, 0);
      }
    },
    resize() {
      camera.fov = camera.aspect < 0.8 ? 84 : 74;
    },
    update(dt) {
      const kT = keys.arrowup || keys.w ? 1 : 0,
        kB = keys.arrowdown || keys.s || keys[' '] ? 1 : 0,
        kS = (keys.arrowright || keys.d ? 1 : 0) - (keys.arrowleft || keys.a ? 1 : 0);
      const T_ = on && !st.done ? Math.max(kT, inp.thr) : 0,
        B_ = st.done ? 0.8 : on ? Math.max(kB, inp.brk) : 0,
        S_ = clamp(kS + inp.str, -1, 1);
      st.thr += (T_ - st.thr) * Math.min(1, dt * 5);
      st.brk += (B_ - st.brk) * Math.min(1, dt * 7);
      st.str += (S_ - st.str) * Math.min(1, dt * 4.5);
      const p = at(st.s),
        offr = Math.abs(st.d) > R.w / 2,
        grip = (offr ? 0.5 : R.grip) * (wet ? 0.74 : 1);
      M.step(dt, st.thr, st.brk * 0.85, p.g, grip, offr ? 0.06 : R.rough * 0.02);
      const v = M.v;
      st.s += v * dt;
      st.top = Math.max(st.top, v * 3.6);
      if (v < 0.2) st.run = 0;
      else if (st.run === 0) {
        st.run = 1e-6;
        st.t60 = st.t100 = 0;
      }
      if (st.run) {
        st.run += dt;
        if (!st.t60 && v > 60 / 3.6) st.t60 = st.run;
        if (!st.t100 && v > 100 / 3.6) st.t100 = st.run;
      }
      /* lateral: the road asks for a lean; past the grip limit you run wide */
      const ask = Math.atan((v * v * p.k) / 9.81),
        mx = Math.atan(0.86 * grip),
        hold = clamp(ask, -mx, mx),
        wide = ask - hold;
      st.vd += (st.str * Math.min(4.6, v * 0.3) - st.vd) * Math.min(1, dt * 3.2);
      st.d += (st.vd - Math.tan(wide) * 9) * dt;
      const lim = R.w / 2 + 1.0;
      if (Math.abs(st.d) > lim) {
        st.d = clamp(st.d, -lim, lim);
        if (v > 6) {
          M.v *= Math.pow(0.25, dt);
          if (Math.random() < dt * 5) {
            st.jolt += 0.5;
            A.hit('thud');
          }
        }
        st.vd = 0;
      }
      const L = hold + Math.atan((st.vd * 1.1) / Math.max(4, v)) * 1.5 * clamp(v / 5, 0, 1);
      st.lean += (L - st.lean) * Math.min(1, dt * 7);
      st.maxLean = Math.max(st.maxLean, Math.abs(st.lean));
      /* two quarter-cars using each bike's real travel */
      const sp = BIKES[id].spec,
        wb = sp.wb / 2000,
        F = FEEL[id],
        dive = clamp(-M.acc / 9.81, -0.6, 1);
      [
        [wb, sp.travelF, 1],
        [-wb, sp.travelR, -1],
      ].forEach(([o, tv, sg], i) => {
        const t = tv / 1000,
          z = surf(st.s + o, st.d),
          K = (7.2 / t) * 1.25,
          C = 2 * 0.34 * Math.sqrt(K * 1),
          g0 = st.pz ? (z - st.pz[i]) / Math.max(dt, 0.004) : 0;
        st.pz = st.pz || [0, 0];
        st.pz[i] = z;
        const push = clamp(g0, -4, 4) * 0.72;
        st.fv[i] += (-K * st.f[i] * 9 - C * 9 * st.fv[i] + push * 9 + (sg * dive * K * t * 0.42 * 9 * F.pitch) / F.sag) * dt;
        st.f[i] += st.fv[i] * dt;
        const mxu = t * 0.68,
          mnu = -t * 0.32;
        if (st.f[i] > mxu) {
          if (st.fv[i] > 0.35) {
            st.bott++;
            st.jolt += Math.min(1.2, st.fv[i] * 0.9);
            on && A.hit('thud');
            try {
              navigator.vibrate && navigator.vibrate(30);
            } catch {}
          }
          st.f[i] = mxu;
          st.fv[i] *= -0.2;
        }
        if (st.f[i] < mnu) {
          st.f[i] = mnu;
          st.fv[i] *= -0.1;
        }
      });
      st.abs = st.brk > 0.8 && v > 4 && grip < 0.8;
      const rx = -Math.sin(p.h),
        rz = Math.cos(p.h),
        gy = surf(st.s, st.d);
      rig.position.set(p.x + rx * st.d, p.y + gy * 0.5, p.z + rz * st.d);
      const yaw = p.h + (st.vd / Math.max(6, v)) * 0.7;
      rig.rotation.set(0, 0, 0);
      rig.rotateY(-yaw);
      rig.rotateZ(Math.atan(p.g));
      rig.rotateX(st.lean);
      const body = b.root;
      const fF = st.f[0],
        fR = st.f[1];
      body.position.y = -(fF + fR) / 2;
      body.rotation.z = ((fR - fF) / (2 * wb)) * -1 * -1;
      const tr = Math.tan((b.geo.rake * Math.PI) / 180);
      for (const k of UNF) if (b.parts[k]) b.parts[k].position.set(-fF * tr, fF, 0);
      for (const k of UNR) b.parts[k].position.set(0, fR, 0);
      rider.root.position.copy(body.position);
      rider.root.rotation.copy(body.rotation);
      st.wheel += (v * dt) / b.geo.Rr;
      st.crank += on ? (M.rpm / 60) * 6.283 * dt : 0;
      b.setSpin(st.wheel % 1e5, undefined);
      b.setSteer(clamp(-(Math.atan(p.k * 1.45) + st.vd * 0.012) * 1, -0.3, 0.3) * 1);
      if ((dialT += dt) > 0.06) {
        dialT = 0;
        drawDial(b, v * 3.6, on ? M.rpm : 0, v < 0.3 && st.thr < 0.05 ? 0 : M.gear, { abs: st.abs });
      }
      if (wet) {
        const wx = -v * 0.55;
        rd.forEach((q, i) => {
          q[1] -= q[3] * dt;
          q[0] += wx * dt * 0.12;
          if (q[1] < -1.5) {
            q[1] = 7.5;
            q[0] = hash(i + st.s) * 18 - 9;
          }
          if (q[0] < -9) q[0] += 18;
          const cx = camera.position.x + q[0] * Math.cos(p.h) - q[2] * Math.sin(p.h),
            cz = camera.position.z + q[0] * Math.sin(p.h) + q[2] * Math.cos(p.h),
            y = camera.position.y + q[1] - 2.5;
          rp.set([cx, y, cz, cx + Math.cos(p.h) * v * 0.018, y + 0.34, cz + Math.sin(p.h) * v * 0.018], i * 6);
        });
        rg.attributes.position.needsUpdate = true;
      }
      /* scoring: time, clean passes, and how gently you ask for changes */
      if (on && v > 0.5 && !st.done) {
        st.time += dt;
        st.jerk += Math.min(6, Math.abs(M.acc - st.la)) * dt;
        if (offr) st.off += dt;
      }
      st.la += (M.acc - st.la) * Math.min(1, dt * 6);
      if (on && (goal || R.city) && !st.done && st.s >= STALL - 5 - (v * v) / 13) st.done = true;
      if (st.done && !st.told && v < 0.3) {
        st.told = true;
        hud.finish(st);
      }
      /* camera */
      st.jolt *= Math.pow(0.02, dt);
      const vb = on && !S.reduce ? F.vib * (0.00018 + 0.0011 * Math.pow(M.rpm / sp.red, 2.2)) : 0,
        ph = ((performance.now() * 0.001 * M.rpm) / 60) * 6.283;
      rig.updateMatrixWorld(true);
      if (!chase) {
        vq.copy(eye);
        vq.x -= 0.15;
        vq.y += 0.02;
        vq.y += body.position.y * 0.75 + Math.sin(ph) * vb - st.jolt * 0.012 * Math.sin(performance.now() * 0.05);
        vq.x += -clamp(M.acc, -8, 6) * 0.006;
        vq.z += Math.cos(ph * 0.5) * vb;
        camera.position.copy(rig.localToWorld(vq));
        const a = at(st.s + 9 + v * 0.9);
        st.head +=
          (clamp(Math.atan2(Math.sin(a.h - p.h), Math.cos(a.h - p.h)) * 1.15 + (keys.q ? 0 : 0), -0.7, 0.7) - st.head) *
          Math.min(1, dt * 3);
        camera.quaternion.copy(rig.quaternion);
        camera.rotateX(-st.lean * 0.45 * 1);
        camera.rotateY(-Math.PI / 2 - st.head);
        camera.rotateX(
          (camera.aspect < 0.8 ? -0.34 : -0.4) - clamp(st.f[0] - st.f[1], -0.1, 0.1) * 0.35 - (camera.aspect < 0.8 ? 0.06 : 0),
        );
        camera.rotateZ(st.lean * -0.0);
      } else {
        vq.set(-4.1, 1.75, 0.0);
        vw.set(rig.position.x - Math.cos(yaw) * 4.3 + rx * 0.5, rig.position.y + 1.65, rig.position.z - Math.sin(yaw) * 4.3 + rz * 0.5);
        lc.lengthSq() === 0 || lc.distanceTo(vw) > 14 ? lc.copy(vw) : lc.lerp(vw, Math.min(1, dt * 9));
        camera.position.copy(lc);
        camera.position.y += st.jolt * 0.02;
        camera.lookAt(rig.position.x + Math.cos(yaw) * 3, rig.position.y + 0.95, rig.position.z + Math.sin(yaw) * 3);
        camera.rotateZ(-st.lean * 0.18);
      }
      {
        const f = (camera.aspect < 0.8 ? 84 : 74) + Math.min(10, v * 0.24);
        if (Math.abs(f - camera.fov) > 0.05) {
          camera.fov += (f - camera.fov) * Math.min(1, dt * 3);
          camera.updateProjectionMatrix();
        }
      }
      /* world */
      const n = Math.floor(st.s / 100),
        far = TM.night ? 4 : 8;
      let made = 0;
      for (let i = Math.max(0, n - 1); i <= n + far; i++)
        if (!chunks.has(i) && (made < 1 || chunks.size < 3 || i <= n + 1)) {
          chunk(i);
          made++;
        }
      for (const k of [...chunks.keys()]) if (k < n - 1 || k > n + far + 1) drop(k);
      cars.forEach((c, i) => {
        if (!c.g.visible) return;
        const zone = R.city ? zoneAt(road, clamp(c.s, 0, STALL)).kind : '',
          split = DIVIDED.has(zone); // their side of the divider
        c.s += c.v * c.dir * (split ? 1.4 : 1) * dt;
        if (c.s < st.s - 70 || c.s > st.s + 760) {
          c.s = c.dir > 0 ? (v > c.v ? st.s + 430 + hash(i + st.s) * 260 : st.s - 60) : st.s + 520 + hash(i * 3 + st.s) * 200;
          if (c.dir > 0 && c.s < st.s) c.s = st.s + 380 + hash(i + st.s) * 200;
        }
        c.s = Math.max(4, c.s);
        const q = at(c.s),
          o = split && c.dir < 0 ? farSide(R.w) + R.w * 0.25 * c.lane : -R.w * 0.25 * c.dir * (split ? c.lane : 1);
        c.g.position.set(q.x - Math.sin(q.h) * o, q.y, q.z + Math.cos(q.h) * o);
        c.g.rotation.set(0, -q.h + (c.dir < 0 ? Math.PI : 0), 0);
        const ds = Math.abs(c.s - st.s),
          dd = Math.abs(o - st.d);
        c.hit = Math.max(0, c.hit - dt);
        const U = c.g.userData;
        if (ds < U.half + 0.5 && dd < U.wide + 0.35 && !c.hit) {
          c.hit = 2;
          st.hits++;
          M.v = Math.max(0, c.dir > 0 ? c.v * 0.7 : 2);
          st.jolt += 1.6;
          on && A.hit('thud');
          st.d += Math.sign(st.d - o || 1) * 0.8;
          hud.say('Too close. Leave more room when you pass');
        } else if (on && c.dir < 0 && c.s - st.s < 45 && c.s > st.s && st.d > 0.2 && !c.horn) {
          c.horn = 3;
          A.hit('horn');
        }
        c.horn = Math.max(0, (c.horn || 0) - dt);
      });
      sky.position.copy(camera.position);
      stars.position.copy(camera.position);
      ranges.forEach(m => {
        m.position.x = camera.position.x;
        m.position.z = camera.position.z;
        m.position.y = camera.position.y - 34;
      });
      sun.target.position.copy(rig.position);
      sun.position
        .copy(rig.position)
        .add(vw.set(Math.cos(TM.az) * Math.cos(TM.el), Math.sin(TM.el), Math.sin(TM.az) * Math.cos(TM.el)).multiplyScalar(34));
      if (snd) snd.set(M.rpm + (M.cut ? -200 : 0), M.cut ? 0 : st.thr, 0.95);
      if (wind) wind.set(v, offr ? 0.9 : R.rough);
      if (R.city) {
        const e = road.turns.find(q => q.s > st.s - 4);
        hud.way(
          p.x,
          p.z,
          p.h,
          e && e.s - st.s < 400 ? { m: Math.max(0, e.s - st.s), side: e.side, name: e.name } : null,
          zoneAt(road, st.s).name,
        );
      }
      hud.goal(goal || R.city ? Math.max(0, STALL - st.s) : -1);
      hud.tick(v * 3.6, on ? M.rpm : 0, v < 0.3 && st.thr < 0.05 ? 0 : M.gear, st, sp);
    },
  };
  const map = e => (e.key.length === 1 ? e.key.toLowerCase() : e.key.toLowerCase()),
    kd = e => {
      if (/^(input|textarea|select)$/i.test(e.target.tagName)) return;
      const k = map(e);
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k) && on) e.preventDefault();
      if (e.repeat) return;
      keys[k] = 1;
      if (!on) return;
      if (k === 'e' || k === 'shift') api.gear(1);
      if (k === 'q' || k === 'control') api.gear(-1);
      if (k === 'h') A.hit('horn');
      if (k === 'c') {
        api.set({ chase: !chase });
        hud.sync && hud.sync();
      }
    },
    ku = e => {
      keys[map(e)] = 0;
    };
  return api;
}
