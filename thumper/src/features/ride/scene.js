/* First-person ride. Path is generated as you go; the bike's numbers decide how it feels. */
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bike, onChange, ready, showing } from '../../models/bikes.js';
import { gang, join as joinBike } from '../../models/join.js';
import { buildRider, drawDial } from '../../models/procedural/models.js';
import { BIKES } from '../../data/bikes.js';
import { machine } from '../../physics/machine.js';
import { lerp, clamp, fuse, box, cyl } from '../../models/procedural/kit.js';
import * as S from '../../core/stage.js';
import { quality } from '../../app/graphics.js';
import * as A from '../../audio/engine.js';
import { CITIES, known } from '../../data/cities.js';
import { createTown } from './town/index.js';
import { createTraffic } from './town/cars.js';
import { kerbed } from './town/build.js';
import { layWay } from './town/way.js';
import { toWorld } from './town/data.js';
import { around as air } from './air.js';
import { GRIP, TRACTION, WET, createHandling, clearLine, follow, locate, pace } from './handling.js';
import { HURT, block, circle, strike } from './solids.js';
import { createGrove, createHerd, looks, night, now, plant, settled, sky as skyPic, wet as wetness } from './looks.js';
import { ribbon } from './ribbon.js';
import * as Traffic from './traffic.js';
import { createFall } from './fall.js';
import { createGlows } from './glow.js';
import { createUnder } from './ground.js';
import { createPond, flat, GROUND } from './pond.js';
import { blurWheels } from '../../models/spin.js';

/* a real place: the shape comes from src/data/cities.js and its map instead of from noise */
const CITY = {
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
  edge: 40,
  breaker: 0,
  sides: 'city',
  tree: 'round',
  col: [0x6f7048, 0x9a8a68, 0xa39878],
  traffic: 12,
};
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
    edge: 0.75,
    wall: 'the parapet',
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
    edge: 15,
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
    edge: 2.6,
    wall: 'the bank',
    breaker: 0,
    sides: 'dry',
    tree: 'scrub',
    col: [0x8d7a55, 0xa38a62, 0x7d6b4e],
    traffic: 3,
  },
  city: { ...CITY, name: 'Gurgaon', note: 'The real city: every road and every plot from open map data' },
  delhi: { ...CITY, name: 'Delhi', note: 'Its main parts, Saket and Paryavaran Complex: real roads from open map data' },
};
/* sun height and direction must match tools/ride/sky.py, which paints the glow round the sun into the picture */
export const TIMES = {
  dawn: {
    name: 'Dawn',
    pic: 'dawn',
    top: 0x5c86b5,
    low: 0xf6c9a4,
    fog: 0xe3d9cd,
    over: 0xb0b2be, // what lights the ground from above, when the horizon has another colour
    sun: 0xffd8ae,
    si: 4.2,
    amb: 1.5,
    env: 1.9,
    el: 0.24,
    az: 0.5,
  },
  noon: {
    name: 'Noon',
    pic: 'noon',
    top: 0x3f7fc0,
    low: 0xcfe2ec,
    fog: 0xd3d4d1,
    sun: 0xfff3df,
    si: 5.2,
    amb: 1.4,
    env: 1.7,
    el: 0.95,
    az: 1.2,
  },
  dusk: {
    name: 'Dusk',
    pic: 'dusk',
    top: 0x3a3f6b,
    low: 0xee8a5a,
    fog: 0xdcb596,
    sun: 0xffc090,
    over: 0x8a8ea8,
    si: 3.3,
    amb: 1.2,
    env: 1.5,
    el: 0.15,
    az: -0.4,
  },
  night: {
    name: 'Night',
    top: 0x0c1020,
    low: 0x3a3338,
    fog: 0x1e1b20,
    sun: 0x8fa6d6,
    si: 1.3,
    amb: 3.6,
    env: 2.4,
    el: 0.8,
    az: 2,
    night: 1,
  },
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
  /* wide enough for the shade of a house across the street */
  let [MAP, REACH] = quality.get('sun');
  const shade = () => {
    [MAP, REACH] = quality.get('sun');
    sun.shadow.mapSize.set(MAP, MAP);
    Object.assign(sun.shadow.camera, { left: -REACH, right: REACH, top: REACH, bottom: -REACH, near: 1, far: 190 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
  };
  shade();
  quality.onChange(shade);
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.05;
  scene.add(hemi, sun, sun.target);
  const beam = new T.SpotLight(0xfff0d8, 0, 110, 0.56, 0.95, 0.6);
  rig.add(beam, beam.target);
  beam.position.set(0.72, 0.88, 0);
  beam.target.position.set(14, -0.3, 0);
  /* one light that is always at the nearest street lamp. A light per lamp would cost every pixel of every surface */
  const street = new T.PointLight(0xffbe82, 0, 30, 1.6);
  street.visible = false;
  scene.add(street);
  const glows = createGlows(scene),
    under = createUnder(scene),
    pond = createPond(scene, looks);
  flat(under.mesh);
  camera.layers.enable(GROUND);
  quality.onChange(() => pond.set(wetness.value > 0));
  const skyC = document.createElement('canvas');
  skyC.width = 4;
  skyC.height = 256;
  const skyT = new T.CanvasTexture(skyC);
  skyT.colorSpace = T.SRGBColorSpace;
  const dome = new T.SphereGeometry(1200, 48, 24);
  {
    /* the pictures show the sky from the inside and stop just below the horizon */
    const u = dome.attributes.uv;
    for (let i = 0; i < u.count; i++) u.setX(i, 1 - u.getX(i));
  }
  const skyM = new T.MeshBasicMaterial({ map: skyT, side: T.BackSide, fog: false, depthWrite: false, toneMapped: false }),
    sky = new T.Mesh(dome, skyM);
  sky.renderOrder = 3; // behind everything, so it comes last and only fills what is left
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
    easy = false, // the bike follows the road by itself
    way = CITIES.city.way, // from where to where; '-free' at the end means nowhere in particular
    road = null, // the line through the real streets: laid out from where you are, and again when you take another turning
    STALL = 20 + GOAL,
    town = null,
    flow = null, // its traffic
    here = null, // where a ride starts when you picked the spot on the map: { x, z }
    dest = null, // where the line leads: { x, z, name, chai } or null when you just ride
    path = 0, // counts the lines, because places along one mean nothing on the next
    ask = 0, // seconds until the line is looked at again
    lean_ = 0, // how long you have pushed to one side, in the easy setting
    chosen = null, // a turning you asked for
    env = null, // what paint and chrome mirror
    one = null, // the bike's pieces, joined for the road
    wheels = null, // they blur when they turn fast
    back = null, // takes the bike off its own layer
    limbs = null, // the rider's, drawn as one list
    cold = true; // another hour or weather: every material has to be prepared again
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
    falls: 0,
    grip: 0,
  };
  const hd = createHandling(),
    fall = createFall(scene, S.reduce);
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
          const a = pts[i - 1] || { x: 0, z: 0, y: 0, h: 0, w: 7 };
          /* past the end the last street simply goes on */
          pts.push(road?.pts[i] || { ...a, x: a.x + Math.cos(a.h) * DS, z: a.z + Math.sin(a.h) * DS, k: 0, g: 0 });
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
      q: a.q === undefined ? undefined : Math.max(a.q, c.q),
    };
  };
  const wide = s => {
    if (!R.city) return R.w;
    const i = Math.max(0, Math.round(s / DS));
    grow(i + 1);
    return pts[i].w;
  };
  const brkAt = s => {
    if (!R.breaker) return 0;
    const n = Math.round(s / R.breaker),
      c = n * R.breaker + 30 * noise(n * 3.3);
    if (n < 1) return 0;
    const e = Math.abs(s - c);
    return e < 0.55 ? 0.072 * Math.cos((e / 0.55) * 1.5708) : 0;
  };
  const surf = (s, d) => {
    const o = Math.abs(d) > wide(s) / 2 ? (R.city ? 1.4 : 3.2) : 1;
    const i = Math.floor(s / 1.7),
      hole = hash(i * 1.37 + seed + Math.floor(d) * 5.1) < R.holes ? -0.05 * Math.sin(clamp(s / 1.7 - i, 0, 1) * Math.PI) : 0;
    return noise(s / R.wave + seed) * R.bump * o + noise((s / R.wave) * 3.7 + 9) * R.bump * 0.5 * o + hole + brkAt(s);
  };
  /* ---- scenery ---- */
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
    landM = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, map: looks().earth, color: new T.Color(1.9, 1.9, 1.9) }),
    wallM = new T.MeshStandardMaterial({ color: 0xe8e2d2, roughness: 0.9 }),
    wallY = new T.MeshStandardMaterial({ color: 0xd9a21b, roughness: 0.9 }),
    brkM = new T.MeshStandardMaterial({ color: 0xf0d25a, roughness: 0.8 }),
    stoneM = new T.MeshStandardMaterial({ color: 0x8a8176, roughness: 1, flatShading: true });
  /* [shape, colour] pieces as one shape. Hundreds of small things in every stretch, so it is packed: directions in bytes,
     colours in 16 bits, and corners that share a place stored once */
  const join = l => {
    let n = 0,
      k = 0;
    for (const [g] of l) {
      n += g.attributes.position.count;
      k += (g.index || g.attributes.position).count;
    }
    const P = new Float32Array(n * 3),
      N = new Int8Array(n * 4),
      C = new Uint16Array(n * 4),
      I = n > 65535 ? new Uint32Array(k) : new Uint16Array(k),
      c = new T.Color();
    let a = 0,
      i = 0;
    for (const [g, hex] of l) {
      const { position: p, normal: q } = g.attributes,
        m = p.count;
      P.set(p.array, a * 3);
      c.set(hex);
      for (let v = 0; v < m; v++) {
        for (let d = 0; d < 3; d++) N[(a + v) * 4 + d] = Math.round(q.array[v * 3 + d] * 127);
        C.set([c.r * 65535, c.g * 65535, c.b * 65535, 65535], (a + v) * 4);
      }
      for (let v = 0, e = (g.index || p).count; v < e; v++) I[i++] = a + (g.index ? g.index.array[v] : v);
      a += m;
    }
    const o = new T.BufferGeometry();
    o.setAttribute('position', new T.BufferAttribute(P, 3));
    o.setAttribute('normal', new T.BufferAttribute(N, 4, true));
    o.setAttribute('color', new T.BufferAttribute(C, 4, true));
    o.setIndex(new T.BufferAttribute(I, 1));
    return o;
  };
  const EVERY = 750,
    village = s => {
      const n = Math.round((s - 20 - GOAL) / EVERY),
        c = 20 + GOAL + n * EVERY;
      return c > 200 ? [n, c, Math.abs(s - c)] : [0, 0, 1e9];
    };
  const land = (s, off) => {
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
      const p = at(c),
        W_ = wide(c),
        two = [[], []];
      for (let j = 0; j < 8; j++) {
        const o = ((j - 3.5) / 8) * W_,
          g = cyl(0.55, 0.55, W_ / 8, 'z', 28);
        g.scale(1, 0.13, 1);
        g.rotateY(-p.h);
        g.translate(p.x - Math.sin(p.h) * o, p.y - 0.004, p.z + Math.cos(p.h) * o);
        two[j % 2].push(g);
      }
      two.forEach((l, j) => {
        const m = new T.Mesh(mergeGeometries(l, false), j ? brkM : roadDark);
        m.receiveShadow = true;
        G.add(m);
      });
    }
  }
  function chunk(n) {
    const G = new T.Group(),
      s0 = n * 100,
      N = 25;
    grow((s0 + 110) / DS + 2);
    const w = wide(s0 + 50) / 2,
      hits = (G.userData.solids = []),
      edge = s => wide(s) / 2;
    const rm = new T.Mesh(
      ribbon(at, s0, s0 + 100, s => -edge(s), edge, 0, 0, { size: R === ROUTES.trail ? 4.2 : 1.7, lane: true }),
      roadM,
    );
    rm.receiveShadow = true;
    flat(rm);
    G.add(rm);
    if (!R.city && R !== ROUTES.trail) {
      const l = [],
        mark = (a, wd, from = s0, to = s0 + 100, step = 4) =>
          l.push(ribbon(at, from, to, a - wd / 2, a + wd / 2, 0.012, 0.012, { size: 0.9, step }));
      for (const e of [-1, 1]) mark(e * (w - 0.22), 0.12);
      for (const a of R === ROUTES.highway ? [-w / 3, w / 3] : [0])
        for (let s = Math.ceil(s0 / 9) * 9; s < s0 + 97; s += 9) mark(a, 0.11, s, s + 3, 3);
      const m = new T.Mesh(mergeGeometries(l, false), looks().line);
      m.receiveShadow = true;
      flat(m);
      G.add(m);
    }
    cA.set(R.col[0]);
    cB.set(R.col[1]);
    cC.set(R.col[2]);
    for (const side of [-1, 1]) {
      const Q = [],
        C = [],
        J = [],
        UV = [],
        lap = v => Math.floor(v / 1000) * 1000, // whole pictures away, the same for this whole piece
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
          UV.push((Q[Q.length - 3] - lap(Q[0])) / 5, (Q[Q.length - 1] - lap(Q[2]) + Q[Q.length - 2] * 0.8) / 5);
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
      flat(lm);
      G.add(lm);
    }
    const near = village(s0 + 50),
      cnt = R.tree === 'pine' ? 58 : R.tree === 'round' ? 20 : 46,
      grove = { a: [], b: [] };
    for (let i = 0; i < cnt; i++) {
      const s = s0 + hash(n * 91 + i) * 100,
        side = village(s)[2] < 60 ? 1 : hash(n * 17 + i * 3) > 0.5 ? 1 : -1,
        a = 3.4 + Math.pow(hash(n * 5 + i * 7), 1.7) * (R.tree === 'round' ? 40 : 52),
        p = at(s),
        lim = side * p.k > 0 ? 0.8 / Math.abs(p.k) : 1e9,
        o = Math.min(w + a, lim),
        k = 0.7 + hash(i * 3 + n) * 0.7,
        x = p.x - Math.sin(p.h) * o * side,
        z = p.z + Math.cos(p.h) * o * side;
      grove[hash(i * 11 + n) > 0.8 ? 'b' : 'a'].push([
        x,
        p.y + land(s, side * (w + a)) - 0.15,
        z,
        hash(i) * 6,
        R.tree === 'scrub' ? k * 1.1 : k,
      ]);
      if (R.tree === 'round' && a < R.edge) hits.push(circle(x, z, 0.26 * k, 'a tree', 5));
    }
    const [k1, k2] = { pine: ['pine', 'fig'], round: ['neem', 'fig'], scrub: ['shrub', 'shrub'] }[R.tree];
    plant(G, k1, grove.a);
    plant(G, k2, grove.b);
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
      if (o.isMesh && !o.isInstancedMesh && !o.userData.shared) o.geometry.dispose();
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
    const c = document.createElement('canvas'),
      W = (c.width = w / h > 4 ? 1024 : 512),
      H = (c.height = Math.round((W * h) / w)),
      x = c.getContext('2d'),
      e = Math.max(3, H * 0.035);
    x.fillStyle = bg;
    x.fillRect(0, 0, W, H);
    /* sun and rain have been at it */
    const g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(255,255,255,.10)');
    g.addColorStop(0.6, 'rgba(255,255,255,0)');
    g.addColorStop(1, 'rgba(0,0,0,.16)');
    x.fillStyle = g;
    x.fillRect(0, 0, W, H);
    x.strokeStyle = fg;
    x.lineWidth = e;
    x.strokeRect(e * 1.6, e * 1.6, W - e * 3.2, H - e * 3.2);
    x.fillStyle = fg;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.font = `650 ${H * (sub ? 0.44 : 0.56)}px Archivo,sans-serif`;
    x.fillText(txt, W / 2, H * (sub ? 0.4 : 0.53), W * 0.9);
    if (sub) {
      x.font = `500 ${H * 0.19}px Archivo,sans-serif`;
      x.fillText(sub, W / 2, H * 0.755, W * 0.9);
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
      w = wide(c) / 2,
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
      if (Math.abs(x) < 8) continue;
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
      end ? 'CHAI' : ['DHABA', 'PUNCTURE', 'CHAI', 'COLD DRINKS'][Math.abs(n0) % 4],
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
    G.userData.solids.push(block(p.x + Math.sin(p.h) * (w + 5.4), p.z - Math.cos(p.h) * (w + 5.4), p.h, 3.1, 2, 'the chai stall', 2.7));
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
        const C = 0xf4f4f2,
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
    g.userData = Object.assign(v, {
      name: ['a truck', 'an auto', 'a bus', 'a car', 'another bike'][kind],
      tall: [2.9, 1.8, 3.1, 1.45, 1.1][kind],
    });
    scene.add(g);
    return g;
  };
  /* kinds: 0 lorry, 1 auto, 2 bus, 3 car, 4 scooter */
  const cars = [
      [3, 1],
      [4, -1],
      [1, 1],
      [3, -1],
      [4, 1],
      [2, -1],
      [0, 1],
      [1, -1],
      [3, -1],
      [3, 1],
      [4, 1],
      [0, -1],
    ].map(([k, dir], i) => ({ k, g: vehicle(k, i), s: 0, dir, v: 9, hit: 0 })),
    SPD = [8.5, 8, 9.5, 12, 11];
  let drive = null; // draws the modelled traffic
  const herd = createHerd(world);
  /* swap the simple ones for the modelled ones, in place, and rebuild the street with better parked cars */
  Traffic.load().then(ok => {
    if (!ok) return;
    cars.forEach((c, i) => {
      const kind = ['truck', 'auto', 'bus', i % 3 ? 'hatch' : 'suv', 'scooter'][c.k],
        [half, wd, tall, name] = Traffic.SIZE[kind],
        g = new T.Group(),
        old = c.g;
      if (c.k === 0) {
        const s = board('HORN OK', 1.46, 0.46, '#f2dfa6', '#8c1c13', 'PLEASE');
        s.position.set(-3.3, 2.05, 0);
        s.rotation.y = -Math.PI / 2;
        g.add(s);
      }
      g.userData = {
        half,
        wide: wd,
        tall,
        name,
        kind,
        colour: c.k === 2 ? 0xe9e6dc : Traffic.PAINTS[(i * 7 + 3) % Traffic.PAINTS.length],
      };
      g.position.copy(old.position);
      g.rotation.copy(old.rotation);
      g.visible = old.visible;
      scene.remove(old);
      old.traverse(o => o.isMesh && o.geometry.dispose());
      scene.add(g);
      c.g = g;
    });
    drive = Traffic.fleet(scene, cars);
    if (R.city && b) town?.clear(); // built again, now with parked cars
  });
  const seedCars = () => {
    if (R.city) {
      cars.forEach((c, i) => {
        c.kind = c.g.userData.kind || ['truck', 'auto', 'bus', 'hatch', 'scooter'][c.k];
        c.lane = i % 2 ? 1 : -1;
        c.live = false;
        c.g.visible = false;
        c.wait = 0;
        c.now = c.v = 0;
      });
      return;
    }
    cars.forEach((c, i) => {
      c.g.visible = i < R.traffic;
      c.s = st.s + 110 + i * 105;
      c.v = SPD[c.k] * (R === ROUTES.highway ? 1.55 : R === ROUTES.trail ? 0.7 : 1);
      c.v0 = c.v;
      c.wait = 0;
      c.lane = i % 4 === 2 ? -1 : 1;
    });
  };

  /* what paint, chrome and glass mirror: this sky over this ground */
  function around() {
    const k = [TM.name, wet, skyM.map.uuid, skyM.map.image.width].join(); // the picture may still be on its way
    if (env?.k !== k) {
      const e = new T.Scene(),
        g = new T.Mesh(
          new T.CircleGeometry(60, 24).rotateX(-Math.PI / 2),
          new T.MeshBasicMaterial({ color: scene.fog.color.clone().multiplyScalar(TM.night ? 0.6 : 0.34) }),
        );
      g.position.y = -2;
      const s = new T.Mesh(dome, skyM);
      s.scale.setScalar(0.05);
      e.add(s, g);
      const pm = new T.PMREMGenerator(S.R);
      env?.map.dispose(); // the whole of it, not only its picture
      env = { k, map: pm.fromScene(e, 0, 0.1, 100) };
      pm.dispose();
      g.geometry.dispose();
      g.material.dispose();
    }
    scene.environment = env.map.texture;
    scene.environmentIntensity = TM.env * (wet ? 0.8 : 1);
  }
  S.onReset(() => (env = null));
  /* rain brings its own flat grey sky, whatever the hour */
  const GREY = { dawn: [0x7f868d, 0xb4b4b2, 0xaaaba9], noon: [0x8d959b, 0xc0c4c6, 0xb4b8b9], dusk: [0x6b6a74, 0xa79a92, 0x99908b] };
  function dress() {
    const [top, low, haze] = (wet && GREY[TM.pic]) || [TM.top, TM.low, TM.fog];
    const x = skyC.getContext('2d'),
      g = x.createLinearGradient(0, 0, 0, 256),
      h = c => '#' + new T.Color(c).getHexString();
    g.addColorStop(0, h(top));
    g.addColorStop(0.36, h(top));
    g.addColorStop(0.5, h(low));
    g.addColorStop(1, h(haze));
    x.fillStyle = g;
    x.fillRect(0, 0, 4, 256);
    skyT.needsUpdate = true;
    scene.fog = new T.FogExp2(haze, TM.night ? 0.0052 : R.city ? 0.0034 : 0.0021);
    hemi.color.set((!wet && TM.over) || low);
    hemi.groundColor.set(R.col[1]);
    hemi.intensity = TM.amb;
    sun.color.set(TM.sun);
    sun.intensity = TM.si;
    stars.visible = !!TM.night;
    beam.intensity = TM.night ? 30 : 0;
    ranges.forEach((m, k) => {
      m.material.color
        .set(TM.fog)
        .lerp(new T.Color(TM.top), 0.28 + k * 0.14)
        .multiplyScalar(TM.night ? 0.8 : 1);
      m.position.y = -14 - k * 6;
      m.visible = !R.city; // no hills there
    });
    roadM = R === ROUTES.trail ? looks().track : wet ? looks().road : looks().dry;
    town?.pave(roadM);
    wetness.value = wet && R !== ROUTES.trail ? 1 : 0;
    pond.set(wetness.value > 0);
    night.value = TM.night ? 1.5 : TM === TIMES.dusk ? 0.55 : 0;
    drops.visible = wet;
    if (wet) {
      scene.fog.density *= 1.7;
      sun.intensity *= 0.12;
      hemi.intensity *= 0.9;
    }
    const p = TM.pic && !wet && skyPic(TM.pic);
    skyM.map = p || skyT;
    if (p) {
      /* the picture covers the upper 552 of 1024 rows */
      p.repeat.y = 1024 / 552;
      p.offset.y = -472 / 552;
    }
    skyM.needsUpdate = true;
    {
      /* the same light for everything matte, from the colours of this sky */
      const a = TM.over && !wet ? new T.Color(TM.over) : new T.Color(top).lerp(new T.Color(low), 0.45),
        grey = c => c.lerp(new T.Color().setScalar(c.r * 0.21 + c.g * 0.72 + c.b * 0.07), 0.2),
        b = new T.Color(haze).multiplyScalar(TM.night ? 0.6 : 0.34),
        k = Math.PI * TM.env * (wet ? 0.8 : 1) * 0.72;
      air.above.value.copy(grey(a)).multiplyScalar(k);
      air.below.value.copy(grey(b)).multiplyScalar(k);
      air.low.value.set(low).multiplyScalar(TM.env * 0.9);
      air.high.value.set(top).multiplyScalar(TM.env * 0.9);
    }
    around();
    const asked = TM;
    settled().then(() => {
      if (asked === TM) around();
    });
    /* lamps are far brighter than anything they light: the curve turns that into a warm white */
    const dark = !!(TM.night || TM === TIMES.dusk);
    glowM.color.set(dark ? 0xffcf8a : 0xfff1d2).multiplyScalar(TM.night ? 9 : dark ? 5 : 1);
    street.visible = dark;
    glows.set(TM.night ? 1 : dark ? 0.5 : 0, scene.fog.density);
    if (S.current() === api) S.grade(...tone());
    cold = true;
  }
  /* rain takes the colour out of a day; a night stays a night */
  const tone = () => [wet && !TM.night ? 'rain' : TM === TIMES.night ? 'night' : TM.pic, TM.night ? 1.3 : TM === TIMES.dusk ? 1.12 : 1.05];
  function reset() {
    [...chunks.keys()].forEach(drop);
    pts = [];
    seed = 3 + Object.values(ROUTES).indexOf(R) * 5;
    road = null;
    STALL = 20 + GOAL;
    if (R.city) begin();
    else town?.clear();
    const s0 = road?.start ?? 20;
    Object.assign(st, {
      s: s0,
      d: homeLine(s0),
      line: homeLine(s0),
      vd: 0,
      lean: 0,
      str: 0,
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
      falls: 0,
      down: null,
      missed: 0,
      cool: 0,
    });
    mend();
    stand(s0);
    if (M) {
      M.v = 0;
      M.gear = 1;
      M.dist = 0;
    }
    seedCars();
    dress();
  }
  /* metres right of the middle where you belong: the left half of a two-way street, the left lanes of a divided one */
  function homeLine(s) {
    const one = R.city && at(s) && pts[Math.max(0, Math.round(s / DS))].road?.one;
    return -wide(s) * (one ? 0.17 : 0.24);
  }
  /* ---- the town: where you start, and the line ahead ---- */
  const cityOf = () => (R === ROUTES.delhi ? 'delhi' : 'city');
  /* one city at a time: the other one leaves, with its traffic and its worker */
  function moveIn() {
    if (town && town.city !== cityOf()) {
      town.dispose();
      town = flow = road = dest = null;
      pts = [];
      cars.forEach(c => (c.live = c.g.visible = false));
      grove([]);
    }
    if (!town) {
      town = createTown({ world, glowM, city: cityOf() });
      if (roadM) town.pave(roadM);
    }
    return town;
  }
  const spotOf = ([lon, lat]) => {
    const [x, z] = toWorld(lat, lon, town.net.map);
    return { x, z };
  };
  function begin() {
    moveIn();
    if (!town?.net) return; // the map is still on its way; lay() starts again when it is here
    const city = CITIES[cityOf()];
    if (!known(city, way)) way = city.way;
    const [f, t] = way.split('-'),
      p = here || spotOf(city.from[f].at);
    dest = t === 'free' ? null : { ...town.places[t], name: city.to[t].name, chai: true };
    if (dest) dest.on = dest.road;
    const from = town.net.nearest(p.x, p.z, { reach: 200, fit: r => r.rank < 9 });
    chosen = null;
    if (!lead(from, null)) lead(from, from.h);
    town.follow(from.x, from.z, from.x, from.z);
  }
  /* the line from a place on the roads: to where you want to go, or simply on. want: a turning you asked for */
  function lead(from, heading, want = null) {
    if (!from) return false;
    const { net } = town;
    let legs = dest && net.plan(from, dest.on, heading);
    /* nowhere to turn before the end of the road: then the other way is right after all */
    if (dest && !legs) legs = net.plan(from, dest.on, null);
    const turned = !dest && net.onward(from, heading ?? from.h, 520, want);
    if (want && !turned?.turned) return false;
    legs ||= turned;
    const l = legs && layWay(legs, { step: DS });
    if (!l) return false;
    road = l;
    pts = [];
    path++;
    STALL = dest ? Math.max(l.start + 2, l.length - 4) : 1e6;
    return turned?.turned ? l.start + turned.turned : true;
  }
  /* once in a while: are you still on the line? Somebody who takes another turning gets a new one from there */
  function look(dt, v) {
    if (!town?.net || (ask -= dt) > 0) return;
    ask = 0.25;
    const p = st.p || at(st.s),
      off = Math.abs(st.d) > wide(st.s) / 2 + 2.6,
      away = Math.cos(hd.psi - p.h) < -0.3,
      short = !dest && road && road.length - st.s < 270;
    st.astray = off || away ? (st.astray || 0) + 0.25 : 0;
    if (!short && st.astray < (away && !off ? 1.2 : 0.5)) return;
    if (!short && v < 1.2) return;
    const from = town.net.nearest(hd.x, hd.z, { reach: 16, y: rig.position.y, heading: hd.psi });
    if (!from || (!short && from.d > from.road.w / 2 + 1)) return;
    /* on the line's own road, only over the edge of it: no reason for another */
    if (off && !away && from.road === pts[Math.max(0, Math.round(st.s / DS))]?.road && Math.abs(st.d) < 14 && !short) return;
    if (lead(from, hd.psi)) take();
  }
  /* go on from the same place, on the new line */
  function take() {
    st.astray = 0;
    const q = locate(at, hd.x, hd.z, road.start);
    Object.assign(st, q);
    st.line = clamp(st.d, -wide(st.s) / 2 + 0.9, wide(st.s) / 2 - 0.9);
    if (easy) st.line = homeLine(st.s + 10);
  }
  /* the easy setting without a goal: push the bars to one side and it takes the next turning there */
  function steerTo(dt) {
    if (dest || !easy || !town?.net) return;
    if (chosen && (st.s > chosen.s + 12 || path !== chosen.path)) chosen = null;
    lean_ = Math.abs(st.str) > 0.45 ? lean_ + dt * Math.sign(st.str) : 0;
    if (chosen || Math.abs(lean_) < 0.3) return;
    const side = Math.sign(lean_);
    lean_ = 0;
    const from = town.net.nearest(hd.x, hd.z, { reach: 16, y: rig.position.y, heading: hd.psi }),
      was = [road, pts, path, STALL],
      /* not before there is room to slow down for it */
      s = lead(from, hd.psi, { side, after: Math.max(9, M.v * 0.6 + (M.v * M.v) / 7) });
    if (!s || s - road.start > 170) {
      [road, pts, path, STALL] = was;
      return;
    }
    take();
    chosen = { s, path, side };
  }
  /* upright on the road at s, facing the way the road goes */
  function stand(s) {
    const p = at(s),
      d = homeLine(s);
    st.s = s;
    st.d = st.line = d;
    hd.place(p.x - Math.sin(p.h) * d, p.z + Math.cos(p.h) * d, p.h);
    st.y = undefined;
    st.p = p;
    rig.position.set(hd.x, p.y, hd.z);
    lc.set(0, 0, 0);
  }
  /* whatever a fall broke is whole again */
  function mend() {
    fall.clear();
    st.gone = [];
    st.bent = 0;
    if (b) for (const k of ['mirrors', 'indicators']) if (b.parts[k]) b.parts[k].visible = true;
  }
  /* control is gone: hand the bike and the rider over to the fall */
  function crash(why, q) {
    if (fall.on || !on) return;
    const v = M.v,
      p = at(st.s),
      fx = Math.cos(hd.psi),
      fz = Math.sin(hd.psi),
      floor = (x, z) => p.y + p.g * ((x - p.x) * Math.cos(p.h) + (z - p.z) * Math.sin(p.h));
    const near = solidsNear(st.s, 70);
    for (const c of cars) if (c.g.visible && gapTo(c) < 60 && level(c)) near.push(carBlock(c));
    if (R.wall)
      for (const e of [-1, 1])
        for (let i = -3; i < 9; i++) {
          const a = at(Math.max(0, st.s + i * 6)),
            o = e * (wide(st.s + i * 6) / 2 + R.edge + 0.35);
          near.push(block(a.x - Math.sin(a.h) * o, a.z + Math.cos(a.h) * o, a.h, 3.2, 0.35, R.wall, e * a.k > 0 ? 3 : 0.8));
        }
    st.falls++;
    st.down = { v, why, what: q?.o.kind || '', t: 0, told: false };
    if (q?.o.car) {
      q.o.car.v = 0;
      q.o.car.wait = 1e9;
    }
    rider.pose(b.geo, api.cm);
    rider.root.updateMatrixWorld(true);
    view(true);
    fall.begin({
      rig,
      rider,
      b,
      kg: BIKES[id].spec.kg,
      paint: b.M?.paint?.color?.getHex?.() ?? 0x9a1b1b,
      joints: rider.pose(b.geo, api.cm).joints,
      floor,
      solids: near,
      vel: new T.Vector3(fx * v, 0, fz * v),
      psi: hd.psi,
      lean: hd.lean,
      why,
      strike: q,
    });
    M.v = 0;
    try {
      navigator.vibrate && navigator.vibrate([60, 40, 90]);
    } catch {}
    /* the outside camera starts behind and to the side that has the road, not the wall */
    const sd = st.d > 0 ? -1 : 1;
    lc.set(rig.position.x - fx * 5.2 - fz * 2.4 * sd, rig.position.y + 2.1, rig.position.z - fz * 5.2 + fx * 2.4 * sd);
    hud.crash();
  }
  /* back on your feet, on the road, with what is left of the bike */
  function pick() {
    if (!st.down) return;
    const { broken } = fall.damage();
    fall.end();
    if (broken.some(n => /mirror/.test(n)) && b.parts.mirrors) b.parts.mirrors.visible = false;
    if (broken.some(n => /indicator/.test(n)) && b.parts.indicators) b.parts.indicators.visible = false;
    if (broken.length) st.bent = clamp(st.bent + (hash(st.falls + st.s) > 0.5 ? 0.05 : -0.05), -0.08, 0.08);
    st.gone = [...new Set([...st.gone, ...broken])];
    st.down = null;
    const s = clamp(st.s, 8, R.city || goal ? Math.max(8, STALL - (R.city ? 12 : 30)) : 1e9);
    stand(s);
    cars.forEach((c, i) => {
      if (c.wait > 1e6) c.wait = 0;
      if (R.city) {
        if (gapTo(c) < 24) c.live = c.g.visible = false; // it turns up again somewhere else
        return;
      }
      if (Math.abs(c.s - s) < 24) c.s = s + (c.dir > 0 ? 60 : 130) + i * 18;
      c.v = c.v0;
    });
    M.v = 0;
    M.gear = 1;
    st.f = [0, 0];
    st.fv = [0, 0];
    st.foot = null;
    rider.pose(b.geo, api.cm);
    view();
    A.hit('crank');
    clearTimeout(st.fire);
    st.fire = setTimeout(() => {
      if (on && !snd && !st.down) snd = A.engine(A.MAIN_SOUND[id]);
    }, 480);
  }
  /* everything standing within reach of a stretch of road */
  const gapTo = c => (R.city ? Math.hypot(c.g.position.x - hd.x, c.g.position.z - hd.z) : Math.abs(c.s - st.s));
  /* not on the bridge above, or on the road below it */
  const level = (c, most = 2.5) => !R.city || Math.abs(c.g.position.y - rig.position.y) < most;
  const solidsNear = (s, far = 30) => {
    if (R.city) {
      const by = Math.abs(s - st.s) < 1,
        p = by ? hd : at(s);
      return town.solids(p.x, p.z, far, by ? rig.position.y : p.y);
    }
    const out = [];
    for (let i = Math.floor((s - far) / 100); i <= Math.floor((s + far) / 100); i++) out.push(...(chunks.get(i)?.userData.solids || []));
    return out;
  };
  /* The easy setting looks up the road for you: how fast the next bend and the traffic allow, and what stands in your line */
  function watch(v) {
    const near = [],
      lead = [],
      see = 14 + v * 1.7;
    for (const o of solidsNear(st.s + see / 2, see / 2 + 4)) {
      if (!o.on || o.path !== path) ((o.on = locate(at, o.x, o.z, st.s)), (o.path = path));
      const x = o.on.s - st.s;
      if (x < -4 || x > see) continue;
      const a = o.r === undefined ? Math.atan2(o.s, o.c) - o.on.p.h : 0,
        half = o.r ?? o.hx * Math.abs(Math.sin(a)) + o.hz * Math.abs(Math.cos(a));
      if (Math.abs(o.on.d) - half < wide(o.on.s) / 2) near.push({ d: o.on.d, r: half + 1 });
    }
    for (const c of cars) {
      let across = 0;
      if (!c.g.visible || (R.city && (gapTo(c) > 90 || !level(c, 6)))) continue;
      if (R.city) {
        /* where it is on your line, and whether it comes towards you */
        const q = locate(at, c.g.position.x, c.g.position.z, st.s);
        if (Math.abs(q.d) > wide(q.s) / 2 + 2) continue;
        c.s = q.s;
        c.o = q.d;
        const a = c.h - q.p.h;
        c.dir = Math.cos(a) > 0 ? 1 : -1;
        /* a bus that turns out in front of you takes the whole road */
        across = Math.abs(Math.sin(a));
      }
      const u = c.g.userData,
        straight = Math.sqrt(1 - across * across),
        half = u.half * straight + u.wide * across,
        w = u.wide * straight + u.half * across,
        x = c.s - st.s,
        gap = x - half - 1,
        meet = gap / Math.max(1, v - c.now * c.dir); // seconds until you are beside it
      if (x > 0 && (c.dir > 0 || across > 0.45) && Math.abs(c.o - st.d) < w + 0.6 && !(st.round > 0))
        lead.push({ gap, v: c.dir > 0 ? c.now * straight : 0 });
      /* you meet oncoming traffic on your own side of the road, whatever you were doing */
      else if (Math.abs(x) < half + 3 || (x > 0 && (meet < 5 || (st.round > 0 && gap < 12))))
        near.push({ d: c.o, r: w + 1, side: c.dir < 0 ? -1 : 0 });
    }
    const most = pace(at, st.s, v, { mu: (R === ROUTES.trail ? GRIP.trail : GRIP.road) * (wet ? WET : 1), lead });
    return { near, most: st.round > 0 ? Math.min(most, 2.5) : most };
  }
  const carBlock = c => {
    const q = c.g.userData,
      h = -c.g.rotation.y;
    return Object.assign(block(c.g.position.x, c.g.position.z, h, q.half, q.wide, q.name, q.tall || 1.4), {
      car: c,
      vx: Math.cos(h) * (c.now || 0),
      vz: Math.sin(h) * (c.now || 0),
    });
  };
  function mount() {
    if (b) rig.remove(b.root);
    part();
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
      limbs = gang(Object.values(rider.limb));
    }
    const p = rider.pose(b.geo, api.cm);
    eye.copy(p.eye);
    whole();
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
  /* back to separate pieces, for the garage and the rest */
  const part = () => {
    back?.();
    wheels?.undo();
    one?.undo();
    one = wheels = back = null;
  };
  const whole = () => {
    one = joinBike(b, LOOSE);
    wheels = S.reduce ? null : blurWheels(b);
    back = S.near(rig);
  };
  onChange(k => {
    if (!one || k !== id) return; // its insides were replaced by the detailed ones
    part();
    whole();
    view(fall.on);
  });
  const view = outside => {
    const fp = !chase && !outside;
    for (const k of ['torso', 'chest', 'neck', 'hips']) rider.limb[k].visible = !fp;
    rider.head.visible = !fp;
    one?.seat(fp);
  };
  const UNF = ['front-tyre', 'front-wheel', 'front-disc', 'front-caliper', 'front-mudguard'],
    UNR = ['rear-tyre', 'rear-wheel', 'rear-disc', 'rear-caliper', 'rear-sprocket'],
    LOOSE = [...UNF, ...UNR, 'mirrors', 'indicators'];
  const vq = new T.Vector3(),
    vw = new T.Vector3(),
    go = { v: new T.Vector3(), up: new T.Vector3(0, 1, 0), side: new T.Vector3(), high: 1, wide: 6 };
  let dialT = 0,
    lc = new T.Vector3();
  /* The nearest lamp lights the bike, the rider and what is round them. Halfway between two lamps it is dark enough to
     move the light to the next one without anybody seeing it. */
  function streetlight() {
    const { x, z } = rig.position;
    let a = null,
      da = 1e9,
      db = 1e9;
    for (const G of (R.city && town ? town.chunks : chunks).values())
      for (const l of G.userData.lamps || []) {
        if (l[4] < 1) continue; // the bulbs at the stall
        const d = Math.hypot(l[0] - x, l[2] - z);
        if (d < da) ((db = da), (da = d), (a = l));
        else if (d < db) db = d;
      }
    const tea = R.city && town && Object.values(town.places).find(p => Math.hypot(p.x - x, p.z - z) < 30);
    if (tea) {
      street.position.set(tea.x - Math.sin(tea.h) * 2, 2.5, tea.z + Math.cos(tea.h) * 2);
      street.intensity = TM.night ? 26 : 14;
    } else if (a) {
      street.position.set(a[0], a[1] - 0.3, a[2]);
      street.intensity = (TM.night ? 46 : 16) * clamp((db - da) / 9, 0, 1);
    } else street.intensity = 0;
  }
  /* the parts of the world that move or have to be built, whoever is in control */
  const facing = new T.Vector3(),
    spot = new T.Vector3();
  function strip(dt, v) {
    const n = Math.floor(st.s / 100),
      far = R.city ? Math.min(TM.night ? 4 : 9, quality.get('far')) : TM.night ? 4 : quality.get('far') + 3;
    let made = 0;
    for (let i = Math.max(0, n - 1); i <= n + far; i++)
      if (!chunks.has(i) && (made < 1 || chunks.size < 3 || i <= n + 1)) {
        chunk(i);
        made++;
      }
    for (const k of [...chunks.keys()]) if (k < n - 1 || k > n + far + 1) drop(k);
    if (made && cold) {
      cold = false;
      S.prepare();
    }
    /* trees this far off can still throw shade here; a low sun reaches further */
    const reach = st.s + (TM.el < 0.3 ? 135 : 60),
      close = k => k * 100 < reach;
    chunks.forEach((g, k) => g.userData.near?.(k === n || (st.s % 100 > 55 ? k === n + 1 : k === n - 1), !close(k)));
    herd(chunks, close);
    cars.forEach((c, i) => {
      if (!c.g.visible) return;
      const W_ = wide(c.s);
      /* nobody drives into you from behind: they slow down, and stop behind a fallen bike */
      const gap = (st.s - c.s) * c.dir,
        same = Math.abs((c.o ?? 0) - st.d) < 1.7,
        yours = v * Math.cos(hd.psi - at(st.s).h) * c.dir,
        want = c.wait > 1e6 ? 0 : same && gap > 0 && gap < 9 + c.v * 1.6 ? clamp(yours * 0.95 + (gap - 8) * 0.4, 0, c.v0) : c.v0;
      c.v += clamp(want - c.v, -9 * dt, 2.2 * dt);
      c.now = c.v;
      c.s += c.now * c.dir * dt;
      if (c.s < st.s - 70 || c.s > st.s + 760) {
        c.s = c.dir > 0 ? (v > c.v ? st.s + 430 + hash(i + st.s) * 260 : st.s - 60) : st.s + 520 + hash(i * 3 + st.s) * 200;
        if (c.dir > 0 && c.s < st.s) c.s = st.s + 380 + hash(i + st.s) * 200;
      }
      c.s = Math.max(4, c.s);
      const q = at(c.s),
        o = -W_ * 0.25 * c.dir;
      c.o = o;
      c.g.position.set(q.x - Math.sin(q.h) * o, q.y, q.z + Math.cos(q.h) * o);
      c.g.rotation.set(0, -q.h + (c.dir < 0 ? Math.PI : 0), 0);
      if (on && c.dir < 0 && c.s - st.s < 45 && c.s > st.s && st.d > 0.2 && !c.horn) {
        c.horn = 3;
        A.hit('horn');
      }
      c.horn = Math.max(0, (c.horn || 0) - dt);
    });
  }
  /* the town: squares round you, and its own traffic */
  const grove = createGrove(world);
  let first = true;
  function streets(dt, v) {
    if (!town?.net) return;
    const c = Math.cos(hd.psi),
      z = Math.sin(hd.psi),
      ahead = Math.min(120, 30 + v * 5);
    if (town.follow(hd.x, hd.z, hd.x + c * ahead, hd.z + z * ahead) || first) grove(town.shown());
    flow ??= createTraffic(town.net);
    flow.step(dt, cars, { x: hd.x, z: hd.z, y: rig.position.y, h: hd.psi, v, w: wide(st.s), first });
    first = false;
  }
  function surroundings(dt, v) {
    if (R.city) streets(dt, v);
    else strip(dt, v);
    sky.position.copy(camera.position);
    stars.position.copy(camera.position);
    ranges.forEach(m => {
      m.position.x = camera.position.x;
      m.position.z = camera.position.z;
      m.position.y = camera.position.y - 34;
    });
    now.value += dt;
    /* aim the shadow a little ahead, in whole steps of its own grid, or its edges would crawl */
    const g = (REACH * 2) / MAP,
      fx = rig.position.x + Math.cos(hd.psi) * REACH * 0.55,
      fz = rig.position.z + Math.sin(hd.psi) * REACH * 0.55;
    sun.target.position.set(Math.round(fx / g) * g, Math.round(rig.position.y), Math.round(fz / g) * g);
    drive?.(camera, R.city ? town?.parked() : null);
    if (street.visible) streetlight();
    rig.updateMatrixWorld();
    glows.gather(R.city && town ? town.chunks : chunks, cars, chase || fall.on ? rig : null);
    const { x, y, z } = rig.position;
    under.gather(cars, fall.on ? null : [x, y, z, -hd.psi, BIKES[id].spec.wb / 2000]);
    limbs?.();
    sun.position
      .copy(sun.target.position)
      .add(vw.set(Math.cos(TM.az) * Math.cos(TM.el), Math.sin(TM.el), Math.sin(TM.az) * Math.cos(TM.el)).multiplyScalar(95));
    if (pond.on) {
      const q = at(st.s);
      pond.update(camera, spot.set(q.x, q.y, q.z), facing.set(-Math.cos(q.h) * q.g, 1, -Math.sin(q.h) * q.g).normalize());
    }
  }
  const api = {
    scene,
    camera,
    cars,
    at,
    get stall() {
      return STALL;
    },
    get w() {
      return wide(st.s);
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
    /* the road mirrors the street */
    get mirror() {
      return pond.on;
    },
    get manual() {
      return manual;
    },
    get easy() {
      return easy;
    },
    get road() {
      return hd;
    },
    fall,
    crash,
    pick,
    solidsNear,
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
      if (o.here !== undefined) here = o.here;
      if (o.route || ((o.way || o.here !== undefined) && R.city)) {
        if (o.route) R = ROUTES[o.route];
        if (b) reset();
        if (R.city && !town?.net) S.prepare(); // the map has to come first
      }
      if (o.time) {
        TM = TIMES[o.time];
        if (b) {
          dress();
          if (!R.city) [...chunks.keys()].forEach(drop);
        }
      }
      if (o.wet !== undefined && o.wet !== wet) {
        wet = o.wet;
        if (b) {
          dress();
          if (!R.city) [...chunks.keys()].forEach(drop);
        }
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
      if (o.easy !== undefined) easy = o.easy;
      if (o.manual !== undefined) {
        manual = o.manual;
        if (M) M.auto = !manual;
      }
    },
    gear(d) {
      M && M.change(d);
    },
    /* quiet: for the speed test, which nobody asked to hear */
    start(quiet) {
      on = true;
      if (quiet) return;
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
      if (fall.on) {
        st.down = null;
        fall.end();
        rider.pose(b.geo, api.cm);
        view();
        stand(st.s);
      }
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
    /* put the bike somewhere else on the road, upright and in its lane */
    place: stand,
    get town() {
      return town;
    },
    get line() {
      return road;
    },
    get dest() {
      return dest;
    },
    /* stand somewhere else in town, on the road nearest to there */
    land(p) {
      const to = town?.net?.nearest(p.x, p.z, { reach: 120 });
      if (!to) return;
      const was = dest;
      chosen = null;
      if (!lead(to, null)) {
        dest = null;
        lead(to, to.h);
        dest = was;
      }
      stand(road.start);
      if (M) M.v = 0;
      st.astray = 0;
      cars.forEach(c => (c.live = c.g.visible = false));
      first = true;
      S.prepare();
    },
    /* ride to a place on the map from where you are, or nowhere in particular */
    goTo(p, name = 'your pin') {
      if (!town?.net) return false;
      const to = p && town.net.nearest(p.x, p.z, { reach: 120 }),
        from = town.net.nearest(hd.x, hd.z, { reach: 40, y: st.y || 0, heading: hd.psi });
      if (p && !to) return false;
      dest = to ? { x: to.x, z: to.z, on: to, name } : null;
      chosen = null;
      if (!lead(from, hd.psi) && !lead(from, null)) return false;
      take();
      return true;
    },
    /* let go of everything: the page lost the finger or the key that was holding it */
    release() {
      for (const k in keys) keys[k] = 0;
      inp.thr = inp.brk = inp.str = 0;
    },
    /* how the world rushes past, for the blur; nothing while you stand or fall */
    motion() {
      const v = M?.v || 0;
      if (!on || fall.on || v < 4) return null;
      const h = at(st.s).h;
      go.v.set(Math.cos(hd.psi) * v, 0, Math.sin(hd.psi) * v);
      go.side.set(-Math.sin(h), 0, Math.cos(h));
      go.high = Math.max(0.6, camera.position.y - rig.position.y);
      go.wide = R.city ? wide(st.s) / 2 + 4 : wide(st.s) / 2 + 6;
      return go;
    },
    relit: around,
    /* builds the road ahead, a stretch at a time, and waits a moment for its pictures, or the trees would stand bare */
    async lay(pause, left) {
      cold = false;
      if (R.city) {
        const mine = moveIn(),
          first = !mine.net;
        await Promise.all([mine.load(pause), Traffic.load()]);
        if (left() || mine !== town) return;
        if (first || !road) reset();
        const until = performance.now() + 20000;
        while (!left() && performance.now() < until) {
          town.follow(hd.x, hd.z, hd.x, hd.z, true);
          if (town.settled(hd.x, hd.z)) break;
          await new Promise(r => setTimeout(r, 12));
        }
        if (left()) return;
        surroundings(0, 0);
      }
      for (let n = -1; !R.city && n !== chunks.size && !left();) {
        n = chunks.size;
        surroundings(0, 0);
        await pause();
      }
      await Promise.race([settled(), new Promise(r => setTimeout(r, 4000))]);
    },
    enter() {
      S.twoLayers(scene, camera);
      mount();
      S.grade(...tone());
      if (!roadM) reset();
      addEventListener('keydown', kd);
      addEventListener('keyup', ku);
    },
    leave() {
      api.stop();
      mend();
      removeEventListener('keydown', kd);
      removeEventListener('keyup', ku);
      pond.rest();
      if (b) {
        b.setSteer(0);
        part();
        rig.remove(b.root);
        for (const k of [...UNF, ...UNR]) b.parts[k] && b.parts[k].position.set(0, 0, 0);
        showing('ride', null);
      }
    },
    resize() {
      camera.fov = camera.aspect < 0.8 ? 84 : 74;
    },
    update(dt) {
      if (fall.on) {
        /* slow for a moment, so you see it happen */
        const D = st.down;
        D.t += dt;
        const slow = S.reduce ? 1 : D.t < 0.7 ? 0.3 : Math.min(1, 0.3 + (D.t - 0.7) * 1.1),
          over = fall.update(dt * slow);
        if (snd) {
          snd.set(Math.max(BIKES[id].spec.idle, M.rpm * Math.max(0.3, 1 - D.t * 1.4)), 0, 0.8);
          if (D.t > 0.9) {
            snd.stop(0.25);
            snd = null;
          }
        }
        wind?.set(0, 0);
        const m = fall.mid;
        camera.position.lerp(vw.copy(lc).lerp(vq.copy(m).setY(m.y + 1.5), 0.12), D.t < 0.05 ? 1 : Math.min(1, dt * 3));
        /* keep up with a long slide, but never closer than you would stand */
        vq.copy(lc).sub(m).setY(0);
        const far = vq.length();
        if (far > 6.5) {
          vq.multiplyScalar(6.5 / far);
          lc.lerp(vw.set(m.x + vq.x, m.y + 1.6, m.z + vq.z), Math.min(1, dt * 2.6));
        }
        camera.lookAt(m.x, m.y + 0.1, m.z);
        Object.assign(st, locate(at, m.x, m.z, st.s));
        if (over && !D.told) {
          D.told = true;
          hud.down({ ...D, kmh: D.v * 3.6, ...fall.damage() });
        }
        surroundings(dt * slow, 0);
        return;
      }
      const kT = keys.arrowup || keys.w ? 1 : 0,
        kB = keys.arrowdown || keys.s || keys[' '] ? 1 : 0,
        kS = (keys.arrowright || keys.d ? 1 : 0) - (keys.arrowleft || keys.a ? 1 : 0);
      let T_ = on && !st.done ? Math.max(kT, inp.thr) : 0,
        B_ = st.done ? 0.8 : on ? Math.max(kB, inp.brk) : 0;
      const ahead = easy && on && !st.done ? watch(M.v) : null;
      if (ahead) {
        /* it waits for you and you wait for it: after four seconds with the throttle open you creep round */
        st.held = T_ > 0.3 && M.v < 0.5 ? (st.held || 0) + dt : 0;
        st.round = st.held > 4 ? 6 : Math.max(0, (st.round || 0) - dt);
        T_ = Math.min(T_, clamp((ahead.most - M.v) * 0.4, 0, 1));
        B_ = Math.max(B_, clamp((M.v - ahead.most) * 0.45 - 0.05, 0, 0.85));
      }
      const S_ = clamp(kS + inp.str, -1, 1);
      st.thr += (T_ - st.thr) * Math.min(1, dt * 5);
      st.brk += (B_ - st.brk) * Math.min(1, dt * 7);
      /* a key is all or nothing, so holding it leans you further bit by bit; a finger on the pad is followed at once */
      const rate = !kS && inp.str ? 7 : !S_ || S_ * st.str < 0 ? 4.2 : 1.25;
      st.str += clamp(S_ - st.str, -rate * dt, rate * dt);
      let p = at(st.s);
      const W_ = wide(st.s),
        ground = R.city && town?.net ? town.net.edge(hd.x, hd.z, rig.position.y) : null,
        offr = ground ? ground.e > 0 : Math.abs(st.d) > W_ / 2,
        mu = (offr ? (R.city ? GRIP.kerb : GRIP.verge) : R === ROUTES.trail ? GRIP.trail : GRIP.road) * (wet ? WET : 1),
        head = Math.atan2(Math.sin(hd.psi - p.h), Math.cos(hd.psi - p.h)),
        free = easy ? 1 : hd.left();
      M.step(dt, st.thr, st.brk * 0.95, p.g * Math.cos(head), mu * free, offr ? (R.city ? 0.02 : 0.07) : R.rough * 0.02);
      let v = M.v;
      st.abs = st.brk > 0.8 && v > 4 && mu * free < 0.85;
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
      /* you steer. Only the easy setting knows where the road goes */
      const bend = Math.sign(st.str) * Math.pow(Math.abs(st.str), 1.35);
      if (easy) {
        const lim = W_ / 2 - 0.9;
        st.line = clamp(st.line + st.str * Math.min(4.6, v * 0.3) * dt, -lim, lim);
        const line = ahead ? clearLine(st.line, st.d, lim, ahead.near) : st.line;
        hd.step(dt, { v, mu, guide: follow(at(st.s + 1 + v * 0.22), line, st.d, hd.psi, v) });
      } else {
        hd.step(dt, { v, mu, steer: bend + st.bent * 0.12, acc: M.acc });
        /* no traction control: full throttle while leaned over on a loose road and the back steps out */
        if (!TRACTION.has(id) && mu < 0.66 && st.thr > 0.85 && Math.abs(hd.lean) > 0.24 && M.gear < 3) hd.slide += dt * 1.5;
      }
      Object.assign(st, locate(at, hd.x, hd.z, st.s));
      p = st.p;
      if (R.city && on) {
        steerTo(dt);
        look(dt, v);
        p = st.p;
      }
      st.lean = hd.lean;
      st.grip = Math.min(1.2, hd.use);
      st.maxLean = Math.max(st.maxLean, Math.abs(st.lean));
      st.cool = Math.max(0, st.cool - dt);
      if (on && hd.scrape && st.cool <= 0) {
        st.cool = 0.4;
        st.jolt += 0.35;
        A.hit('gear');
        hud.say('Footpeg down. That is as far as it leans');
      }
      if (on && hd.down) crash(hd.down);
      /* what is in the way */
      if (!fall.on && v > 0.05) {
        const list = solidsNear(st.s, 6);
        for (const c of cars) if (c.g.visible && gapTo(c) < 14 && level(c)) list.push(carBlock(c));
        let q = strike(list, hd, v);
        const lim = R.city ? 1e9 : wide(st.s) / 2 + R.edge; // in town you may ride anywhere there is room
        if (!q && Math.abs(st.d) > lim) {
          const e = Math.sign(st.d),
            nx = Math.sin(p.h) * e,
            nz = -Math.cos(p.h) * e;
          q = {
            nx,
            nz,
            depth: Math.abs(st.d) - lim,
            closing: R.wall ? -v * (Math.cos(hd.psi) * nx + Math.sin(hd.psi) * nz) : 0.4,
            front: true,
            o: { kind: R.wall || '' },
          };
        }
        if (q) {
          hd.x += q.nx * q.depth;
          hd.z += q.nz * q.depth;
          if (on && q.closing > HURT.down * (easy ? 1.5 : 1)) crash('hit', q);
          else if (q.closing > 0.15) {
            /* glance off: lose the speed that went into it and turn along it */
            const fx = Math.cos(hd.psi),
              fz = Math.sin(hd.psi),
              n = fx * q.nx + fz * q.nz,
              tx = fx - q.nx * n * 1.08,
              tz = fz - q.nz * n * 1.08,
              turn = Math.atan2(fx * tz - fz * tx, fx * tx + fz * tz);
            M.v = Math.max(0, v - q.closing * Math.abs(n) * 0.95);
            if (q.front) hd.knock(q.closing * 0.28 * Math.sign(fx * q.nz - fz * q.nx || 1), turn * 0.6);
            if (st.cool <= 0 && q.closing > 0.5) {
              st.cool = 0.5;
              st.jolt += Math.min(1.6, q.closing * 0.6);
              on && A.hit('thud');
              if (q.o.car) {
                st.hits++;
                hud.say('Too close. Leave more room when you pass');
              }
            }
            v = M.v;
          }
        }
      }
      if (fall.on) return;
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
          z = surf(st.s + o * Math.cos(head), st.d),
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
      const gy = surf(st.s, st.d),
        yaw = hd.psi,
        step = ground?.road && kerbed(ground.road) && ground.e < 2.4 ? 0.14 * clamp(ground.e / 0.3, 0, 1) : 0; // up on the footpath
      /* in town the height is that of the road under you, not of the line you were given */
      const floor = !ground ? p.y : ground.e < 1.5 ? ground.y : 0;
      st.y = st.y === undefined || !R.city || Math.abs(floor - st.y) > 9 ? floor : st.y + (floor - st.y) * Math.min(1, dt * 16);
      rig.position.set(hd.x, st.y + gy * 0.5 + step, hd.z);
      rig.rotation.set(0, 0, 0);
      rig.rotateY(-yaw);
      rig.rotateZ(Math.atan(p.g) * Math.cos(head));
      rig.rotateX(st.lean);
      /* a foot goes down when you stop */
      const foot = v < 0.7 && on;
      if (foot !== st.foot) {
        st.foot = foot;
        rider.pose(b.geo, api.cm, foot ? { down: 1 } : {});
      }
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
      wheels?.set(clamp((v - 4) / 6, 0, 1));
      b.setSteer(clamp(-Math.atan(hd.k * 2 * wb) - hd.leanV * 0.02 + st.bent, -0.5, 0.5));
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
          const cx = camera.position.x + q[0] * Math.cos(yaw) - q[2] * Math.sin(yaw),
            cz = camera.position.z + q[0] * Math.sin(yaw) + q[2] * Math.cos(yaw),
            y = camera.position.y + q[1] - 2.5;
          rp.set([cx, y, cz, cx + Math.cos(yaw) * v * 0.018, y + 0.34, cz + Math.sin(yaw) * v * 0.018], i * 6);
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
      if (on && (R.city ? dest : goal) && !st.done) {
        const to = STALL - st.s,
          near = R.city ? Math.hypot(hd.x - dest.on.x, hd.z - dest.on.z) : Math.abs(to);
        if (R.city && !dest.chai) {
          /* somewhere you picked on the map: say so, and ride on */
          if (near < 14) {
            hud.arrived(dest.name);
            dest = null;
            chosen = null;
            if (lead(town.net.nearest(hd.x, hd.z, { reach: 16, y: st.y, heading: hd.psi }), hd.psi)) take();
          }
        } else if (easy ? to <= 5 + (v * v) / 13 && near < 30 : near < 13 && v < 0.6 && st.time > 3)
          /* nobody brakes for you: stop within reach of the stall */
          st.done = true;
        else if (to < -26 && !st.missed) {
          st.missed = 1;
          hud.say('You rode past it. Turn round');
        } else if (to > 0) st.missed = 0;
      }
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
          (clamp(Math.atan2(Math.sin(a.h - yaw), Math.cos(a.h - yaw)) * 0.5 + hd.k * v * 0.5, -0.65, 0.65) *
            (Math.abs(head) > 1.6 ? 0 : 1) -
            st.head) *
          Math.min(1, dt * 3);
        camera.quaternion.copy(rig.quaternion);
        camera.rotateX(-st.lean * 0.45 * 1);
        camera.rotateY(-Math.PI / 2 - st.head);
        camera.rotateX(
          /* upright phone: look up the road, clear of the buttons above and the pads below */
          (camera.aspect < 0.8 ? -0.25 : -0.4) - clamp(st.f[0] - st.f[1], -0.1, 0.1) * 0.35,
        );
        camera.rotateZ(st.lean * -0.0);
      } else {
        vq.set(-4.1, 1.75, 0.0);
        vw.set(
          rig.position.x - Math.cos(yaw) * 4.3 - Math.sin(yaw) * 0.5,
          rig.position.y + 1.65,
          rig.position.z - Math.sin(yaw) * 4.3 + Math.cos(yaw) * 0.5,
        );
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
      surroundings(dt, v);
      if (snd) snd.set(M.rpm + (M.cut ? -200 : 0), M.cut ? 0 : st.thr, 0.95);
      if (wind) wind.set(v, offr ? 0.9 : R.rough);
      if (R.city && road) {
        const e = road.turns.find(q => q.s > st.s - 4),
          sign = chosen ? { s: chosen.s, side: chosen.side } : e;
        hud.way(
          hd.x,
          hd.z,
          hd.psi,
          (dest || chosen) && sign && sign.s - st.s < 400 ? { m: Math.max(0, sign.s - st.s), side: sign.side, name: sign.name } : null,
          ground?.road?.name || '',
          road,
          st.s,
        );
      }
      hud.goal(R.city ? (dest ? Math.max(0, STALL - st.s) : -1) : goal ? Math.max(0, STALL - st.s) : -1, dest?.name);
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
      if (st.down && st.down.told && (k === 'enter' || k === 'r')) hud.up();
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
