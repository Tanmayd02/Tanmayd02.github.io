/* The three bikes, built part by part from published dimensions. No scans, no badges.
   Metres; +x forward, +y up, +z the rider's right. x = 0 is halfway between the axles. */
import * as T from 'three';
import { disposeObject } from '../../core/assets.js';
import { GEO, FAM } from './geometry.js';
import { flake, FINISH, ZONES } from './paint.js';
import {
  V,
  lerp,
  clamp,
  cyl,
  box,
  ball,
  lathe,
  ring,
  tube,
  rod,
  poly,
  blob,
  rr,
  circ,
  ext,
  gear,
  helix,
  loft,
  guard,
  tyre,
  place,
  fuse,
  joint,
} from './kit.js';

const PI = Math.PI,
  D = PI / 180;
/* tank sections written the way you measure them off a photo: x, top, bottom, half width, corner */
const mkT = rows =>
  rows.map(([x, a, b, w, p]) => {
    const y = b + (a - b) * 0.46;
    return [x, y, w, a - y, y - b, p];
  });
/* a panel with a properly rounded edge instead of a flat plate */
const pillow = (s, d, b, seg = 5) => {
  const g = new T.ExtrudeGeometry(s, {
    depth: Math.max(0.0005, d - 2 * b),
    bevelEnabled: true,
    bevelSize: b,
    bevelOffset: -b,
    bevelThickness: b,
    bevelSegments: seg,
    curveSegments: 16,
  });
  return g.translate(0, 0, -(d - 2 * b) / 2);
};
const TK = {
  cb: mkT([
    [0.352, 0.88, 0.85, 0.012, 0.8],
    [0.345, 0.93, 0.812, 0.055, 0.72],
    [0.318, 0.972, 0.788, 0.092, 0.66],
    [0.24, 1.0, 0.776, 0.122, 0.62],
    [0.14, 1.002, 0.774, 0.134, 0.6],
    [0.03, 0.98, 0.774, 0.13, 0.62],
    [-0.06, 0.942, 0.775, 0.11, 0.66],
    [-0.13, 0.9, 0.778, 0.088, 0.7],
    [-0.172, 0.872, 0.784, 0.066, 0.74],
    [-0.18, 0.85, 0.8, 0.014, 0.8],
  ]),
  me: mkT([
    [0.322, 0.865, 0.835, 0.012, 0.85],
    [0.314, 0.925, 0.782, 0.058, 0.8],
    [0.284, 0.962, 0.748, 0.1, 0.76],
    [0.21, 0.984, 0.733, 0.134, 0.74],
    [0.12, 0.982, 0.729, 0.148, 0.74],
    [0.02, 0.954, 0.729, 0.142, 0.76],
    [-0.07, 0.908, 0.73, 0.116, 0.8],
    [-0.135, 0.862, 0.732, 0.086, 0.82],
    [-0.172, 0.828, 0.738, 0.06, 0.84],
    [-0.182, 0.8, 0.76, 0.014, 0.9],
  ]),
  sc: mkT([
    [0.372, 0.905, 0.875, 0.012, 0.8],
    [0.362, 0.955, 0.838, 0.06, 0.72],
    [0.31, 0.998, 0.806, 0.1, 0.62],
    [0.22, 1.022, 0.79, 0.126, 0.56],
    [0.12, 1.014, 0.786, 0.13, 0.56],
    [0.03, 0.982, 0.786, 0.108, 0.64],
    [-0.05, 0.94, 0.79, 0.086, 0.72],
    [-0.105, 0.908, 0.8, 0.064, 0.8],
    [-0.115, 0.87, 0.84, 0.014, 0.85],
  ]),
};
/* engine family, and what hangs on the outside. Bikes that share a platform share its engine and frame, as they do in the factory. */
const T_CB = [
  [0.392, 0.862, 0.02, 0.014, 0.014, 0.9],
  [0.38, 0.872, 0.078, 0.048, 0.046, 0.85],
  [0.33, 0.888, 0.118, 0.076, 0.072, 0.8],
  [0.24, 0.902, 0.137, 0.092, 0.092, 0.76],
  [0.12, 0.905, 0.138, 0.096, 0.102, 0.74],
  [0.02, 0.895, 0.118, 0.082, 0.095, 0.78],
  [-0.06, 0.872, 0.09, 0.062, 0.075, 0.85],
  [-0.115, 0.845, 0.066, 0.036, 0.045, 0.9],
  [-0.125, 0.84, 0.02, 0.012, 0.014, 0.9],
];
const T_CL = [
  [0.372, 0.872, 0.02, 0.012, 0.014, 0.9],
  [0.36, 0.878, 0.07, 0.046, 0.046, 0.9],
  [0.3, 0.892, 0.112, 0.078, 0.076, 0.9],
  [0.18, 0.9, 0.136, 0.094, 0.1, 0.88],
  [0.05, 0.892, 0.134, 0.09, 0.104, 0.88],
  [-0.05, 0.872, 0.108, 0.07, 0.086, 0.9],
  [-0.12, 0.845, 0.07, 0.04, 0.05, 0.92],
  [-0.132, 0.84, 0.02, 0.012, 0.014, 0.9],
];
const T_HU = [
  [0.358, 0.862, 0.02, 0.012, 0.014, 0.85],
  [0.346, 0.868, 0.078, 0.044, 0.044, 0.8],
  [0.28, 0.882, 0.12, 0.074, 0.076, 0.74],
  [0.18, 0.888, 0.136, 0.086, 0.1, 0.7],
  [0.07, 0.882, 0.122, 0.08, 0.102, 0.74],
  [-0.03, 0.862, 0.09, 0.06, 0.08, 0.8],
  [-0.105, 0.835, 0.064, 0.034, 0.044, 0.88],
  [-0.116, 0.83, 0.02, 0.01, 0.012, 0.9],
];
const T_SP = [
  [0.372, 0.88, 0.02, 0.014, 0.014, 0.8],
  [0.36, 0.886, 0.088, 0.05, 0.046, 0.72],
  [0.3, 0.9, 0.13, 0.078, 0.08, 0.66],
  [0.21, 0.908, 0.143, 0.09, 0.104, 0.62],
  [0.12, 0.902, 0.13, 0.086, 0.108, 0.64],
  [0.03, 0.886, 0.098, 0.07, 0.092, 0.72],
  [-0.05, 0.864, 0.078, 0.05, 0.066, 0.8],
  [-0.1, 0.846, 0.06, 0.03, 0.034, 0.85],
  [-0.11, 0.842, 0.02, 0.01, 0.012, 0.85],
];
for (const K of [T_CB, T_CL, T_HU, T_SP])
  K.forEach((q, i) => {
    if (i > 0 && i < K.length - 1) {
      q[4] += 0.03;
      q[2] *= 1.04;
    }
  });
const STYLE = {
  cb350rs: { wheel: 'y7', gaiter: 1, sump: 1 },
  meteor350: { wheel: 'pair', fm: 1, rm: 1 },
  scrambler400x: { wheel: 'ten', knob: 1, brace: 1, cage: 1, hands: 1, sump: 1 },
  hness: { wheel: 'y7', fm: 1, rm: 0, fmat: 'chrome', trim: 'band', tank: T_CB, sil: [-0.93, 0.3, 0.185], bright: 1, seat: 'step' },
  classic350: {
    wheel: 'wire',
    fm: 1,
    rm: 1,
    tank: T_CL,
    trim: 'line',
    sil: [-0.95, 0.285, 0.185],
    bright: 1,
    seat: 'saddle',
    hood: 1,
    up: 0.04,
    bar: 'cb',
  },
  bullet350: {
    wheel: 'wire',
    fm: 1,
    rm: 1,
    tank: T_CL,
    trim: 'line',
    sil: [-0.95, 0.285, 0.185],
    bright: 1,
    seat: 'bench',
    hood: 1,
    up: 0.04,
    bar: 'me',
  },
  hunter350: { wheel: 'ten', fm: 0, rm: 0, tank: T_HU, trim: 'block', sil: [-0.78, 0.36, 0.18], seat: 'scoop', up: 0.03, bar: 'cb' },
  speed400: { wheel: 'ten', tank: T_SP, trim: 'block', sil: [-0.74, 0.43, 0.185], seat: 'sport', bar: 'cb', ends: 1 },
};
export const PAINT = {
  cb350rs: 0x9d0a14,
  meteor350: 0x65655f,
  scrambler400x: 0x4b4d2c,
  hness: 0x163a63,
  classic350: 0x1d3a2b,
  bullet350: 0x0f1012,
  hunter350: 0x1c4f9c,
  speed400: 0xc79206,
};

function materials(id0) {
  const X = STYLE[id0],
    id = { cb: 'cb350rs', me: 'meteor350', sc: 'scrambler400x' }[FAM[id0]],
    P0 = PAINT[id0];
  const S = (color, roughness, metalness, o = {}) => new T.MeshStandardMaterial({ color, roughness, metalness, ...o });
  const matt = id0 === 'scrambler400x';
  const m = {
    paint: new T.MeshPhysicalMaterial({
      color: P0,
      roughness: matt ? 0.52 : 0.34,
      metalness: matt ? 0.25 : 0.55,
      clearcoat: matt ? 0.15 : 1,
      clearcoatRoughness: matt ? 0.5 : 0.05,
    }),
    accent: new T.MeshPhysicalMaterial({
      color: { scrambler400x: 0xe9e6dc, hunter350: 0xe4e2da, hness: 0xb9bec4, speed400: 0x111214 }[id0] ?? 0x141416,
      roughness: matt ? 0.5 : 0.3,
      metalness: 0.1,
      clearcoat: matt ? 0.2 : 0.8,
      clearcoatRoughness: 0.2,
    }),
    pin: S({ bullet350: 0xc9a24a, classic350: 0xcfae62 }[id0] ?? 0xe0e0de, 0.4, 0.3),
    black: new T.MeshPhysicalMaterial({ color: 0x17181a, roughness: 0.5, metalness: 0.1, clearcoat: 0.35, clearcoatRoughness: 0.3 }),
    satin: S(0x202124, 0.55, 0.3),
    plastic: S(0x18191b, 0.82, 0),
    rubber: S(0x161718, 0.86, 0),
    engine: S(id === 'scrambler400x' ? 0x34363a : 0x2b2d30, 0.42, 0.55),
    cover: S(id === 'scrambler400x' ? 0x9a9c9f : id === 'meteor350' ? 0x2c2e31 : 0x303236, 0.3, 0.7),
    fin: S(id === 'cb350rs' ? 0x3a3c3f : 0x303235, 0.38, 0.75),
    alu: S(0xb9bcc0, 0.34, 0.92),
    steel: S(0x8f9397, 0.3, 0.95),
    chrome: S(0xe9ebee, 0.08, 1),
    dark: S(0x4a4d51, 0.35, 0.9),
    brass: S(0xb08d4a, 0.32, 0.9),
    gold: S(0xa9812e, 0.3, 0.9),
    disc: S(0xc6c9cc, 0.26, 1),
    seat: S({ scrambler400x: 0x4d3222, classic350: 0x3f2718 }[id0] ?? 0x18181a, 0.72, 0.02),
    stitch: S(id === 'scrambler400x' ? 0x2a1b12 : 0x0d0d0e, 0.8, 0),
    foam: S(0xd8b45a, 0.95, 0),
    paper: S(0xe6dcc0, 0.95, 0),
    glass: new T.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.04,
      metalness: 0,
      transparent: true,
      opacity: 0.22,
      clearcoat: 1,
      depthWrite: false,
    }),
    mirror: S(0xf2f6f8, 0.02, 1),
    lamp: S(0xffffff, 0.3, 0, { emissive: 0xfff4de, emissiveIntensity: 0.35 }),
    drl: S(0xffffff, 0.3, 0, { emissive: 0xffffff, emissiveIntensity: 1.1 }),
    red: S(0x8e0f12, 0.25, 0, { emissive: 0xff1a1a, emissiveIntensity: 0.45 }),
    amber: S(0xc96a0c, 0.3, 0, { emissive: 0xff8a00, emissiveIntensity: 0.12 }),
    exhaust: S(
      id === 'cb350rs' ? 0x252629 : id === 'meteor350' ? 0x1f2022 : 0xa3a6a9,
      id === 'scrambler400x' ? 0.26 : 0.4,
      id === 'scrambler400x' ? 0.95 : 0.7,
    ),
    header: S(id === 'cb350rs' ? 0x2b2c2f : id === 'meteor350' ? 0x232427 : 0xb0aca4, 0.3, 0.9),
    wire: S(0x0c0c0d, 0.7, 0),
    copper: S(0xb4683a, 0.35, 0.9),
    sump: S(0x9b9ea2, 0.42, 0.85),
  };
  if (X.bright) {
    m.cover.color.set(0xa9acb0);
    m.cover.roughness = 0.26;
    m.cover.metalness = 0.92;
    for (const k of ['exhaust', 'header']) {
      m[k].color.set(0xe2e4e6);
      m[k].roughness = 0.1;
      m[k].metalness = 1;
    }
  }
  if (id0 === 'speed400') {
    m.exhaust.color.set(0x9da0a4);
  }
  /* zones that follow the tank until they are given a colour of their own */
  m.panel = m.paint.clone();
  m.guard = m.paint.clone();
  m.rim = (X.wheel === 'wire' ? m.chrome : m.black).clone();
  m.caliper = m.black.clone();
  for (const k of ['paint', 'panel', 'guard']) flake(m[k]);
  for (const k in m) m[k].name = k;
  m.stitch.side = T.DoubleSide;
  m.paint.side = m.panel.side = m.guard.side = T.DoubleSide;
  m.accent.side = T.DoubleSide;
  m.seat.side = T.DoubleSide;
  m.pin.side = T.DoubleSide;
  return m;
}

/* geo: dimensions that replace the ones in geometry.js. skip(part): leave that part empty, because something else fills it */
export function buildBike(id, { geo, skip } = {}) {
  const g = { ...GEO[id], ...geo },
    M = materials(id),
    fam = FAM[id],
    X = STYLE[id],
    cb = fam === 'cb',
    me = fam === 'me',
    sc = fam === 'sc',
    up_ = X.up || 0;
  const root = new T.Group();
  root.name = id;
  const steer = new T.Group();
  steer.name = 'steering';
  steer.matrixAutoUpdate = false;
  root.add(steer);
  const parts = {},
    xf = g.wb / 2,
    xr = -g.wb / 2,
    tr = Math.tan(g.rake * D),
    cs = g.chain;
  const leg = h => xf - (h - g.Rf) * tr,
    axis = h => xf + g.trail - h * tr; // fork line and steering axis at height h
  const part = (pid, ex, fn, o = {}) => {
    const G = new T.Group(),
      inner = new T.Group(),
      bag = new Map(),
      pv = o.pivot || [0, 0, 0];
    G.name = pid;
    inner.position.set(...pv);
    G.add(inner);
    const add = (geo, mat, p, r, s) => {
      place(geo, p, r, s);
      if (o.pivot && !o.local) geo.translate(-pv[0], -pv[1], -pv[2]);
      bag.has(mat) || bag.set(mat, []);
      bag.get(mat).push(geo);
    };
    if (!skip?.(pid)) fn(add, inner);
    for (const [mat, list] of bag) {
      const m = new T.Mesh(fuse(list), mat);
      m.castShadow = m.receiveShadow = mat !== M.glass;
      m.userData.pid = pid;
      inner.add(m);
    }
    G.userData = { id: pid, ex: V(...ex), spin: o.spin };
    (o.steer ? steer : root).add(G);
    parts[pid] = G;
    return G;
  };
  const bolt = (add, p, ax = 'z', r = 0.006, h = 0.006) => add(cyl(r, r, h, ax, 6), M.steel, p);
  const S = { steer: 1 };

  /* ---------- wheels ---------- */
  const TW = PI * 2,
    road = n => (a, s) => {
      const q = Math.abs(s);
      if (q > 0.74) return 0;
      const k = ((((a / TW) * n) % 1) + 1) % 1;
      if (Math.abs(q - 0.16) < 0.035) return 0.0045;
      const c = (k + q * 0.9 + (s > 0 ? 0.5 : 0)) % 1;
      return q > 0.22 && q < 0.7 && c < 0.17 ? 0.005 : 0;
    };
  const knob = n => (a, s) => {
    const q = Math.abs(s);
    if (q > 0.86) return 0;
    const row = Math.floor((s + 1) * 3.2),
      k = ((a / TW) * n + (row % 2) * 0.5) % 1,
      e = ((s + 1) * 3.2) % 1;
    return k < 0.26 || e < 0.16 ? 0.0075 : 0;
  };
  const ringRim = (add, R, w, mat) => {
    const a = R + 0.006,
      h = w / 2;
    add(
      lathe(
        [
          [a - 0.032, -h * 0.62],
          [a - 0.012, -h * 0.8],
          [a, -h],
          [a + 0.005, -h * 0.98],
          [a - 0.004, -h * 0.78],
          [a - 0.018, -h * 0.5],
          [a - 0.02, 0],
          [a - 0.018, h * 0.5],
          [a - 0.004, h * 0.78],
          [a + 0.005, h * 0.98],
          [a, h],
          [a - 0.012, h * 0.8],
          [a - 0.032, h * 0.62],
          [a - 0.036, 0],
          [a - 0.032, -h * 0.62],
        ],
        'z',
        90,
      ),
      mat,
    );
  };
  const wheel = (pid, tid, x, R, rim, w, n, ex, exT, spin, o) => {
    part(
      tid,
      exT,
      add => add(tyre(R, w, rim - 0.002, X.knob ? knob(spin === 'f' ? 50 : 46) : road(spin === 'f' ? 26 : 24)), M.rubber, [x, R, 0]),
      { pivot: [x, R, 0], spin, ...o },
    );
    part(
      pid,
      ex,
      add => {
        const at = [x, R, 0];
        ringRim(add, rim, w * 0.74, M.rim);
        const Q = rim - 0.012,
          H = 0.036,
          spokes = [];
        if (X.wheel === 'wire')
          for (let i = 0; i < 40; i++) {
            const a = (i / 40) * TW,
              s = i % 2 ? 1 : -1,
              t = (i % 4 < 2 ? 1 : -1) * 0.42;
            add(
              rod(
                [Math.cos(a + t) * 0.036, Math.sin(a + t) * 0.036, s * w * 0.26],
                [Math.cos(a) * (rim - 0.024), Math.sin(a) * (rim - 0.024), s * 0.006],
                0.0016,
                0.0016,
                6,
              ),
              M.chrome,
            );
          }
        else if (X.wheel === 'y7')
          for (let i = 0; i < 7; i++) {
            const a = (i / 7) * TW,
              y = 0.56 * Q,
              d = 0.165;
            const P = (r, t) => [Math.cos(a + t) * r, Math.sin(a + t) * r];
            spokes.push(
              poly([
                P(H * 0.8, 0.3),
                P(y, 0.062),
                P(Q, d + 0.035),
                P(Q, d - 0.038),
                P(y * 1.17, 0),
                P(Q, -d + 0.038),
                P(Q, -d - 0.035),
                P(y, -0.062),
                P(H * 0.8, -0.3),
              ]),
            );
          }
        else
          for (let i = 0; i < 10; i++) {
            const pr = X.wheel === 'pair',
              a = pr ? (Math.floor(i / 2) / 5) * TW + (i % 2 ? 0.17 : -0.17) : (i / 10) * TW,
              P = (r, t) => [Math.cos(a + t) * r, Math.sin(a + t) * r],
              k = pr ? (i % 2 ? 0.06 : -0.06) : 0;
            spokes.push(
              poly([
                P(H * 0.8, 0.24 - k),
                P(Q * 0.55, 0.045 - k * 0.4),
                P(Q, 0.043),
                P(Q, -0.043),
                P(Q * 0.55, -0.045 - k * 0.4),
                P(H * 0.8, -0.24 - k),
              ]),
            );
          }
        spokes.forEach(s => add(ext(s, 0.017, 0.0045), M.rim));
        add(cyl(H, H, w * 0.62, 'z', 32), X.wheel === 'wire' ? M.black : M.rim);
        add(cyl(H * 1.25, H * 1.25, 0.026, 'z', 32), M.black);
        for (const z of [-1, 1]) {
          add(cyl(0.021, 0.021, 0.004, 'z', 24), M.steel, [0, 0, z * (w * 0.31 + 0.002)]);
        }
        if (X.wheel === 'pair') for (const z of [-1, 1]) add(ring(Q + 0.001, 0.0016, 'z', 90, 6), M.pin, [0, 0, z * w * 0.3]);
        add(cyl(0.0035, 0.0035, 0.034, 'y', 8), M.alu, [0.0, -(rim - 0.035), 0.006]);
      },
      { pivot: [x, R, 0], local: true, spin, ...o },
    );
  };
  wheel('front-wheel', 'front-tyre', xf, g.Rf, g.rimF, g.wf, 0, [0.62, 0, 0], [1.02, 0, 0], 'f', S);
  wheel('rear-wheel', 'rear-tyre', xr, g.Rr, g.rimR, g.wr, 0, [-0.62, 0, 0], [-1.04, 0, 0], 'r', {});
  const disc = (pid, x, y, z, R, ex, spin, o) =>
    part(
      pid,
      ex,
      add => {
        const s = circ(R, R * 0.7),
          petal = sc ? 10 : 0;
        {
          const p = [];
          for (let i = 0; i < 160; i++) {
            const a = (i / 160) * TW,
              r = R - 0.0035 + 0.0035 * Math.cos(a * petal * 2);
            p.push([Math.cos(a) * r, Math.sin(a) * r]);
          }
          const q = poly(p);
          q.holes = s.holes;
          s.curves = q.curves;
          s.currentPoint = q.currentPoint;
        }
        for (let i = 0; i < 40; i++) {
          const a = (i / 40) * TW,
            r = R * (0.77 + 0.058 * (i % 4)),
            h = new T.Path();
          h.absarc(Math.cos(a) * r, Math.sin(a) * r, 0.0036, 0, TW, true);
          s.holes.push(h);
        }
        add(ext(s, 0.0045, 0.0004, 9), M.disc, [0, 0, z]);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TW,
            c = Math.cos,
            n = Math.sin;
          add(
            ext(
              poly([
                [0.03 * c(a - 0.5), 0.03 * n(a - 0.5)],
                [R * 0.72 * c(a - 0.09), R * 0.72 * n(a - 0.09)],
                [R * 0.72 * c(a + 0.09), R * 0.72 * n(a + 0.09)],
                [0.03 * c(a + 0.5), 0.03 * n(a + 0.5)],
              ]),
              0.004,
              0.001,
            ),
            M.dark,
            [0, 0, z * 0.985],
          );
          add(cyl(0.0065, 0.0065, 0.008, 'z', 12), M.steel, [R * 0.7 * c(a), R * 0.7 * n(a), z]);
          bolt(add, [0.042 * c(a), 0.042 * n(a), z + Math.sign(z) * 0.004]);
        }
        add(ext(circ(0.05, 0.024), 0.005, 0.001, 24), M.dark, [0, 0, z * 0.985]);
      },
      { pivot: [x, y, 0], local: true, spin, ...o },
    );
  const Df = cb ? 0.155 : me ? 0.15 : 0.16,
    Dr = cb ? 0.12 : me ? 0.135 : 0.115,
    zf = g.discF * 0.068,
    zr = -cs * (g.wr / 2 + 0.014);
  disc('front-disc', xf, g.Rf, zf, Df, [0.62, 0, g.discF * 0.34], 'f', S);
  disc('rear-disc', xr, g.Rr, zr, Dr, [-0.62, 0, -cs * 0.34], 'r', {});
  const caliper = (add, x, y, z, a, r, pots) => {
    const c = [x + Math.cos(a) * r, y + Math.sin(a) * r, z],
      R = [0, 0, a - PI / 2];
    add(
      ext(
        blob(
          [
            [-0.052, -0.02],
            [-0.04, 0.024],
            [0, 0.03],
            [0.04, 0.024],
            [0.052, -0.02],
            [0, -0.026],
          ],
          0.4,
        ),
        0.052,
        0.008,
      ),
      M.caliper,
      c,
      R,
    );
    for (const k of pots)
      add(cyl(0.0145, 0.0145, 0.058, 'z', 20), M.steel, [c[0] + Math.cos(a - PI / 2) * k, c[1] + Math.sin(a - PI / 2) * k, z]);
    for (const k of [-0.038, 0.038]) bolt(add, [c[0] + Math.cos(a - PI / 2) * k, c[1] + Math.sin(a - PI / 2) * k, z + 0.027]);
    add(box(0.012, 0.02, 0.03, 0.003), M.gold, [c[0], c[1], z]);
  };
  part(
    'front-caliper',
    [0.62, 0, g.discF * 0.62],
    add => {
      const a = sc ? 128 * D : 150 * D;
      caliper(add, xf, g.Rf, zf, a, Df - 0.022, [-0.018, 0.018]);
      if (sc) caliper(add, xf, g.Rf, zf, a - 0.2, Df - 0.022, [-0.01]);
    },
    S,
  );
  part('rear-caliper', [-0.62, 0.06, -cs * 0.6], add => {
    caliper(add, xr, g.Rr, zr, 62 * D, Dr - 0.018, [0]);
    add(
      ext(
        poly([
          [-0.02, 0],
          [0.02, 0],
          [0.08, 0.09],
          [0.05, 0.11],
        ]),
        0.008,
        0.002,
      ),
      M.black,
      [xr, g.Rr, zr - Math.sign(zr) * 0.012],
    );
  });

  /* ---------- front end ---------- */
  const zl = 0.098,
    rakeR = [0, 0, g.rake * D];
  part(
    'forks',
    [0.34, 0.0, 0],
    add => {
      for (const z of [-zl, zl]) {
        const L = (h0, h1, r, m, r2 = r) => add(rod([leg(h0), h0, z], [leg(h1), h1, z], r, r2, 24), m);
        if (sc) {
          L(0.3, 0.6, 0.0165, M.chrome);
          L(0.585, 0.93, 0.0275, M.black);
          L(0.578, 0.592, 0.0295, M.satin);
          add(box(0.05, 0.085, 0.034, 0.01), M.black, [leg(0.335), 0.335, z], rakeR);
          L(0.3, 0.39, 0.021, M.black);
        } else {
          L(0.325, 0.635, 0.0255, cb ? M.black : M.satin, 0.0265);
          L(0.62, 0.65, 0.0285, M.black);
          L(0.64, 0.95, 0.0205, me ? M.chrome : M.steel);
          if (me) L(0.7, 0.84, 0.031, M.black);
          add(cyl(0.026, 0.026, 0.044, 'z', 24), M.black, [xf, g.Rf, z]);
        }
        add(cyl(0.0095, 0.0095, 0.03, 'z', 6), M.steel, [xf, g.Rf, z * 1.3]);
      }
    },
    S,
  );
  if (X.gaiter)
    part(
      'gaiters',
      [0.34, 0.22, 0],
      add => {
        for (const z of [-zl, zl]) {
          const a = V(leg(0.645), 0.645, z),
            b = V(leg(0.8), 0.8, z),
            L = a.distanceTo(b),
            p = [];
          for (let i = 0; i <= 72; i++) p.push([0.0265 + 0.0062 * Math.sin((i / 72) * TW * 9) + 0.003, (i / 72) * L]);
          const G = lathe(p, 'y', 28);
          G.rotateZ(g.rake * D);
          add(G, M.rubber, [a.x, a.y, a.z]);
        }
      },
      S,
    );
  part(
    'triple-clamp',
    [0.24, 0.34, 0],
    add => {
      for (const h of [me ? 0.845 : sc ? 0.8 : 0.815, sc ? 0.925 : 0.945]) {
        const s = blob(
            [
              [-0.03, 0.0],
              [-0.02, 0.06],
              [0.03, 0.118],
              [0.055, 0.1],
              [0.045, 0],
              [0.055, -0.1],
              [0.03, -0.118],
              [-0.02, -0.06],
            ],
            0.5,
          ),
          G = ext(s, 0.026, 0.005);
        G.rotateX(-PI / 2);
        G.rotateZ(g.rake * D);
        add(G, M.black, [axis(h) - 0.005, h, 0]);
      }
      add(rod([axis(0.79), 0.79, 0], [axis(0.96), 0.96, 0], 0.017), M.steel);
      add(cyl(0.018, 0.018, 0.014, 'y', 6), M.chrome, [axis(0.965), 0.965, 0], rakeR);
    },
    S,
  );
  const [gx, gy, gz] = g.grip,
    clampAt = [axis(0.965) + 0.012, sc ? 0.975 : 0.985];
  part(
    'handlebar',
    [0.05, 0.62, 0],
    add => {
      const bt = X.bar || fam,
        half = z =>
          bt === 'sc'
            ? [
                [clampAt[0], clampAt[1], 0],
                [clampAt[0], clampAt[1], z * 0.055],
                [clampAt[0] + 0.012, clampAt[1] + 0.055, z * 0.13],
                [clampAt[0] + 0.0, gy + 0.006, z * 0.2],
                [gx + 0.035, gy + 0.004, z * 0.27],
                [gx - 0.008, gy - 0.004, z * (gz + 0.065)],
              ]
            : bt === 'me'
              ? [
                  [clampAt[0], clampAt[1], 0],
                  [clampAt[0], clampAt[1], z * 0.05],
                  [clampAt[0] + 0.02, clampAt[1] + 0.05, z * 0.11],
                  [clampAt[0] + 0.005, gy + 0.012, z * 0.18],
                  [gx + 0.06, gy + 0.006, z * 0.27],
                  [gx - 0.02, gy - 0.008, z * (gz + 0.065)],
                ]
              : [
                  [clampAt[0], clampAt[1], 0],
                  [clampAt[0], clampAt[1], z * 0.05],
                  [clampAt[0] + 0.012, clampAt[1] + 0.03, z * 0.115],
                  [clampAt[0] + 0.0, gy + 0.004, z * 0.18],
                  [gx + 0.04, gy + 0.003, z * 0.27],
                  [gx - 0.01, gy - 0.004, z * (gz + 0.055)],
                ];
      for (const z of [-1, 1]) add(tube(half(z), 0.0111, 60, 14), me ? M.black : M.black);
      for (const z of [-0.045, 0.045]) add(box(0.036, 0.05, 0.024, 0.006), M.black, [clampAt[0], clampAt[1] - 0.006, z]);
      if (X.brace) {
        add(rod([clampAt[0] + 0.008, gy - 0.028, -0.165], [clampAt[0] + 0.008, gy - 0.028, 0.165], 0.0065), M.black);
        add(cyl(0.024, 0.024, 0.17, 'z', 20), M.satin, [clampAt[0] + 0.008, gy - 0.028, 0]);
      }
    },
    S,
  );
  part(
    'grips',
    [-0.02, 0.66, 0],
    add => {
      for (const z of [-1, 1]) {
        const a = Math.atan2(0.03, 0.1) * z;
        const p = [];
        for (let i = 0; i <= 40; i++) p.push([0.0165 + 0.0014 * (i % 2) + (i === 0 || i === 40 ? 0.004 : 0), (i / 40 - 0.5) * 0.118]);
        const G = lathe(p, 'z', 24);
        add(G, M.rubber, [gx, gy, z * gz], [0, a, 0]);
        add(cyl(0.017, 0.015, 0.022, 'z', 20), sc ? M.black : M.alu, [gx - 0.017, gy - 0.003, z * (gz + 0.07)]);
        add(box(0.05, 0.042, 0.046, 0.012), M.black, [gx + 0.025, gy + 0.002, z * (gz - 0.088)]);
        add(cyl(0.0065, 0.0065, 0.012, 'x', 14), z > 0 ? M.red : M.alu, [gx - 0.004, gy + 0.008, z * (gz - 0.088)]);
        add(box(0.008, 0.01, 0.016, 0.003), M.alu, [gx - 0.004, gy - 0.008, z * (gz - 0.082)]);
      }
    },
    S,
  );
  part(
    'levers',
    [0.12, 0.6, 0],
    add => {
      for (const z of [-1, 1]) {
        const y = gy - 0.012,
          G = tube(
            [
              [gx + 0.055, y, z * (gz - 0.06)],
              [gx + 0.078, y - 0.002, z * (gz - 0.03)],
              [gx + 0.068, y - 0.006, z * (gz + 0.03)],
              [gx + 0.05, y - 0.008, z * (gz + 0.066)],
            ],
            0.0052,
            40,
            10,
          );
        add(G, cb ? M.alu : M.black);
        add(ball(0.0075, 12), cb ? M.alu : M.black, [gx + 0.05, y - 0.008, z * (gz + 0.068)]);
        add(box(0.034, 0.024, 0.03, 0.006), M.black, [gx + 0.046, y + 0.002, z * (gz - 0.066)]);
      }
      add(box(0.05, 0.032, 0.056, 0.008), M.black, [gx + 0.05, gy + 0.022, gz - 0.1]);
      add(box(0.044, 0.006, 0.05, 0.003), M.satin, [gx + 0.05, gy + 0.04, gz - 0.1]);
    },
    S,
  );
  if (X.ends)
    part(
      'mirrors',
      [0, 0.86, 0],
      add => {
        for (const z of [-1, 1]) {
          const e = [gx - 0.012, gy - 0.004, z * (gz + 0.075)];
          add(rod(e, [e[0] + 0.01, e[1] + 0.012, e[2] + z * 0.03], 0.007), M.black);
          add(cyl(0.043, 0.04, 0.016, 'x', 32), M.black, [e[0] + 0.012, e[1] + 0.03, e[2] + z * 0.055]);
          add(cyl(0.039, 0.039, 0.002, 'x', 32), M.mirror, [e[0] + 0.003, e[1] + 0.03, e[2] + z * 0.055]);
        }
      },
      S,
    );
  else
    part(
      'mirrors',
      [0, 0.86, 0],
      add => {
        for (const z of [-1, 1]) {
          const o = [gx + 0.035, gy + 0.012, z * (gz - 0.07)],
            t = [gx - 0.0, gy + (me ? 0.125 : 0.115), z * (gz + (sc ? 0.075 : 0.06))];
          add(
            tube([o, [o[0] + 0.004, o[1] + 0.045, o[2] + z * 0.01], [o[0] - 0.004, o[1] + 0.085, o[2] + z * 0.06], t], 0.005, 30, 8),
            me ? M.black : M.black,
          );
          const G = cyl(0.052, 0.046, 0.02, 'x', 36);
          add(G, M.black, [t[0] + 0.006, t[1] + 0.012, t[2] + z * 0.012], null, [1, 0.92, 1.08]);
          add(cyl(0.048, 0.048, 0.002, 'x', 36), M.mirror, [t[0] - 0.005, t[1] + 0.012, t[2] + z * 0.012], null, [1, 0.92, 1.08]);
        }
      },
      S,
    );
  const hl = me ? [axis(0.86) + 0.15, 0.9] : sc ? [axis(0.86) + 0.15, 0.868] : [axis(0.87) + 0.15, 0.872],
    hr = cb ? 0.092 : me ? 0.092 : 0.086;
  part(
    'headlamp',
    [0.5, 0.36, 0],
    add => {
      const P = p => {
        const G = lathe(p, 'x', 56);
        G.rotateY(PI);
        return G;
      };
      add(
        P(
          [
            [0.0, -0.075],
            [0.03, -0.073],
            [0.06, -0.055],
            [hr - 0.008, -0.022],
            [hr, 0.014],
            [hr, 0.03],
            [hr - 0.006, 0.036],
          ].map(([r, h]) => [r, -h]),
        ).rotateY(0),
        M.black,
        [hl[0], hl[1], 0],
      );
    },
    S,
  );
  {
    /* rebuild the lamp with the glass facing forward */
    const G = parts['headlamp'].children[0];
    G.clear();
    const mk = (geo, m, p, r) => {
      place(geo, p, r);
      const q = new T.Mesh(geo, m);
      q.castShadow = m !== M.glass;
      q.userData.pid = 'headlamp';
      G.add(q);
    };
    const pr = [
        [0.001, -0.082],
        [0.035, -0.079],
        [0.064, -0.058],
        [hr - 0.006, -0.022],
        [hr, 0.012],
        [hr, 0.028],
        [hr - 0.007, 0.033],
      ],
      L = new T.LatheGeometry(
        pr.map(p => new T.Vector2(p[0], p[1])),
        56,
      );
    L.rotateZ(-PI / 2);
    mk(L, M.black, [hl[0], hl[1], 0]);
    mk(ring(hr - 0.002, 0.0042, 'x'), me ? M.chrome : M.dark, [hl[0] + 0.031, hl[1], 0]);
    mk(cyl(hr - 0.008, hr - 0.008, 0.004, 'x', 48), M.satin, [hl[0] + 0.012, hl[1], 0]);
    if (cb) {
      mk(ring(hr - 0.017, 0.005, 'x', 60, 8), M.drl, [hl[0] + 0.02, hl[1], 0]);
      for (const [y, z] of [
        [0.022, -0.024],
        [0.022, 0.024],
        [-0.022, -0.024],
        [-0.022, 0.024],
      ])
        mk(cyl(0.017, 0.014, 0.014, 'x', 24), M.lamp, [hl[0] + 0.02, hl[1] + y, z]);
    } else if (me) {
      mk(ring(hr - 0.015, 0.0035, 'x', 60, 8), M.drl, [hl[0] + 0.02, hl[1], 0]);
      mk(cyl(0.034, 0.03, 0.016, 'x', 32), M.lamp, [hl[0] + 0.02, hl[1], 0]);
      mk(box(0.012, 0.006, 0.12, 0.002), M.dark, [hl[0] + 0.024, hl[1] - 0.004, 0]);
    } else {
      mk(box(0.008, 0.012, 0.12, 0.004), M.drl, [hl[0] + 0.02, hl[1], 0]);
      for (const y of [-0.034, 0.034]) mk(cyl(0.024, 0.02, 0.014, 'x', 28), M.lamp, [hl[0] + 0.018, hl[1] + y, 0]);
    }
    const gl = new T.SphereGeometry(0.17, 40, 12, 0, TW, 0, Math.asin((hr - 0.006) / 0.17));
    gl.rotateZ(-PI / 2);
    mk(gl, M.glass, [hl[0] + 0.028 - 0.17 * Math.cos(Math.asin((hr - 0.006) / 0.17)), hl[1], 0]);
    for (const z of [-1, 1])
      mk(
        tube(
          [
            [hl[0] - 0.02, hl[1] - 0.02, z * hr],
            [hl[0] - 0.07, hl[1] - 0.015, z * (zl + 0.006)],
            [leg(0.85), 0.85, z * (zl + 0.012)],
          ],
          0.009,
          20,
          8,
        ),
        M.black,
      );
  }
  if (X.hood) {
    const G = parts['headlamp'].children[0],
      mk = (q, m, p, r) => {
        place(q, p, r);
        const o = new T.Mesh(q, m);
        o.castShadow = true;
        o.userData.pid = 'headlamp';
        G.add(o);
      };
    mk(new T.CylinderGeometry(hr + 0.004, hr + 0.012, 0.055, 40, 1, true, -1.15, 2.3).rotateZ(-PI / 2).rotateX(0), M.black, [
      hl[0] + 0.04,
      hl[1] + 0.002,
      0,
    ]);
    G.children[G.children.length - 1].material = M.black;
    for (const z of [-1, 1]) {
      mk(cyl(0.017, 0.012, 0.034, 'x', 20), M.chrome, [hl[0] - 0.01, hl[1] + 0.082, z * 0.062]);
      mk(cyl(0.0135, 0.0135, 0.004, 'x', 20), M.lamp, [hl[0] + 0.008, hl[1] + 0.082, z * 0.062]);
    }
  }
  if (X.cage)
    part(
      'lamp-guard',
      [0.78, 0.36, 0],
      add => {
        const x = hl[0] + 0.048;
        add(ring(0.086, 0.004, 'x', 60, 8), M.black, [x, hl[1], 0]);
        for (const k of [-0.045, -0.015, 0.015, 0.045]) {
          const h = Math.sqrt(0.086 ** 2 - k * k);
          add(rod([x, hl[1] + k, -h], [x, hl[1] + k, h], 0.0028), M.black);
        }
        for (const z of [-1, 1]) add(rod([x, hl[1], z * 0.086], [hl[0] - 0.02, hl[1], z * 0.092], 0.004), M.black);
      },
      S,
    );
  const dx = me ? axis(0.99) + 0.07 : axis(1.0) + 0.085,
    dy = me ? 1.035 : sc ? 1.02 : 0.998,
    dt = -38 * D,
    dz = me ? -0.03 : 0,
    dr = 0.053,
    dials = [];
  part(
    'dials',
    [0.26, 0.74, 0],
    (add, G) => {
      const face = (z, r, k) => {
        const N = [Math.sin(-dt) * -1, Math.cos(dt)];
        const c = [dx, dy, z];
        const B = cyl(r + 0.005, r * 0.82, 0.046, 'y', 48);
        B.rotateZ(-dt);
        add(B, M.black, c);
        const e = ring(r + 0.002, 0.0036, 'y', 56, 8);
        e.rotateZ(-dt);
        const off = [-Math.sin(-dt) * 0.024, Math.cos(dt) * 0.024];
        add(e, cb || k ? M.black : M.alu, [c[0] + off[0], c[1] + off[1], z]);
        const cv = document.createElement('canvas');
        cv.width = cv.height = 512;
        const t = new T.CanvasTexture(cv);
        t.colorSpace = T.SRGBColorSpace;
        t.anisotropy = 4;
        const q = new T.CircleGeometry(r, 56);
        q.rotateZ(-PI / 2);
        q.rotateX(-PI / 2);
        q.rotateZ(-dt);
        const m = new T.Mesh(
          q,
          new T.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.4, name: 'dial' }),
        );
        m.position.set(c[0] + off[0] * 0.98, c[1] + off[1] * 0.98, z);
        m.userData.pid = 'dials';
        G.add(m);
        dials.push({ cv, t, small: k });
      };
      face(dz, dr + (cb ? 0.006 : 0.003), 0);
      if (me) face(0.062, 0.032, 1);
      add(
        tube(
          [
            [dx, dy - 0.02, 0],
            [dx - 0.03, dy - 0.05, 0],
            [axis(0.95), 0.95, 0],
          ],
          0.008,
          14,
          8,
        ),
        M.black,
      );
    },
    S,
  );
  part(
    'front-mudguard',
    [0.62, 0.42, 0],
    add => {
      const R = g.Rf + 0.022,
        f = X.fm,
        w = f ? 0.078 : 0.07;
      add(
        guard(xf, g.Rf, R, f ? 42 : sc ? 52 : 50, f ? 178 : sc ? 160 : 158, w, 0.022, 0.003, f ? 0.045 : 0.016),
        f ? M[X.fmat || 'guard'] : M.black,
      );
      for (const z of [-1, 1]) {
        const a = f ? 108 * D : 104 * D;
        add(
          tube(
            [
              [xf + Math.cos(a) * (R - 0.02), g.Rf + Math.sin(a) * (R - 0.02), z * w * 0.92],
              [leg(0.56) + 0.012, 0.575, z * (zl - 0.01)],
              [leg(0.52), 0.53, z * zl],
            ],
            0.0055,
            16,
            8,
          ),
          M.black,
        );
      }
    },
    S,
  );
  if (X.hands)
    part(
      'handguards',
      [0.3, 0.6, 0],
      add => {
        for (const z of [-1, 1]) {
          const s = loft(
            [
              [0, 0, 0.004, 0.004, 0.004],
              [0.01, 0, 0.006, 0.045, 0.05],
              [0.05, 0, 0.006, 0.058, 0.058],
              [0.12, 0, 0.006, 0.052, 0.05],
              [0.19, 0, 0.006, 0.036, 0.03],
              [0.205, 0, 0.003, 0.006, 0.006],
            ],
            { p: 0.7, n: 28 },
          );
          s.rotateY(-z * 88 * D);
          if (z < 0) s.scale(1, 1, 1);
          add(s, M.black, [gx + 0.088, gy + 0.0, z * (gz - 0.1)]);
          add(
            tube(
              [
                [gx + 0.085, gy, z * (gz - 0.06)],
                [gx + 0.092, gy, z * (gz + 0.05)],
                [gx + 0.03, gy, z * (gz + 0.085)],
                [gx - 0.015, gy, z * (gz + 0.08)],
              ],
              0.005,
              24,
              8,
            ),
            M.black,
          );
        }
      },
      S,
    );
  part('indicators', [0, 0.12, 0], add => {
    const F = me ? [leg(0.8) + 0.05, 0.8] : [hl[0] - 0.055, hl[1] - 0.05],
      B = cb ? [-0.935, 0.705] : id === 'meteor350' ? [-1.02, 0.565] : me ? [-0.8, 0.7] : [-0.86, id === 'speed400' ? 0.72 : 0.745];
    for (const [p, w, k] of [
      [F, 0.17, 1],
      [B, 0.125, -1],
    ])
      for (const z of [-1, 1]) {
        add(rod([p[0], p[1], z * 0.05], [p[0], p[1], z * w], 0.0065), M.black);
        const s = cb ? cyl(0.021, 0.021, 0.03, 'x', 24) : box(0.03, 0.026, 0.05, 0.011);
        add(s, M.black, [p[0], p[1], z * (w + 0.018)]);
        const q = cb ? cyl(0.018, 0.018, 0.004, 'x', 24) : box(0.004, 0.018, 0.04, 0.002);
        add(q, M.amber, [p[0] + k * 0.016, p[1], z * (w + 0.018)]);
      }
  });
  part('cables', [0.16, 0.2, 0], add => {
    const w = (p, r = 0.0042) => add(tube(p, r, 60, 8), M.wire);
    const [cx, cy] = g.crank;
    w([
      [gx + 0.05, gy, -(gz - 0.1)],
      [gx + 0.15, gy - 0.05, -0.2],
      [leg(0.85) + 0.02, 0.84, -0.06],
      [axis(0.76) + 0.02, 0.74, -0.05],
      [cx + 0.1, cy + 0.15, -0.1],
    ]);
    w(
      [
        [gx + 0.05, gy + 0.015, gz - 0.1],
        [gx + 0.16, gy - 0.05, 0.2],
        [leg(0.88) + 0.035, 0.82, 0.055 * g.discF],
        [leg(0.7) + 0.03, 0.68, 0.075 * g.discF],
        [leg(0.55) + 0.035, 0.55, 0.085 * g.discF],
        [xf + Math.cos(150 * D) * 0.12, g.Rf + 0.11, zf + 0.012 * g.discF],
      ],
      0.0038,
    );
    w(
      [
        [gx + 0.03, gy - 0.01, gz - 0.08],
        [gx + 0.12, gy - 0.07, 0.16],
        [axis(0.8) + 0.02, 0.79, 0.05],
        [axis(0.8) - 0.1, 0.78, 0.03],
      ],
      0.003,
    );
  });

  /* ---------- frame ---------- */
  const [cx, cy] = g.crank,
    [px, py] = g.pivot,
    hd = [axis(0.88), 0.88],
    hb = [axis(0.78), 0.78];
  const railY = (cb ? 0.735 : me ? 0.705 : id === 'speed400' ? 0.735 : 0.765) + up_,
    railE = cb ? -0.76 : me ? -0.74 : -0.74;
  part('frame', [0, 0, 0], add => {
    const t = (p, r = 0.016) => add(tube(p, r, p.length * 14, 14), M.black);
    add(rod([axis(0.775), 0.775, 0], [axis(0.905), 0.905, 0], 0.029), M.black);
    if (cb) {
      t(
        [
          [hd[0] - 0.01, 0.865, 0],
          [0.18, 0.855, 0],
          [0, 0.8, 0],
          [-0.1, 0.745, 0],
        ],
        0.022,
      );
      t(
        [
          [hb[0] - 0.005, 0.785, 0],
          [0.255, 0.62, 0],
          [0.245, 0.44, 0],
          [0.235, 0.3, 0],
        ],
        0.02,
      );
      for (const z of [-1, 1])
        t(
          [
            [0.236, 0.31, 0],
            [0.215, 0.255, z * 0.06],
            [0.13, 0.235, z * 0.1],
            [-0.05, 0.235, z * 0.105],
            [-0.16, 0.29, z * 0.105],
            [px, py, z * 0.1],
            [-0.155, 0.56, z * 0.095],
            [-0.115, 0.7, z * 0.075],
            [-0.1, 0.745, z * 0.03],
          ],
          0.0135,
        );
    } else if (me) {
      t(
        [
          [hd[0] - 0.01, 0.86, 0],
          [0.16, 0.84, 0],
          [-0.02, 0.77, 0],
          [-0.12, 0.7, 0],
        ],
        0.022,
      );
      for (const z of [-1, 1]) {
        t(
          [
            [hb[0] - 0.005, 0.775, z * 0.014],
            [0.27, 0.6, z * 0.035],
            [0.262, 0.4, z * 0.055],
            [0.225, 0.235, z * 0.075],
            [0.12, 0.205, z * 0.09],
            [-0.05, 0.205, z * 0.1],
            [px + 0.02, 0.27, z * 0.1],
            [px, py, z * 0.1],
            [-0.165, 0.54, z * 0.095],
            [-0.13, 0.69, z * 0.05],
          ],
          0.0145,
        );
      }
    } else {
      for (const z of [-1, 1]) {
        t(
          [
            [hd[0] - 0.005, 0.865, z * 0.02],
            [0.17, 0.83, z * 0.075],
            [0.0, 0.77, z * 0.095],
            [-0.12, 0.7, z * 0.1],
            [-0.165, 0.56, z * 0.1],
            [px, py, z * 0.1],
            [-0.165, 0.33, z * 0.095],
          ],
          0.0155,
        );
        t(
          [
            [hb[0], 0.785, z * 0.02],
            [0.24, 0.7, z * 0.06],
            [0.2, 0.6, z * 0.085],
            [0.165, 0.545, z * 0.09],
          ],
          0.013,
        );
        t(
          [
            [0.2, 0.6, z * 0.085],
            [0.06, 0.72, z * 0.09],
            [-0.12, 0.7, z * 0.1],
          ],
          0.0105,
        );
      }
    }
    for (const y of [py]) add(cyl(0.024, 0.024, 0.235, 'z', 24), M.black, [px, y, 0]);
    for (const z of [-1, 1]) {
      const pl = cb
        ? [
            [px + 0.055, py + 0.1],
            [px + 0.05, py - 0.02],
            [px + 0.01, py - 0.1],
            [px - 0.05, py - 0.06],
            [px - 0.07, py + 0.03],
            [px - 0.03, py + 0.12],
          ]
        : me
          ? [
              [px + 0.06, py + 0.12],
              [px + 0.055, py - 0.03],
              [px + 0.0, py - 0.09],
              [px - 0.06, py - 0.02],
              [px - 0.13, py + 0.09],
              [px - 0.05, py + 0.13],
            ]
          : [
              [px + 0.05, py + 0.1],
              [px + 0.05, py - 0.06],
              [px - 0.01, py - 0.1],
              [px - 0.06, py - 0.02],
              [px - 0.05, py + 0.1],
            ];
      add(pillow(blob(pl, 0.35), 0.018, 0.005, 3), M.black, [0, 0, z * 0.112]);
      add(cyl(0.0125, 0.0125, 0.008, 'z', 20), M.alu, [px + 0.012, py + 0.012, z * 0.123]);
      if (me)
        add(
          pillow(
            blob(
              [
                [hb[0] + 0.012, 0.8],
                [hb[0] - 0.055, 0.78],
                [0.262, 0.66],
                [0.244, 0.5],
                [0.228, 0.36],
                [0.262, 0.34],
                [0.3, 0.5],
                [0.32, 0.64],
              ],
              0.3,
            ),
            0.012,
            0.004,
            3,
          ),
          M.black,
          [0, 0, z * 0.048],
        );
      if (cb)
        add(
          pillow(
            blob(
              [
                [hb[0] + 0.02, 0.8],
                [hb[0] - 0.09, 0.79],
                [0.23, 0.7],
                [0.262, 0.6],
                [0.29, 0.66],
              ],
              0.3,
            ),
            0.012,
            0.004,
            3,
          ),
          M.black,
          [0, 0, z * 0.03],
        );
    }
    add(cyl(0.011, 0.011, 0.262, 'z', 6), M.steel, [px, py, 0]);
    for (const x of cb ? [-0.05, 0.1] : [-0.12]) add(cyl(0.0135, 0.0135, 0.19, 'z'), M.black, [x, cb ? 0.235 : me ? 0.24 : 0.4, 0]);
  });
  part('subframe', [-0.42, 0.36, 0], add => {
    for (const z of [-1, 1]) {
      const y0 = railY;
      add(
        tube(
          [
            [-0.1, y0 - 0.005, z * 0.08],
            [-0.28, y0, z * 0.108],
            [-0.5, y0 + 0.018, z * 0.108],
            [railE + 0.05, y0 + 0.035, z * 0.1],
            [railE, y0 + 0.038, z * 0.03],
          ],
          0.0115,
          60,
          12,
        ),
        M.black,
      );
      add(
        tube(
          [
            [px + 0.02, py + 0.13, z * 0.1],
            [-0.32, lerp(py + 0.13, y0, 0.55), z * 0.108],
            [cb || me ? -0.5 : -0.46, y0 + 0.015, z * 0.108],
          ],
          0.0105,
          40,
          12,
        ),
        M.black,
      );
    }
    add(cyl(0.009, 0.009, 0.2, 'z'), M.black, [-0.45, railY + 0.012, 0]);
  });
  part('swingarm', [-0.4, -0.02, 0], add => {
    const z = 0.108;
    add(cyl(0.026, 0.026, 0.19, 'z', 24), M.black, [px, py, 0]);
    for (const s of [-1, 1]) {
      if (sc) {
        const G = ext(
          blob(
            [
              [px + 0.01, py + 0.03],
              [px - 0.16, py + 0.032],
              [xr + 0.16, g.Rr + 0.038],
              [xr - 0.035, g.Rr + 0.024],
              [xr - 0.04, g.Rr - 0.024],
              [xr + 0.15, g.Rr - 0.02],
              [px - 0.15, py - 0.036],
              [px + 0.01, py - 0.03],
            ],
            0.35,
          ),
          0.03,
          0.006,
        );
        add(G, M.black, [0, 0, s * z]);
      } else {
        add(
          tube(
            [
              [px, py, s * 0.085],
              [px - 0.08, py - 0.005, s * z],
              [xr + 0.1, g.Rr + 0.004, s * z],
              [xr + 0.03, g.Rr, s * z],
            ],
            cb ? 0.0185 : 0.0175,
            40,
            14,
          ),
          M.black,
        );
        add(box(0.09, 0.044, 0.014, 0.005), M.black, [xr + 0.008, g.Rr, s * z]);
      }
      add(cyl(0.0095, 0.0095, 0.02, 'z', 6), M.steel, [xr, g.Rr, s * (z + 0.014)]);
      add(box(0.024, 0.024, 0.004, 0.001), M.alu, [xr + 0.01, g.Rr, s * (z + 0.0095)]);
      bolt(add, [xr - 0.045, g.Rr, s * z], 'x', 0.005, 0.03);
    }
    add(rod([px - 0.1, py - 0.003, -z], [px - 0.1, py - 0.003, z], sc ? 0.022 : 0.016), M.black);
    add(cyl(0.0085, 0.0085, 0.23, 'z'), M.steel, [xr, g.Rr, 0]);
  });
  part('shocks', [-0.36, 0.3, 0], add => {
    if (sc) {
      const a = [-0.325, 0.465, 0],
        b = [-0.215, 0.735, 0],
        m = t => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), 0];
      add(rod(a, m(0.5), 0.011), M.chrome);
      add(rod(m(0.42), b, 0.023), M.alu);
      add(helix(m(0.1), m(0.78), 0.034, 0.0058, 7), M.red);
      add(rod(m(0.78), m(0.86), 0.038), M.alu);
      add(rod(m(0.06), m(0.1), 0.036), M.alu);
      add(rod([-0.3, 0.7, 0.03], [-0.36, 0.6, 0.045], 0.019), M.alu);
      for (const p of [a, b]) add(cyl(0.016, 0.016, 0.05, 'z'), M.steel, p);
    } else
      for (const z of [-0.137, 0.137]) {
        const a = me ? [xr + 0.035, g.Rr + 0.035, z] : [xr + 0.05, g.Rr + 0.035, z],
          b = id === 'meteor350' ? [-0.575, railY - 0.04, z] : me ? [-0.52, railY + 0.005, z] : [-0.5, railY + 0.02, z],
          m = t => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), z];
        add(rod(a, m(0.55), 0.009), M.chrome);
        add(rod(m(0.45), b, 0.019), M.black);
        add(helix(m(0.13), m(0.8), 0.029, 0.0056, 9), id === 'meteor350' ? M.chrome : M.black);
        add(rod(m(0.66), m(0.86), 0.0295, 0.031), M.black);
        add(rod(m(0.8), m(0.87), 0.031), M.black);
        add(rod(m(0.08), m(0.13), 0.031), M.satin);
        for (const p of [a, b]) {
          add(cyl(0.0155, 0.0155, 0.03, 'z'), M.black, p);
          add(cyl(0.0085, 0.0085, 0.04, 'z', 6), M.chrome, p);
        }
      }
  });
  part('side-stand', [0, -0.02, -0.42], add => {
    const s = [cb ? -0.09 : -0.02, cb ? 0.245 : me ? 0.22 : 0.33, -0.115];
    add(tube([s, [s[0] - 0.1, s[1] - 0.035, s[2] - 0.02], [s[0] - 0.24, s[1] - 0.07, s[2] - 0.025]], 0.0095, 24, 10), M.black);
    add(box(0.05, 0.008, 0.04, 0.003), M.black, [s[0] - 0.25, s[1] - 0.073, s[2] - 0.035]);
    add(cyl(0.018, 0.018, 0.022, 'z'), M.black, s);
    add(helix([s[0] - 0.02, s[1] - 0.02, s[2] + 0.015], [s[0] - 0.13, s[1] - 0.055, s[2] + 0.008], 0.007, 0.0016, 14), M.steel);
  });
  const [fx, fy, fz] = g.peg;
  part('footpegs', [0, -0.1, 0], add => {
    for (const z of [-1, 1]) {
      const G = box(0.04, 0.024, 0.088, 0.007);
      add(G, sc ? M.steel : M.rubber, [fx, fy, z * fz]);
      if (sc)
        for (let i = 0; i < 6; i++)
          add(box(0.006, 0.01, 0.012, 0.001), M.steel, [
            fx + (i % 2 ? 0.015 : -0.015),
            fy + 0.015,
            z * (fz - 0.03 + Math.floor(i / 2) * 0.03),
          ]);
      add(
        tube(
          [
            [fx, fy, z * (fz - 0.045)],
            [fx - (me ? 0.02 : -0.0), fy + 0.0, z * (fz - 0.08)],
            me ? [fx + 0.02, fy - 0.06, z * 0.1] : [fx - 0.02, fy + 0.05, z * 0.115],
          ],
          0.0095,
          16,
          10,
        ),
        M.black,
      );
      const q = [me ? -0.42 : -0.44, me ? 0.4 : 0.46];
      add(box(0.034, 0.02, 0.078, 0.006), M.rubber, [q[0], q[1], z * 0.235]);
      add(
        ext(
          blob(
            [
              [q[0] - 0.014, q[1] - 0.014],
              [q[0] + 0.014, q[1] - 0.014],
              [q[0] + 0.1, q[1] + 0.15],
              [q[0] + 0.055, q[1] + 0.16],
            ],
            0.2,
          ),
          0.012,
          0.003,
        ),
        M.black,
        [0, 0, z * 0.13],
      );
      add(rod([q[0], q[1], z * 0.13], [q[0], q[1], z * 0.2], 0.008), M.black);
    }
  });
  part('gear-lever', [0.05, -0.05, -0.46], add => {
    const y = fy + 0.012,
      z = -0.215;
    if (me)
      add(
        tube(
          [
            [fx - 0.16, y + 0.02, z],
            [fx - 0.05, y + 0.012, z + 0.05],
            [fx + 0.04, y + 0.012, z + 0.05],
            [fx + 0.15, y + 0.035, z],
          ],
          0.0065,
          40,
          10,
        ),
        M.black,
      );
    else
      add(
        tube(
          [
            [cx - 0.09, cy - 0.055, -0.12],
            [cx - 0.07, cy - 0.06, -0.15],
            [fx + 0.05, y - 0.0, z + 0.035],
            [fx + 0.155, y + 0.01, z],
          ],
          0.006,
          40,
          10,
        ),
        M.black,
      );
    add(cyl(0.011, 0.011, 0.05, 'z'), M.rubber, [fx + 0.155, y + (me ? 0.035 : 0.01), z - 0.012]);
    if (me) add(cyl(0.011, 0.011, 0.05, 'z'), M.rubber, [fx - 0.16, y + 0.02, z - 0.012]);
  });
  part('brake-pedal', [0.05, -0.05, 0.46], add => {
    const z = 0.205;
    add(
      tube(
        [
          [fx - 0.06, fy - 0.03, 0.13],
          [fx + 0.02, fy - 0.03, z - 0.03],
          [fx + 0.15, fy + 0.005, z],
        ],
        0.0075,
        30,
        10,
      ),
      M.black,
    );
    add(box(0.035, 0.012, 0.05, 0.004), sc ? M.steel : M.black, [fx + 0.16, fy + 0.012, z + 0.012]);
  });

  /* ---------- final drive ---------- */
  const zc = cs * (g.wr / 2 + 0.024),
    sp = g.sprocket || [px + (cb ? 0.085 : me ? 0.1 : 0.085), py + (cb ? 0.005 : 0.012)],
    pitch = 0.0127 * (sc ? 1.25 : 1.25),
    rF = pitch / (2 * Math.sin(PI / g.sprF)),
    rR = pitch / (2 * Math.sin(PI / g.sprR));
  part(
    'rear-sprocket',
    [-0.62, 0, cs * 0.36],
    add => {
      const G = gear(rR, g.sprR, 0.006, 0.03, 0.007);
      add(G, M.dark, [0, 0, zc]);
      add(cyl(0.05, 0.05, 0.02, 'z', 32), M.black, [0, 0, zc - cs * 0.012]);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TW;
        bolt(add, [Math.cos(a) * 0.043, Math.sin(a) * 0.043, zc + cs * 0.005], 'z', 0.007);
      }
    },
    { pivot: [xr, g.Rr, 0], local: true, spin: 'r' },
  );
  part(
    'front-sprocket',
    [-0.02, -0.12, cs * 0.42],
    add => {
      add(gear(rF, g.sprF, 0.007, 0.011, 0.007), M.dark, [0, 0, zc]);
      add(cyl(0.016, 0.016, 0.012, 'z', 6), M.steel, [0, 0, zc + cs * 0.006]);
    },
    { pivot: [sp[0], sp[1], 0], local: true, spin: 'c' },
  );
  /* chain path: two tangent runs and two arcs */
  const dxs = xr - sp[0],
    dys = g.Rr - sp[1],
    L0 = Math.hypot(dxs, dys),
    th = Math.atan2(dys, dxs),
    be = Math.acos((rR - rF) / L0),
    run = Math.sqrt(L0 * L0 - (rR - rF) ** 2),
    arcR = 2 * be,
    arcF = TW - 2 * be;
  const wrapR = TW - 2 * be,
    wrapF = 2 * be,
    total = 2 * run + rR * wrapR + rF * wrapF;
  const u0 = th + PI - be,
    chainAt = d => {
      d = ((d % total) + total) % total;
      const A = th + be + PI,
        B = th - be + PI; /* tangent directions measured from each centre */
      const pt = (c, r, a) => [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r],
        a1 = th + PI - be,
        a2 = th + PI + be;
      if (d < run) {
        const p = pt(sp, rF, a1),
          q = pt([xr, g.Rr], rR, a1),
          t = d / run;
        return [lerp(p[0], q[0], t), lerp(p[1], q[1], t), Math.atan2(q[1] - p[1], q[0] - p[0])];
      }
      d -= run;
      if (d < rR * wrapR) {
        const a = a1 - d / rR;
        const p = pt([xr, g.Rr], rR, a);
        return [...p, a - PI / 2];
      }
      d -= rR * wrapR;
      if (d < run) {
        const p = pt([xr, g.Rr], rR, a2),
          q = pt(sp, rF, a2),
          t = d / run;
        return [lerp(p[0], q[0], t), lerp(p[1], q[1], t), Math.atan2(q[1] - p[1], q[0] - p[0])];
      }
      d -= run;
      const a = a2 - d / rF;
      return [...pt(sp, rF, a), a - PI / 2];
    };
  const nL = Math.floor(total / pitch / 2) * 2,
    step = total / nL;
  let chainMesh;
  part('chain', [-0.18, -0.16, cs * 0.52], (add, G) => {
    const mkLink = w => {
      const l = [],
        q = pitch / 2,
        s = poly([
          [-q - 0.0055, 0],
          [-q - 0.003, 0.0047],
          [-q + 0.003, 0.0047],
          [0, 0.0034],
          [q - 0.003, 0.0047],
          [q + 0.003, 0.0047],
          [q + 0.0055, 0],
          [q + 0.003, -0.0047],
          [q - 0.003, -0.0047],
          [0, -0.0034],
          [-q + 0.003, -0.0047],
          [-q - 0.003, -0.0047],
        ]);
      for (const k of [-1, 1])
        l.push(new T.ExtrudeGeometry(s, { depth: 0.0014, bevelEnabled: false, curveSegments: 3 }).translate(0, 0, k * w - 0.0007));
      l.push(cyl(0.0046, 0.0046, w * 1.9, 'z', 8).translate(pitch / 2, 0, 0));
      return fuse(l);
    };
    chainMesh = [0.0052, 0.0072].map(w => {
      const m = new T.InstancedMesh(mkLink(w), M.gold.clone(), nL / 2);
      m.material.name = 'chain';
      m.material.color.set(0x8d8267);
      m.castShadow = true;
      m.userData.pid = 'chain';
      m.frustumCulled = false;
      G.add(m);
      return m;
    });
  });
  const mtx = new T.Matrix4(),
    setChain = d => {
      for (let i = 0; i < nL; i++) {
        const [x, y, a] = chainAt(i * step + d);
        mtx.makeRotationZ(a).setPosition(x, y, zc);
        chainMesh[i % 2].setMatrixAt(i >> 1, mtx);
      }
      chainMesh.forEach(m => (m.instanceMatrix.needsUpdate = true));
    };
  setChain(0);
  chainMesh.forEach(m => m.computeBoundingSphere());
  part('chain-guard', [-0.18, 0.1, cs * 0.66], add => {
    const p = [
      [sp[0] - 0.07, sp[1] + 0.075],
      [xr + 0.14, g.Rr + rR + 0.03],
      [xr - 0.03, g.Rr + rR + 0.03],
      [xr - 0.05, g.Rr + rR + 0.005],
      [xr + 0.1, g.Rr + rR - 0.005],
      [sp[0] - 0.07, sp[1] + 0.045],
    ];
    add(ext(poly(p), 0.004, 0.001), M.black, [0, 0, zc + cs * 0.022]);
    add(
      ext(poly([p[0], p[1], p[2], [p[2][0], p[2][1] - 0.004], [p[1][0], p[1][1] - 0.004], [p[0][0], p[0][1] - 0.004]]), 0.03, 0.001),
      M.black,
      [0, 0, zc + cs * 0.008],
    );
  });

  /* ---------- engine: every rotating bit is real bore and stroke ---------- */
  const E = new T.Group();
  E.name = 'engine';
  const st = g.stroke / 2,
    rod_ = g.stroke * 1.72 + (sc ? 0.02 : 0),
    Rb = g.bore / 2,
    deck = st + rod_ + g.bore * (sc ? 0.32 : 0.4),
    tilt = -g.tilt * D,
    c0 = Math.cos(tilt),
    s0 = Math.sin(tilt);
  const up = h => [cx - s0 * h, cy + c0 * h],
    R0 = [0, 0, tilt],
    cw = g.bore + (sc ? 0.076 : 0.116),
    cd = g.barrel || g.bore + (sc ? 0.078 : 0.104),
    flare = t => (sc ? 1 : cb ? lerp(0.74, 1.06, Math.min(1, t * 1.25)) : t < 0.42 ? 0.8 : 1.02);
  part('crankcase', [0, -0.02, 0], add => {
    const top = cy + (sc ? 0.098 : 0.108),
      o = blob(
        [
          [cx + 0.128, cy + 0.02],
          [cx + 0.112, cy + 0.078],
          [cx + 0.072, top],
          [cx - 0.07, top],
          [cx - 0.135, cy + 0.1],
          [cx - 0.235, cy + 0.078],
          [cx - 0.262, cy + 0.01],
          [cx - 0.235, cy - 0.07],
          [cx - 0.12, cy - 0.128],
          [cx + 0.03, cy - 0.135],
          [cx + 0.105, cy - 0.085],
        ],
        0.42,
      );
    add(pillow(o, 0.178, 0.02, 4), M.engine);
    add(
      ext(
        blob(
          [
            [cx + 0.07, cy - 0.11],
            [cx - 0.19, cy - 0.1],
            [cx - 0.15, cy - 0.155],
            [cx + 0.02, cy - 0.16],
          ],
          0.3,
        ),
        0.11,
        0.01,
      ),
      M.engine,
    );
    for (let i = 0; i < 9; i++) add(box(0.004, 0.05, 0.158, 0.001), M.engine, [cx + 0.02 - i * 0.02, cy - 0.135, 0]);
    add(cyl(0.011, 0.011, 0.02, 'y', 6), M.steel, [cx - 0.06, cy - 0.165, 0.02]);
    add(box(0.03, 0.02, 0.17, 0.006), M.engine, [cx + 0.115, cy + 0.05, 0]);
  });
  const cover = (pid, z, ex, pr, c, r, extra) =>
    part(pid, ex, add => {
      add(
        pillow(
          blob(
            pr.map(q => [lerp(cx - 0.03, q[0], 1.05), lerp(cy, q[1], 1.05)]),
            0.45,
          ),
          0.058,
          0.018,
          5,
        ),
        M.cover,
        [0, 0, z * 0.092],
      );
      add(
        lathe(
          [
            [0, 0],
            [r, 0],
            [r, 0.02],
            [r * 0.95, 0.029],
            [r * 0.8, 0.033],
            [r * 0.74, 0.031],
            [r * 0.5, 0.036],
            [0, 0.037],
          ].map(([a, b]) => [a, b * z]),
          'z',
          64,
        ),
        M.cover,
        [c[0], c[1], z * 0.105],
      );
      add(ring(r * 0.955, 0.0022, 'z', 72, 8), M.alu, [c[0], c[1], z * 0.1325]);
      if (cb)
        for (let k = 0; k < 3; k++) {
          const w = (k / 3) * TW + PI / 2;
          add(cyl(0.0075, 0.0075, 0.008, 'z', 16), M.steel, [c[0] + Math.cos(w) * r * 0.84, c[1] + Math.sin(w) * r * 0.84, z * 0.139]);
        }
      const P = new T.CatmullRomCurve3(
        pr.map(p => V(p[0], p[1])),
        true,
        'catmullrom',
        0.45,
      ).getSpacedPoints(11);
      P.pop();
      P.forEach(p => {
        const q = [lerp(p.x, c[0], 0.07), lerp(p.y, c[1], 0.07), z * 0.1115];
        add(cyl(0.0075, 0.0075, 0.006, 'z', 14), M.cover, q);
        bolt(add, [q[0], q[1], q[2] + z * 0.003], 'z', 0.0045);
      });
      extra && extra(add);
    });
  cover(
    'clutch-cover',
    1,
    [0, -0.04, 0.4],
    [
      [cx + 0.108, cy + 0.0],
      [cx + 0.085, cy + 0.075],
      [cx, cy + 0.092],
      [cx - 0.11, cy + 0.106],
      [cx - 0.205, cy + 0.06],
      [cx - 0.222, cy - 0.02],
      [cx - 0.16, cy - 0.09],
      [cx - 0.02, cy - 0.1],
      [cx + 0.075, cy - 0.075],
    ],
    [cx - 0.115, cy + 0.012],
    0.083,
    add => {
      add(cyl(0.019, 0.019, 0.016, 'z', 24), M.steel, [cx + 0.048, cy - 0.055, 0.114]);
      add(cyl(0.0145, 0.0145, 0.018, 'z', 24), M.glass, [cx + 0.048, cy - 0.055, 0.115]);
      add(cyl(0.016, 0.016, 0.022, 'z', 12), M.black, [cx - 0.02, cy + 0.072, 0.115]);
      add(ext(circ(0.04), 0.02, 0.006, 30), M.cover, [cx + 0.02, cy + 0.0, 0.108]);
    },
  );
  cover(
    'alternator-cover',
    -1,
    [0, -0.04, -0.4],
    [
      [cx + 0.11, cy + 0.0],
      [cx + 0.08, cy + 0.08],
      [cx - 0.01, cy + 0.1],
      [cx - 0.1, cy + 0.075],
      [cx - 0.125, cy + 0.0],
      [cx - 0.1, cy - 0.075],
      [cx + 0.0, cy - 0.105],
      [cx + 0.08, cy - 0.075],
    ],
    [cx, cy],
    0.086,
    add => {
      add(cyl(0.02, 0.02, 0.012, 'z', 24), M.steel, [cx, cy, -0.13]);
    },
  );
  const nf = g.fins,
    h0 = sc ? 0.1 : 0.108,
    hc = deck - h0;
  part('cylinder', [0, 0.26, 0.0], add => {
    const inner = rr(cw - 0.032, cd - 0.03, 0.02, Rb + 0.001),
      G = d => {
        const q = ext(inner, d, 0.001, 26);
        q.rotateX(-PI / 2);
        return q;
      };
    add(G(hc), M.engine, [...up(h0 + hc / 2), 0], R0);
    for (let i = 0; i < nf; i++) {
      const u = i / (nf - 1),
        f = flare(u),
        at = [...up(h0 + 0.012 + (i * (hc - 0.02)) / (nf - 1)), 0],
        q = ext(rr(cw * f, cd * f, 0.03, Rb + 0.004), 0.005, 0.0012, 20);
      q.rotateX(-PI / 2);
      add(q, M.engine, at, R0);
      if (!sc && u > 0.38) {
        const e = ext(rr(cw * f + 0.0012, cd * f + 0.0012, 0.03, 0), 0.0022, 0.0004, 20);
        e.rotateX(-PI / 2);
        add(e, M.alu, at, R0);
      }
    }
    add(new T.CylinderGeometry(Rb + 0.002, Rb + 0.002, hc, 40, 1, true), M.steel, [...up(h0 + hc / 2), 0], R0);
  });
  const hh = g.head || (sc ? 0.092 : 0.078);
  part('cylinder-head', [0, 0.5, 0], add => {
    const b = ext(rr(cw - 0.026, cd - 0.026, 0.03), hh, 0.004);
    b.rotateX(-PI / 2);
    add(b, M.engine, [...up(deck + hh / 2 + 0.002), 0], R0);
    for (let i = 0; i < (sc ? 3 : 5); i++) {
      const q = ext(rr(cw + 0.01, cd + 0.01, 0.032), 0.0052, 0.0014);
      q.rotateX(-PI / 2);
      add(q, M.engine, [...up(deck + 0.01 + i * 0.013), 0], R0);
      if (!sc && i < 4) {
        const e = ext(rr(cw + 0.0112, cd + 0.0112, 0.032), 0.0022, 0.0004);
        e.rotateX(-PI / 2);
        add(e, M.alu, [...up(deck + 0.01 + i * 0.013), 0], R0);
      }
    }
    const e = up(deck + hh * 0.5);
    add(cyl(0.027, 0.027, 0.03, 'x', 24), M.engine, [e[0] + cw / 2 + 0.006, e[1] - 0.004, 0]);
    add(cyl(0.026, 0.026, 0.034, 'x', 24), M.engine, [e[0] - cw / 2 - 0.008, e[1] + 0.006, 0]);
    for (const z of [-1, 1])
      for (const x of [-1, 1])
        bolt(add, [...up(deck + hh + 0.003).map((v, i) => v + (i ? 0 : x * cw * 0.4)), z * cd * 0.4], 'y', 0.008, 0.01);
  });
  part('head-cover', [0, 0.8, 0], add => {
    const u = up(deck + hh + 0.02);
    const b = pillow(rr(cw - 0.012, cd - 0.006, 0.034), 0.044, 0.014, 4);
    b.rotateX(-PI / 2);
    add(b, sc ? M.cover : M.cover, [...u, 0], R0);
    if (!sc) {
      add(cyl(0.026, 0.026, cd - 0.01, 'z', 28), M.cover, [u[0], u[1] + 0.008, 0]);
      for (const z of [-1, 1]) {
        add(cyl(0.02, 0.02, 0.006, 'z', 24), M.steel, [u[0], u[1] + 0.008, z * (cd / 2)]);
      }
      for (const x of [-1, 1])
        add(ext(rr(0.05, 0.036, 0.008), 0.01, 0.003), M.cover, [u[0] + x * (cw / 2 - 0.016), u[1] + 0.003, 0], [0, PI / 2, 0]);
    } else {
      for (const x of [-1, 1]) add(cyl(0.02, 0.02, cd - 0.006, 'z', 24), M.cover, [u[0] + x * 0.028, u[1] + 0.006, 0]);
    }
    for (const z of [-1, 1])
      for (const x of [-1, 1]) bolt(add, [u[0] + x * (cw / 2 - 0.03), u[1] + 0.02, z * (cd / 2 - 0.022)], 'y', 0.007, 0.008);
  });
  /* moving parts, posed by setCrank */
  const mov = {},
    api_ = { stroke: 0 };
  const pistonG = part(
    'piston',
    [0.36, 0.34, 0],
    add => {
      const h = g.bore * (sc ? 0.5 : 0.62);
      add(
        lathe(
          [
            [0, h * 0.5],
            [Rb - 0.002, h * 0.5],
            [Rb - 0.0006, h * 0.48],
            [Rb - 0.0006, h * 0.38],
            [Rb - 0.0025, h * 0.375],
            [Rb - 0.0025, h * 0.345],
            [Rb - 0.0006, h * 0.34],
            [Rb - 0.0006, h * 0.25],
            [Rb - 0.0025, h * 0.245],
            [Rb - 0.0025, h * 0.215],
            [Rb - 0.0006, h * 0.21],
            [Rb - 0.0008, -h * 0.5],
            [Rb - 0.006, -h * 0.5],
            [Rb - 0.006, h * 0.1],
          ],
          'y',
          56,
        ),
        M.alu,
      );
      for (const y of [0.36, 0.23]) add(ring(Rb - 0.0008, 0.0011, 'y', 60, 6), M.dark, [0, h * y, 0]);
      add(cyl(0.0095, 0.0095, g.bore * 0.92, 'z', 20), M.steel);
    },
    { local: true },
  );
  const conG = part(
    'conrod',
    [0.36, 0.1, 0],
    add => {
      const s = blob(
        [
          [-0.013, rod_ + 0.004],
          [0, rod_ + 0.015],
          [0.013, rod_ + 0.004],
          [0.0085, rod_ * 0.75],
          [0.0125, 0.035],
          [0.027, 0.006],
          [0.016, -0.024],
          [0, -0.03],
          [-0.016, -0.024],
          [-0.027, 0.006],
          [-0.0125, 0.035],
          [-0.0085, rod_ * 0.75],
        ],
        0.5,
      );
      add(ext(s, 0.016, 0.003), M.steel);
      add(cyl(0.0125, 0.0125, 0.02, 'z', 24), M.brass, [0, rod_, 0]);
      add(cyl(0.02, 0.02, 0.0185, 'z', 24), M.dark);
    },
    { local: true },
  );
  const crG = part(
    'crankshaft',
    [0.4, -0.16, 0],
    add => {
      for (const z of [-1, 1]) {
        const w = blob(
          [
            [0.0, st + 0.024],
            [0.026, st + 0.008],
            [0.034, 0],
            [0.062, -0.02],
            [0.05, -0.055],
            [0, -0.07],
            [-0.05, -0.055],
            [-0.062, -0.02],
            [-0.034, 0],
            [-0.026, st + 0.008],
          ],
          0.5,
        );
        add(ext(w, 0.019, 0.003), M.steel, [0, 0, z * 0.022]);
        add(cyl(0.0165, 0.0165, 0.07, 'z', 24), M.steel, [0, 0, z * 0.062]);
        add(cyl(0.03, 0.03, 0.016, 'z', 28), M.dark, [0, 0, z * 0.05]);
      }
      add(cyl(0.0165, 0.0165, 0.044, 'z', 24), M.steel, [0, st, 0]);
      add(gear(0.026, 22, 0.01), M.dark, [0, 0, 0.088]);
    },
    { local: true },
  );
  const balG = part(
    'balancer',
    [0.52, -0.02, 0],
    add => {
      add(cyl(0.009, 0.009, 0.13, 'z'), M.steel);
      add(
        ext(
          blob(
            [
              [-0.028, 0],
              [-0.02, -0.026],
              [0, -0.034],
              [0.02, -0.026],
              [0.028, 0],
              [0, 0.012],
            ],
            0.4,
          ),
          0.05,
          0.004,
        ),
        M.steel,
      );
      add(gear(0.03, 28, 0.009), M.dark, [0, 0, 0.055]);
    },
    { local: true },
  );
  const rotG = part(
    'alternator',
    [0, -0.02, -0.62],
    add => {
      add(cyl(0.058, 0.058, 0.026, 'z', 48), M.dark, [0, 0, -0.07]);
      add(ext(circ(0.05, 0.02), 0.02, 0.002), M.steel, [0, 0, -0.08]);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TW;
        add(box(0.024, 0.013, 0.021, 0.003), M.copper, [Math.cos(a) * 0.036, Math.sin(a) * 0.036, -0.083], [0, 0, a]);
      }
    },
    { local: true },
  );
  const camG = part(
    'camshaft',
    [0, 0.66, 0],
    add => {
      const s = sc ? [-0.028, 0.028] : [0];
      for (const x of s) {
        add(cyl(0.0095, 0.0095, cd - 0.03, 'z'), M.steel, [x, 0, 0]);
        for (const [z, a] of sc
          ? [
              [-0.016, x > 0 ? 0.6 : -0.6],
              [0.016, x > 0 ? 0.6 : -0.6],
            ]
          : [
              [-0.016, -0.9],
              [0.016, 0.9],
            ]) {
          const l = ext(
            blob(
              [
                [0, -0.0135],
                [0.0125, -0.004],
                [0.009, 0.012],
                [0, 0.0205],
                [-0.009, 0.012],
                [-0.0125, -0.004],
              ],
              0.5,
            ),
            0.011,
            0.001,
          );
          add(l, M.steel, [x, 0, z], [0, 0, a]);
        }
        add(gear(0.03, 32, 0.005, 0.006), M.dark, [x, 0, -(cd / 2 - 0.014)]);
      }
    },
    { local: true },
  );
  const vG = part(
    'valves',
    [0, 0.4, 0.3],
    (add, G) => {
      mov.valves = [];
      for (const [x, z] of sc
        ? [
            [-0.02, -0.016],
            [-0.02, 0.016],
            [0.02, -0.016],
            [0.02, 0.016],
          ]
        : [
            [-0.02, 0],
            [0.02, 0],
          ]) {
        const a = x < 0 ? 0.32 : -0.32,
          q = new T.Group(),
          r = Rb * (sc ? 0.34 : 0.46) * (x < 0 ? 1.06 : 0.92),
          l = [],
          k = [];
        l.push(
          lathe(
            [
              [0, 0],
              [r, 0],
              [r, 0.002],
              [r * 0.55, 0.006],
              [0.0032, 0.02],
              [0.0028, 0.078],
              [0, 0.078],
            ],
            'y',
            32,
          ),
        );
        k.push(helix([0, 0.042, 0], [0, 0.074, 0], 0.0095, 0.0016, 5));
        k.push(cyl(0.0115, 0.0115, 0.003, 'y', 20).translate(0, 0.075, 0));
        for (const [L, m] of [
          [l, M.steel],
          [k, M.brass],
        ]) {
          const M_ = new T.Mesh(fuse(L), m);
          M_.userData.pid = 'valves';
          M_.castShadow = true;
          q.add(M_);
        }
        q.position.set(x, 0, z);
        q.rotation.z = a;
        q.userData = { x, a };
        G.add(q);
        mov.valves.push(q);
      }
    },
    { local: true },
  );
  part('timing-chain', [0, 0.3, -0.5], add => {
    const z = -(cd / 2 - 0.014),
      H = deck + hh * 0.55;
    const P = [],
      r = 0.024;
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      P.push(t < 0.5 ? up(lerp(0, H, t * 2)).map((v, k) => v + (k ? 0 : r)) : up(lerp(H, 0, t * 2 - 1)).map((v, k) => v + (k ? 0 : -r)));
    }
    add(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(
          P.map(p => V(p[0], p[1], z)),
          true,
        ),
        160,
        0.0035,
        6,
        true,
      ),
      M.gold,
    );
    add(
      tube(
        [
          [...up(0.05).map((v, k) => v + (k ? 0 : -0.032)), z],
          [...up(H * 0.5).map((v, k) => v + (k ? 0 : -0.029)), z],
          [...up(H - 0.02).map((v, k) => v + (k ? 0 : -0.032)), z],
        ],
        0.004,
        20,
        6,
      ),
      M.plastic,
    );
  });
  part('spark-plug', [0.1, 0.62, 0.46], add => {
    const u = up(deck + 0.03),
      a = -0.9;
    const q = p => {
      p.rotateX(1.05);
      return p;
    };
    const c = [u[0] + 0.012, u[1], cd / 2 - 0.03];
    const o = (h, k) => [c[0], c[1] + Math.cos(1.05) * h, c[2] + Math.sin(1.05) * h];
    add(q(cyl(0.0055, 0.0055, 0.02)), M.steel, o(0));
    add(q(cyl(0.0095, 0.0095, 0.012, 'y', 6)), M.steel, o(0.016));
    add(q(cyl(0.0062, 0.0068, 0.03)), M.pin, o(0.036));
    add(q(cyl(0.0095, 0.0085, 0.035)), M.rubber, o(0.066));
    add(tube([o(0.08), [c[0] - 0.02, c[1] + 0.085, c[2] + 0.07], [c[0] - 0.09, c[1] + 0.12, 0.03]], 0.0036, 30, 8), M.wire);
  });
  const [clx, cly] = g.clutch || [-0.115, 0.012];
  part('clutch-pack', [0, -0.06, 0.66], add => {
    const z = 0.088;
    add(ext(circ(0.058, 0.02), 0.006, 0.001, 40), M.alu, [cx + clx, cy + cly, z - 0.006]);
    add(gear(0.064, 62, 0.009, 0.02), M.dark, [cx + clx, cy + cly, z - 0.014]);
    for (let i = 0; i < 7; i++)
      add(ext(circ(0.051, 0.034), 0.0022, 0.0004, 40), i % 2 ? M.steel : M.brass, [cx + clx, cy + cly, z + i * 0.0034]);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TW;
      add(
        helix(
          [cx + clx + Math.cos(a) * 0.024, cy + cly + Math.sin(a) * 0.024, z + 0.012],
          [cx + clx + Math.cos(a) * 0.024, cy + cly + Math.sin(a) * 0.024, z + 0.034],
          0.0062,
          0.0014,
          5,
        ),
        M.steel,
      );
    }
  });
  const boxA = [cx + clx, cy + cly],
    boxB = [sp[0], sp[1]];
  const gA = part(
    'gearbox-input',
    [-0.18, 0.16, 0.34],
    add => {
      add(cyl(0.0095, 0.0095, 0.17, 'z'), M.steel);
      const n = sc ? 6 : 5;
      for (let i = 0; i < n; i++)
        add(gear(0.016 + i * 0.0026, 13 + i * 3, 0.0115, 0.008, 0.003), M.steel, [0, 0, -0.052 + i * (0.104 / (n - 1))]);
    },
    { pivot: [...boxA, 0], local: true, spin: 'i' },
  );
  part(
    'gearbox-output',
    [-0.24, 0.02, 0.3],
    add => {
      add(cyl(0.0105, 0.0105, 0.19, 'z'), M.steel);
      const n = sc ? 6 : 5;
      for (let i = 0; i < n; i++)
        add(gear(0.037 - i * 0.0026, 36 - i * 3, 0.0115, 0.009, 0.003), M.dark, [0, 0, -0.052 + i * (0.104 / (n - 1))]);
    },
    { pivot: [...boxB, 0], local: true, spin: 'c' },
  );
  part('oil-filter', [0.06, -0.16, 0.54], add => {
    const x = cx + 0.035,
      y = cy - 0.06;
    add(cyl(0.024, 0.024, 0.04, 'z', 32), M.paper, [x, y, 0.06]);
    for (let i = 0; i < 24; i++)
      add(
        box(0.002, 0.006, 0.036, 0.0005),
        M.paper,
        [x + Math.cos((i / 24) * TW) * 0.0245, y + Math.sin((i / 24) * TW) * 0.0245, 0.06],
        [0, 0, (i / 24) * TW + PI / 2],
      );
    for (const z of [0.04, 0.08]) add(ext(circ(0.026, 0.009), 0.002, 0.0004, 28), M.dark, [x, y, z]);
  });
  part('starter-motor', [0.22, 0.12, -0.18], add => {
    const x = cx + 0.055 - 0.15,
      y = cy + 0.128;
    add(cyl(0.026, 0.026, 0.085, 'z', 28), M.black, [x, y, -0.005]);
    add(cyl(0.024, 0.02, 0.014, 'z', 28), M.steel, [x, y, -0.054]);
    add(cyl(0.006, 0.006, 0.02, 'z', 12), M.steel, [x, y, -0.07]);
    add(gear(0.009, 11, 0.012, 0.003, 0.003), M.steel, [x, y, -0.076]);
  });

  /* ---------- breathing ---------- */
  const ih = up(deck + hh * 0.5),
    ix = ih[0] - cw / 2 - 0.02,
    iy = ih[1] + 0.006;
  part('throttle-body', [-0.12, 0.44, 0.34], add => {
    add(cyl(0.026, 0.026, 0.03, 'x', 24), M.rubber, [ix - 0.012, iy, 0]);
    add(cyl(0.029, 0.029, 0.05, 'x', 28), M.alu, [ix - 0.05, iy, 0]);
    add(cyl(0.0275, 0.0275, 0.012, 'x', 28), M.black, [ix - 0.08, iy, 0]);
    add(box(0.034, 0.04, 0.024, 0.006), M.black, [ix - 0.05, iy, 0.038]);
    add(rod([ix - 0.02, iy + 0.02, 0], [ix - 0.04, iy + 0.055, 0], 0.008), M.black);
    add(cyl(0.0165, 0.0165, 0.012, 'z', 24), M.steel, [ix - 0.05, iy, -0.034]);
  });
  if (!sc)
    part('throttle-cover', [-0.14, 0.4, 0.44], add => {
      for (const z of [-1, 1]) {
        const c = me ? [ix - 0.055, iy - 0.012] : [ix - 0.062, iy - 0.006];
        add(pillow(rr(me ? 0.066 : 0.092, me ? 0.088 : 0.058, 0.014), 0.026, 0.008), me ? M.alu : M.plastic, [c[0], c[1], z * 0.072]);
        for (let i = 0; i < 2; i++) add(box(me ? 0.046 : 0.06, 0.0035, 0.004, 0.001), M.dark, [c[0], c[1] - 0.016 + i * 0.01, z * 0.0855]);
      }
      add(cyl(0.036, 0.036, 0.07, 'z', 28), M.plastic, [ix - 0.07, iy - 0.085, 0.045]);
      add(cyl(0.028, 0.028, 0.004, 'z', 24), M.satin, [ix - 0.07, iy - 0.085, 0.082]);
    });
  const ab = me ? [-0.21, 0.6] : cb ? [-0.225, 0.625] : [-0.1, 0.695];
  part('airbox', [-0.26, 0.36, 0.0], add => {
    add(box(sc ? 0.21 : 0.17, sc ? 0.1 : 0.2, 0.19, 0.02), M.plastic, [ab[0], ab[1], 0]);
    add(cyl(0.028, 0.028, 0.05, 'x', 24), M.rubber, [ix - 0.105, lerp(iy, ab[1], 0.3), 0]);
    for (let i = 0; i < 4; i++) add(box(sc ? 0.15 : 0.09, 0.004, 0.152, 0.001), M.satin, [ab[0], ab[1] - 0.03 + i * 0.02, 0]);
  });
  part('air-filter', [-0.3, 0.4, 0.52], add => {
    add(box(0.1, 0.1, 0.03, 0.004), M.plastic, [ab[0], ab[1], 0.02]);
    for (let i = 0; i < 15; i++) add(box(0.0028, 0.088, 0.034, 0.0008), M.paper, [ab[0] - 0.042 + i * 0.006, ab[1], 0.02]);
  });
  const ex0 = [ih[0] + cw / 2 + 0.018, ih[1] - 0.006];
  const head = cb
    ? [
        [ex0[0], ex0[1], 0],
        [ex0[0] + 0.035, ex0[1] - 0.008, 0.012],
        [ex0[0] + 0.07, ex0[1] - 0.06, 0.045],
        [ex0[0] + 0.07, 0.47, 0.085],
        [ex0[0] + 0.045, 0.33, 0.115],
        [ex0[0] - 0.04, 0.255, 0.135],
        [-0.06, 0.245, 0.145],
        [-0.2, 0.268, 0.155],
      ]
    : me
      ? [
          [ex0[0], ex0[1], 0],
          [ex0[0] + 0.045, ex0[1] - 0.006, 0.012],
          [ex0[0] + 0.085, ex0[1] - 0.06, 0.045],
          [ex0[0] + 0.075, 0.42, 0.09],
          [ex0[0] + 0.035, 0.27, 0.125],
          [ex0[0] - 0.05, 0.215, 0.148],
          [-0.12, 0.218, 0.158],
          [-0.38, 0.236, 0.165],
        ]
      : [
          [ex0[0], ex0[1], 0],
          [ex0[0] + 0.045, ex0[1] - 0.01, 0.01],
          [ex0[0] + 0.085, ex0[1] - 0.07, 0.035],
          [ex0[0] + 0.06, 0.46, 0.08],
          [ex0[0] - 0.02, 0.335, 0.125],
          [-0.06, 0.315, 0.14],
          [-0.18, 0.36, 0.148],
          [-0.27, 0.435, 0.15],
        ];
  part('exhaust-header', [0.3, -0.18, 0.3], add => {
    add(tube(head, sc ? 0.0225 : 0.0275, 120, 22), M.header);
    if (!sc) {
      const q = head.length,
        a = V(...head[q - 3]),
        b = V(...head[q - 1]),
        L = a.distanceTo(b),
        G = new T.LatheGeometry(
          [
            [0.0285, 0],
            [0.0345, 0.02],
            [0.036, 0.1],
            [0.036, 0.92],
            [0.0345, 1],
            [0.028, 1],
          ].map(([r, u]) => new T.Vector2(r, u * L)),
          36,
        );
      G.applyMatrix4(new T.Matrix4().compose(a, new T.Quaternion().setFromUnitVectors(V(0, 1), b.clone().sub(a).normalize()), V(1, 1, 1)));
      add(G, X.bright ? M.chrome : M.exhaust);
      for (const u of [0.2, 0.75]) {
        const p = a.clone().lerp(b, u);
        add(cyl(0.0065, 0.0065, 0.006, 'z', 14), M.steel, [p.x, p.y + 0.004, p.z + 0.037]);
      }
    }
    add(ext(rr(0.07, 0.05, 0.02), 0.008, 0.002), M.steel, [ex0[0] - 0.004, ex0[1], 0], [0, PI / 2, 0]);
    const h = head[head.length - 2];
    add(cyl(0.0055, 0.0055, 0.03, 'y', 8), M.steel, [h[0], h[1] + 0.03, h[2]]);
  });
  part('silencer', [-0.18, -0.1, 0.62], add => {
    const mk = (a, b, pr, m, seg = 40) => {
      const A = V(...a),
        B = V(...b),
        L = A.distanceTo(B),
        G = new T.LatheGeometry(
          pr.map(([r, t]) => new T.Vector2(r, t * L)),
          seg,
        );
      G.applyMatrix4(new T.Matrix4().compose(A, new T.Quaternion().setFromUnitVectors(V(0, 1), B.clone().sub(A).normalize()), V(1, 1, 1)));
      add(G, m);
    };
    const a = head[head.length - 1];
    if (X.sil) {
      const b = X.sil,
        sp_ = id === 'speed400',
        hu = id === 'hunter350',
        fat = sp_ ? 0.058 : hu ? 0.057 : 0.05;
      mk(
        a,
        b,
        [
          [0.021, -0.02],
          [0.026, 0],
          [fat * 0.92, 0.14],
          [fat, 0.24],
          [fat, 0.9],
          [fat * 0.9, 0.96],
          [0.027, 1],
          [0.02, 1],
          [0.02, 0.9],
        ],
        M.exhaust,
      );
      const an = Math.atan2(b[1] - a[1], b[0] - a[0]) - PI;
      if (sp_ || hu) {
        add(
          ext(rr(0.2, 0.05, 0.018), 0.004, 0.001),
          M.black,
          [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.006, (a[2] + b[2]) / 2 + fat + 0.003],
          [0, -0.03, an],
        );
        mk(
          [lerp(a[0], b[0], 0.94), lerp(a[1], b[1], 0.94), lerp(a[2], b[2], 0.94)],
          b,
          [
            [fat * 1.03, 0],
            [fat * 1.0, 0.6],
            [0.03, 1.03],
          ],
          M.black,
        );
      } else
        for (const u of [0.24, 0.9]) {
          const c = [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)],
            q = ring(fat + 0.0005, 0.0025, 'x', 44, 6);
          q.rotateZ(an);
          add(q, M.steel, c);
        }
    } else if (cb) {
      const b = [-0.79, 0.52, 0.212];
      mk(
        a,
        b,
        [
          [0.03, -0.03],
          [0.037, 0],
          [0.047, 0.16],
          [0.057, 0.34],
          [0.0605, 0.5],
          [0.0605, 0.92],
          [0.057, 0.97],
          [0.04, 1],
          [0.026, 1],
          [0.024, 0.9],
        ],
        M.exhaust,
        56,
      );
      for (let i = 0; i < 4; i++) {
        const u = 0.13 + i * 0.045,
          q = ring(0.0485 + i * 0.003, 0.0028, 'x', 44, 8);
        q.rotateZ(Math.atan2(b[1] - a[1], b[0] - a[0]) - PI);
        add(q, M.dark, [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)]);
      }
      const h1 = [lerp(a[0], b[0], 0.28), lerp(a[1], b[1], 0.28), 0.215],
        h2 = [lerp(a[0], b[0], 0.7), lerp(a[1], b[1], 0.7), 0.232];
      h1;
      h2;
      mk(
        [lerp(a[0], b[0], 0.97), lerp(a[1], b[1], 0.97), lerp(a[2], b[2], 0.97)],
        b,
        [
          [0.0605, 0],
          [0.0625, 0.4],
          [0.05, 1],
        ],
        M.dark,
      );
    } else if (me) {
      const b = [-0.925, 0.262, 0.192];
      mk(
        a,
        b,
        [
          [0.028, -0.03],
          [0.036, 0],
          [0.048, 0.05],
          [0.0525, 0.1],
          [0.0525, 0.94],
          [0.049, 0.985],
          [0.034, 1],
          [0.026, 1],
          [0.024, 0.9],
        ],
        M.exhaust,
        56,
      );
      for (const u of [0.07, 0.95]) {
        const q = ring(0.0515, 0.003, 'x', 48, 8);
        add(q, M.dark, [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)]);
      }
      for (const u of [0.35]) add(cyl(0.007, 0.007, 0.006, 'z', 14), M.steel, [lerp(a[0], b[0], u), 0.25, lerp(a[2], b[2], u) + 0.052]);
    } else {
      for (const [y, z] of [
        [0, 0],
        [-0.062, 0.012],
      ]) {
        const p = [a[0] - 0.01, a[1] + 0.02 + y, a[2] + 0.008 + z],
          b = [-0.71, 0.575 + y, 0.178 + z];
        mk(
          p,
          b,
          [
            [0.02, -0.05],
            [0.028, 0],
            [0.034, 0.06],
            [0.034, 0.93],
            [0.031, 0.98],
            [0.021, 1],
            [0.018, 1],
            [0.018, 0.9],
          ],
          M.exhaust,
        );
        mk(
          [lerp(p[0], b[0], 0.9), lerp(p[1], b[1], 0.9), lerp(p[2], b[2], 0.9)],
          b,
          [
            [0.0355, 0],
            [0.0355, 0.8],
            [0.03, 1.02],
            [0.02, 1.02],
          ],
          M.black,
        );
      }
      const s = ext(rr(0.27, 0.1, 0.03), 0.004, 0.0015);
      add(s, M.black, [-0.45, 0.47, 0.212], [0, -0.03, -0.3]);
      add(box(0.08, 0.1, 0.03, 0.012), M.exhaust, [a[0] + 0.01, a[1] - 0.008, a[2] + 0.005], [0, 0, -0.3]);
    }
    add(
      ext(
        blob(
          [
            [-0.015, 0],
            [0.015, 0],
            [0.02, 0.12],
            [-0.01, 0.12],
          ],
          0.2,
        ),
        0.006,
        0.001,
      ),
      M.black,
      [cb ? -0.5 : me ? -0.52 : -0.44, cb ? 0.36 : me ? 0.3 : 0.55, 0.14],
    );
  });
  if (sc)
    part('radiator', [0.4, 0.16, 0], add => {
      const x = 0.285,
        y = 0.62,
        a = [0, 0, 0.12];
      add(box(0.028, 0.24, 0.2, 0.004), M.black, [x, y, 0], a);
      for (let i = 0; i < 24; i++)
        add(box(0.03, 0.0016, 0.172, 0.0004), M.dark, [x + Math.sin(-0.12) * (-0.1 + i * 0.0088), y - 0.1 + i * 0.0088, 0], a);
      for (const z of [-1, 1]) add(box(0.034, 0.23, 0.018, 0.006), M.plastic, [x, y, z * 0.1], a);
      add(ring(0.072, 0.006, 'x', 40, 8), M.plastic, [x - 0.03, y, 0]);
      for (let i = 0; i < 7; i++) {
        const w = (i / 7) * TW;
        add(box(0.004, 0.06, 0.022, 0.001), M.plastic, [x - 0.03, y + Math.cos(w) * 0.034, Math.sin(w) * 0.034], [w, 0.4, 0]);
      }
      add(
        tube(
          [
            [x, y + 0.1, 0.09],
            [x - 0.06, y + 0.1, 0.07],
            [ih[0] + 0.02, ih[1] - 0.02, 0.05],
          ],
          0.011,
          20,
          10,
        ),
        M.rubber,
      );
      add(
        tube(
          [
            [x, y - 0.1, -0.09],
            [x - 0.05, y - 0.15, -0.09],
            [cx + 0.06, cy + 0.02, -0.1],
          ],
          0.011,
          20,
          10,
        ),
        M.rubber,
      );
    });
  if (X.sump)
    part('sump-guard', [0.24, -0.3, 0], add => {
      const p = cb
        ? [
            [0.282, 0.305],
            [0.262, 0.24],
            [0.19, 0.207],
            [-0.03, 0.204],
          ]
        : [
            [0.25, 0.47],
            [0.262, 0.35],
            [0.19, 0.268],
            [-0.07, 0.258],
          ];
      const G = loft(
        p.map(([x, y], i) => [x, y, [0.06, 0.085, 0.095, 0.08][i], 0.003, 0.003]),
        { p: 0.3, n: 24, K: 30 },
      );
      const c = new T.CatmullRomCurve3(p.map(q => V(q[0], q[1], 0))),
        pts = c.getPoints(30),
        s = new T.Shape();
      pts.forEach((q, i) => (i ? s.lineTo(q.x, q.y) : s.moveTo(q.x, q.y)));
      [...pts].reverse().forEach((q, i) => {
        const n = c.getTangent(1 - i / 30);
        s.lineTo(q.x + n.y * -0.005, q.y + n.x * 0.005);
      });
      const gw = cb ? 0.15 : 0.19;
      add(ext(s, gw, 0.002), M.sump);
      for (const z of [-1, 1]) add(ext(s, 0.012, 0.002), M.black, [0.004, -0.004, z * (gw / 2 + 0.004)]);
      for (let i = 0; i < 4; i++) add(box(0.05, 0.004, 0.012, 0.002), M.black, [0.1 - i * 0.001, cb ? 0.2 : 0.255, -0.06 + i * 0.04]);
      G.dispose();
    });

  /* ---------- electrics ---------- */
  part('battery', [-0.16, 0.24, -0.52], add => {
    const p = cb ? [-0.3, 0.64, 0] : me ? [-0.31, 0.6 + up_ * 0.6, 0] : [-0.36, id === 'speed400' ? 0.675 : 0.7, 0];
    add(box(0.115, me || cb ? 0.1 : 0.085, 0.072, 0.006), M.black, p);
    add(box(0.117, 0.014, 0.074, 0.004), M.satin, [p[0], p[1] + 0.045, p[2]]);
    for (const [z, m] of [
      [-0.022, M.red],
      [0.022, M.steel],
    ])
      add(cyl(0.0065, 0.0065, 0.014, 'y', 6), m, [p[0] + 0.04, p[1] + 0.056, z]);
  });
  part('ecu', [-0.34, 0.46, -0.4], add => {
    const p = cb ? [-0.46, 0.775, 0] : me ? [-0.44, 0.735 + up_, 0] : [-0.5, id === 'speed400' ? 0.77 : 0.8, 0];
    add(box(0.1, 0.022, 0.075, 0.005), M.alu, p);
    for (let i = 0; i < 7; i++) add(box(0.09, 0.004, 0.003, 0.001), M.alu, [p[0], p[1] + 0.012, -0.027 + i * 0.009]);
    add(box(0.024, 0.024, 0.055, 0.004), M.black, [p[0] - 0.058, p[1], 0]);
  });
  part('horn', [0.5, 0.06, -0.26], add => {
    const p = [cb ? 0.315 : me ? 0.335 : 0.31, cb ? 0.6 : me ? 0.6 : 0.78, cb || me ? -0.07 : -0.1];
    add(cyl(0.041, 0.036, 0.022, 'x', 36), M.black, p);
    add(cyl(0.022, 0.022, 0.01, 'x', 28), M.chrome, [p[0] + 0.013, p[1], p[2]]);
  });

  /* ---------- bodywork ---------- */
  const tank = X.tank || TK[fam];
  part('fuel-tank', [0.02, 0.58, 0], add => {
    add(loft(tank, { n: 72, K: 90 }), M.paint);
    if (X.trim)
      for (const s of [-1, 1]) {
        const o = { K: 60, grow: 0.0009 };
        if (X.trim === 'band') {
          add(loft(tank, { ...o, n: 10, u0: 0.12, u1: 0.88, a0: s * 86 * D, a1: s * 104 * D }), M.accent);
          add(loft(tank, { ...o, n: 5, u0: 0.34, u1: 0.62, a0: s * 90 * D, a1: s * 99 * D, grow: 0.0024 }), M.chrome);
        }
        if (X.trim === 'line') {
          for (const [a, b] of [
            [60, 61.6],
            [116, 117.6],
          ])
            add(loft(tank, { ...o, n: 2, u0: 0.14, u1: 0.88, a0: s * a * D, a1: s * b * D, grow: 0.0011 }), M.pin);
          add(loft(tank, { ...o, n: 5, K: 24, u0: 0.42, u1: 0.56, a0: s * 86 * D, a1: s * 92 * D, grow: 0.0022 }), M.pin);
          add(loft(tank, { ...o, n: 16, K: 24, u0: 0.66, u1: 0.86, a0: s * 74 * D, a1: s * 118 * D, grow: 0.004 }), M.rubber);
        }
        if (X.trim === 'block') {
          add(loft(tank, { ...o, n: 24, u0: 0.46, u1: 0.92, a0: s * 62 * D, a1: s * 128 * D, shear: -0.12 }), M.accent);
          add(loft(tank, { ...o, n: 6, K: 16, u0: 0.3, u1: 0.44, a0: s * 80 * D, a1: s * 92 * D, grow: 0.0026 }), M.chrome);
        }
      }
    else if (cb)
      for (const s of [-1, 1]) {
        const o = { n: 14, K: 60, grow: 0.0009 };
        add(loft(tank, { ...o, u0: 0.13, u1: 0.86, a0: s * 97 * D, a1: s * 146 * D, shear: 0 }), M.accent);
        add(loft(tank, { ...o, n: 3, u0: 0.13, u1: 0.86, a0: s * 93 * D, a1: s * 95 * D, grow: 0.0011 }), M.pin);
        add(loft(tank, { ...o, n: 5, u0: 0.3, u1: 0.62, a0: s * 66 * D, a1: s * 74 * D, grow: 0.0018 }), M.chrome);
      }
    else if (me)
      for (const s of [-1, 1]) {
        add(loft(tank, { n: 20, K: 60, grow: 0.0009, u0: 0.14, u1: 0.9, a0: s * 128 * D, a1: s * 152 * D }), M.accent);
        add(loft(tank, { n: 3, K: 60, grow: 0.0012, u0: 0.14, u1: 0.9, a0: s * 125.5 * D, a1: s * 126.6 * D }), M.pin);
        add(loft(tank, { n: 8, K: 30, grow: 0.0022, u0: 0.3, u1: 0.52, a0: s * 74 * D, a1: s * 86 * D }), M.chrome);
      }
    else if (sc)
      for (const s of [-1, 1]) {
        add(loft(tank, { n: 40, K: 20, grow: 0.0009, u0: 0.4, u1: 0.56, a0: s * 6 * D, a1: s * 150 * D, shear: -0.18 }), M.accent);
        add(loft(tank, { n: 18, K: 26, grow: 0.0028, u0: 0.62, u1: 0.86, a0: s * 74 * D, a1: s * 122 * D }), M.rubber);
        add(loft(tank, { n: 6, K: 12, grow: 0.0028, u0: 0.335, u1: 0.43, a0: s * 78 * D, a1: s * 92 * D }), M.chrome);
      }
    add(
      tube(
        [
          [0.3, tank[2][1] - tank[2][4] + 0.004, 0],
          [0.1, tank[4][1] - tank[4][4] - 0.0, 0],
          [-0.05, 0.795, 0],
        ],
        0.006,
        20,
        8,
      ),
      M.paint,
    );
  });
  const cap =
    X.tank === T_CL
      ? [0.12, 0.99, 0]
      : X.tank === T_HU
        ? [0.17, 0.972, 0]
        : X.tank === T_SP
          ? [0.17, 0.996, 0]
          : cb
            ? [0.165, 1.003, 0]
            : me
              ? [0.15, 0.986, 0]
              : [0.18, 1.022, 0];
  part('fuel-cap', [0.02, 0.86, 0], add => {
    add(cyl(0.036, 0.038, 0.012, 'y', 48), cb ? M.dark : me ? M.chrome : M.alu, cap);
    add(cyl(0.028, 0.031, 0.008, 'y', 48), M.alu, [cap[0], cap[1] + 0.009, cap[2]]);
    add(box(0.03, 0.004, 0.012, 0.002), M.black, [cap[0], cap[1] + 0.014, cap[2]]);
    for (let i = 0; i < 6; i++)
      bolt(add, [cap[0] + Math.cos((i / 6) * TW) * 0.0325, cap[1] + 0.006, cap[2] + Math.sin((i / 6) * TW) * 0.0325], 'y', 0.0032, 0.004);
  });
  part('fuel-pump', [0.1, 0.3, 0.36], add => {
    const y = 0.81;
    add(ext(circ(0.042), 0.006, 0.001, 36), M.steel, [0.04, y - 0.02, 0], [PI / 2, 0, 0]);
    add(cyl(0.026, 0.026, 0.075, 'y', 28), M.plastic, [0.04, y + 0.02, 0]);
    add(cyl(0.017, 0.017, 0.06, 'y', 20), M.paper, [0.075, y + 0.015, 0.0]);
    add(
      tube(
        [
          [0.04, y + 0.055, 0],
          [0.0, y + 0.07, 0.02],
          [-0.03, y + 0.05, 0.05],
        ],
        0.003,
        14,
        6,
      ),
      M.steel,
    );
    add(ball(0.012, 12), M.brass, [-0.032, y + 0.05, 0.052], null, [1.8, 0.6, 1]);
  });
  const rib = (k, a) => t => (Math.cos(t * TW * k) > 0.82 ? -a : 0);
  if (X.seat) {
    const pad = (n, ex, s, k, u0 = 0.22, u1 = 0.88) =>
      part(n, ex, add =>
        add(loft(s, { n: 56, K: 120, rib: k ? (t, a) => (Math.cos(a) > 0.28 && t > u0 && t < u1 ? rib(k, 0.003)(t) : 0) : null }), M.seat),
      );
    if (X.seat === 'step')
      pad(
        'seat',
        [-0.1, 0.52, 0],
        [
          [-0.06, 0.8, 0.038, 0.016, 0.018, 0.7],
          [-0.08, 0.803, 0.066, 0.03, 0.035, 0.6],
          [-0.17, 0.79, 0.1, 0.026, 0.046, 0.5],
          [-0.27, 0.786, 0.128, 0.026, 0.048, 0.48],
          [-0.38, 0.794, 0.134, 0.03, 0.05, 0.48],
          [-0.46, 0.816, 0.124, 0.038, 0.056, 0.5],
          [-0.6, 0.832, 0.114, 0.034, 0.05, 0.48],
          [-0.71, 0.842, 0.098, 0.028, 0.044, 0.52],
          [-0.75, 0.846, 0.07, 0.016, 0.03, 0.62],
          [-0.758, 0.846, 0.02, 0.006, 0.01, 0.7],
        ],
        15,
      );
    if (X.seat === 'saddle') {
      pad(
        'seat',
        [-0.1, 0.52, 0],
        [
          [-0.11, 0.8, 0.03, 0.012, 0.014, 0.8],
          [-0.13, 0.802, 0.07, 0.03, 0.032, 0.72],
          [-0.21, 0.792, 0.116, 0.026, 0.042, 0.62],
          [-0.3, 0.786, 0.15, 0.025, 0.044, 0.58],
          [-0.39, 0.794, 0.146, 0.03, 0.044, 0.6],
          [-0.44, 0.808, 0.1, 0.03, 0.04, 0.7],
          [-0.455, 0.81, 0.03, 0.012, 0.014, 0.8],
        ],
        0,
      );
      pad(
        'pillion-seat',
        [-0.26, 0.62, 0],
        [
          [-0.485, 0.838, 0.04, 0.012, 0.016, 0.8],
          [-0.5, 0.842, 0.098, 0.026, 0.032, 0.66],
          [-0.6, 0.846, 0.118, 0.03, 0.036, 0.6],
          [-0.7, 0.852, 0.108, 0.026, 0.034, 0.64],
          [-0.735, 0.854, 0.04, 0.012, 0.016, 0.8],
        ],
        0,
      );
      part('seat-springs', [-0.1, 0.3, 0], add => {
        for (const z of [-1, 1]) add(helix([-0.37, 0.742, z * 0.085], [-0.385, 0.775, z * 0.085], 0.019, 0.0034, 4), M.chrome);
      });
    }
    if (X.seat === 'bench')
      pad(
        'seat',
        [-0.1, 0.52, 0],
        [
          [-0.11, 0.8, 0.03, 0.012, 0.014, 0.75],
          [-0.13, 0.802, 0.072, 0.03, 0.034, 0.62],
          [-0.22, 0.792, 0.122, 0.026, 0.048, 0.5],
          [-0.33, 0.79, 0.142, 0.028, 0.052, 0.48],
          [-0.46, 0.806, 0.136, 0.036, 0.056, 0.5],
          [-0.62, 0.828, 0.124, 0.034, 0.052, 0.5],
          [-0.73, 0.84, 0.104, 0.026, 0.042, 0.56],
          [-0.76, 0.844, 0.04, 0.01, 0.016, 0.7],
        ],
        20,
      );
    if (X.seat === 'scoop')
      pad(
        'seat',
        [-0.1, 0.52, 0],
        [
          [-0.095, 0.79, 0.03, 0.012, 0.014, 0.75],
          [-0.115, 0.79, 0.066, 0.028, 0.032, 0.6],
          [-0.2, 0.772, 0.108, 0.024, 0.046, 0.5],
          [-0.3, 0.766, 0.132, 0.025, 0.05, 0.48],
          [-0.4, 0.784, 0.128, 0.036, 0.054, 0.5],
          [-0.5, 0.822, 0.112, 0.034, 0.056, 0.5],
          [-0.62, 0.838, 0.1, 0.026, 0.044, 0.52],
          [-0.7, 0.846, 0.07, 0.014, 0.026, 0.62],
          [-0.708, 0.846, 0.02, 0.006, 0.01, 0.7],
        ],
        16,
      );
    if (X.seat === 'sport') {
      pad(
        'seat',
        [-0.08, 0.52, 0],
        [
          [-0.05, 0.826, 0.03, 0.012, 0.014, 0.75],
          [-0.07, 0.826, 0.062, 0.026, 0.032, 0.6],
          [-0.16, 0.796, 0.094, 0.022, 0.044, 0.5],
          [-0.26, 0.782, 0.124, 0.023, 0.048, 0.48],
          [-0.36, 0.794, 0.124, 0.03, 0.05, 0.5],
          [-0.415, 0.81, 0.1, 0.026, 0.05, 0.6],
          [-0.425, 0.81, 0.03, 0.01, 0.02, 0.7],
        ],
        12,
      );
      pad(
        'pillion-seat',
        [-0.26, 0.62, 0],
        [
          [-0.43, 0.836, 0.03, 0.012, 0.02, 0.7],
          [-0.445, 0.838, 0.098, 0.024, 0.045, 0.55],
          [-0.55, 0.85, 0.098, 0.026, 0.046, 0.5],
          [-0.65, 0.866, 0.082, 0.02, 0.036, 0.55],
          [-0.69, 0.872, 0.03, 0.006, 0.012, 0.7],
        ],
        9,
      );
    }
  } else if (cb)
    part('seat', [-0.1, 0.52, 0], add => {
      const s = [
        [-0.12, 0.82, 0.03, 0.014, 0.02, 0.7],
        [-0.135, 0.822, 0.072, 0.032, 0.05, 0.6],
        [-0.2, 0.806, 0.104, 0.026, 0.062, 0.5],
        [-0.29, 0.8, 0.13, 0.024, 0.068, 0.46],
        [-0.41, 0.806, 0.138, 0.03, 0.07, 0.46],
        [-0.5, 0.826, 0.132, 0.042, 0.078, 0.46],
        [-0.62, 0.842, 0.12, 0.04, 0.07, 0.46],
        [-0.74, 0.856, 0.104, 0.034, 0.054, 0.48],
        [-0.795, 0.862, 0.078, 0.022, 0.034, 0.58],
        [-0.804, 0.862, 0.03, 0.008, 0.012, 0.7],
      ];
      add(loft(s, { n: 56, K: 150, rib: (t, a) => (Math.cos(a) > 0.25 && t > 0.22 && t < 0.92 ? rib(16, 0.0035)(t) : 0) }), M.seat);
      for (const z of [-1, 1])
        add(
          tube(
            [
              [-0.14, 0.8, z * 0.076],
              [-0.29, 0.776, z * 0.134],
              [-0.45, 0.79, z * 0.139],
              [-0.74, 0.846, z * 0.106],
            ],
            0.0032,
            50,
            8,
          ),
          M.stitch,
        );
    });
  else if (me) {
    part('seat', [-0.1, 0.52, 0], add => {
      const s = [
        [-0.15, 0.775, 0.03, 0.014, 0.02, 0.75],
        [-0.165, 0.78, 0.07, 0.034, 0.05, 0.62],
        [-0.23, 0.752, 0.118, 0.026, 0.066, 0.5],
        [-0.32, 0.74, 0.156, 0.025, 0.082, 0.46],
        [-0.41, 0.744, 0.162, 0.03, 0.092, 0.46],
        [-0.49, 0.772, 0.146, 0.04, 0.1, 0.48],
        [-0.53, 0.784, 0.11, 0.03, 0.07, 0.6],
        [-0.54, 0.784, 0.03, 0.01, 0.02, 0.7],
      ];
      add(loft(s, { n: 56, K: 110, rib: (t, a) => (Math.cos(a) > 0.3 && t > 0.25 && t < 0.8 ? rib(13, 0.003)(t) : 0) }), M.seat);
    });
    part('pillion-seat', [-0.26, 0.62, 0], add => {
      const s = [
        [-0.52, 0.802, 0.04, 0.014, 0.02, 0.7],
        [-0.535, 0.804, 0.116, 0.03, 0.048, 0.5],
        [-0.62, 0.806, 0.126, 0.03, 0.05, 0.46],
        [-0.76, 0.81, 0.118, 0.028, 0.048, 0.46],
        [-0.835, 0.812, 0.096, 0.02, 0.036, 0.55],
        [-0.845, 0.812, 0.03, 0.006, 0.01, 0.7],
      ];
      add(loft(s, { n: 50, K: 90, rib: (t, a) => (Math.cos(a) > 0.3 && t > 0.2 && t < 0.85 ? rib(12, 0.003)(t) : 0) }), M.seat);
    });
  } else if (sc) {
    part('seat', [-0.08, 0.52, 0], add => {
      const s = [
        [-0.08, 0.862, 0.03, 0.014, 0.02, 0.75],
        [-0.095, 0.864, 0.068, 0.034, 0.046, 0.6],
        [-0.17, 0.842, 0.102, 0.026, 0.062, 0.5],
        [-0.27, 0.834, 0.132, 0.026, 0.068, 0.46],
        [-0.37, 0.842, 0.138, 0.032, 0.068, 0.46],
        [-0.425, 0.852, 0.116, 0.03, 0.06, 0.55],
        [-0.437, 0.852, 0.03, 0.01, 0.02, 0.7],
      ];
      add(loft(s, { n: 56, K: 110, rib: (t, a) => (Math.cos(a) > 0.3 && t > 0.25 && t < 0.85 ? rib(12, 0.003)(t) : 0) }), M.seat);
      for (const z of [-1, 1])
        add(
          tube(
            [
              [-0.1, 0.842, z * 0.072],
              [-0.27, 0.812, z * 0.136],
              [-0.41, 0.826, z * 0.128],
            ],
            0.0032,
            40,
            8,
          ),
          M.stitch,
        );
    });
    part('pillion-seat', [-0.26, 0.62, 0], add => {
      const s = [
        [-0.432, 0.87, 0.03, 0.012, 0.02, 0.7],
        [-0.447, 0.872, 0.12, 0.03, 0.066, 0.5],
        [-0.55, 0.878, 0.124, 0.032, 0.066, 0.46],
        [-0.67, 0.888, 0.11, 0.03, 0.056, 0.48],
        [-0.735, 0.894, 0.08, 0.018, 0.032, 0.58],
        [-0.745, 0.894, 0.02, 0.006, 0.01, 0.7],
      ];
      add(loft(s, { n: 50, K: 90, rib: (t, a) => (Math.cos(a) > 0.3 && t > 0.2 && t < 0.85 ? rib(12, 0.003)(t) : 0) }), M.seat);
    });
  }
  part('side-panels', [-0.06, 0.1, 0], add => {
    for (const z of [-1, 1]) {
      const o = cb
        ? [
            [-0.122, 0.77],
            [-0.118, 0.7],
            [-0.15, 0.6],
            [-0.2, 0.578],
            [-0.33, 0.59],
            [-0.4, 0.65],
            [-0.445, 0.745],
            [-0.42, 0.772],
            [-0.28, 0.774],
          ]
        : me
          ? [
              [-0.15, 0.69],
              [-0.15, 0.6],
              [-0.175, 0.49],
              [-0.23, 0.458],
              [-0.33, 0.462],
              [-0.44, 0.512],
              [-0.484, 0.566],
              [-0.455, 0.612],
              [-0.33, 0.666],
              [-0.215, 0.698],
            ]
          : [
              [-0.095, 0.815],
              [-0.1, 0.73],
              [-0.15, 0.64],
              [-0.24, 0.632],
              [-0.35, 0.7],
              [-0.45, 0.785],
              [-0.42, 0.815],
              [-0.26, 0.818],
            ];
      if (up_ || id === 'speed400')
        o.forEach(p => {
          p[1] += up_ ? up_ * (p[1] > 0.6 ? 1 : 0.3) : -0.03;
        });
      add(pillow(blob(o, 0.4), 0.062, 0.026, 7), me || id === 'hness' ? M.panel : M.black, [0, 0, z * 0.112]);
      const c = o.reduce((a, p) => [a[0] + p[0] / o.length, a[1] + p[1] / o.length], [0, 0]);
      if (cb) {
        const k = [
          [-0.175, 0.752],
          [-0.18, 0.7],
          [-0.215, 0.672],
          [-0.31, 0.676],
          [-0.352, 0.752],
        ];
        add(pillow(blob(k, 0.15), 0.008, 0.003, 3), id === 'cb350rs' ? M.panel : M.accent, [0, 0, z * 0.144]);
        add(box(0.17, 0.006, 0.006, 0.002), M.satin, [-0.27, 0.642, z * 0.143]);
      } else if (me) add(box(0.13, 0.006, 0.004, 0.0015), M.black, [c[0] - 0.02, c[1] - 0.0, z * 0.1435]);
      else
        add(
          pillow(
            blob(
              o.map(p => [lerp(p[0], c[0], 0.32), lerp(p[1], c[1], 0.32)]),
              0.3,
            ),
            0.008,
            0.003,
            3,
          ),
          M.accent,
          [0, 0, z * 0.144],
        );
      add(cyl(0.0075, 0.0075, 0.008, 'z', 18), M.alu, [
        me ? -0.3 : c[0] - (cb ? 0.13 : 0.1),
        me ? 0.475 : c[1] + (cb ? 0.06 : 0.05),
        z * (me ? 0.132 : 0.134),
      ]);
    }
  });
  part('rear-mudguard', [-0.44, 0.3, 0], add => {
    if (X.rm) {
      if (X.hood) add(guard(xr, g.Rr, g.Rr + 0.06, 16, 158, g.wr * 0.5 + 0.032, 0.036, 0.004, 0.045), M.guard);
      else {
        add(guard(xr, g.Rr, g.Rr + 0.112, 40, 147, g.wr * 0.5 + 0.04, 0.05, 0.004, 0.085), M.guard);
        add(guard(xr, g.Rr, g.Rr + 0.05, 30, 100, g.wr * 0.5 + 0.004, 0.02, 0.003, 0.004), M.plastic);
      }
    } else {
      add(guard(xr, g.Rr, g.Rr + 0.04, cb ? 26 : 24, cb ? 96 : 92, g.wr * 0.5 + 0.006, 0.022, 0.004, 0.01), M.plastic);
      const q = cb
        ? [
            [-0.4, 0.735, 0.05, 0.02, 0.02, 0.6],
            [-0.42, 0.738, 0.098, 0.03, 0.04, 0.5],
            [-0.62, 0.772, 0.096, 0.03, 0.036, 0.46],
            [-0.8, 0.772, 0.08, 0.022, 0.024, 0.5],
            [-0.96, 0.715, 0.056, 0.01, 0.012, 0.55],
            [-0.975, 0.708, 0.02, 0.004, 0.004, 0.7],
          ]
        : [
            [-0.4, 0.775, 0.05, 0.02, 0.02, 0.6],
            [-0.42, 0.778, 0.096, 0.026, 0.034, 0.5],
            [-0.6, 0.8, 0.094, 0.026, 0.03, 0.46],
            [-0.74, 0.812, 0.076, 0.016, 0.02, 0.5],
            [-0.86, 0.77, 0.05, 0.008, 0.01, 0.55],
            [-0.87, 0.765, 0.02, 0.004, 0.004, 0.7],
          ];
      if (id === 'speed400')
        q.forEach(v => {
          v[1] -= 0.03;
        });
      add(loft(q, { n: 40, K: 50 }), M.plastic);
    }
    const e = cb
      ? [-0.905, 0.72]
      : id === 'meteor350'
        ? [-0.955, 0.64]
        : me
          ? [-0.8, 0.7]
          : id === 'speed400'
            ? [-0.8, 0.755]
            : [-0.82, 0.785];
    add(
      tube(
        [
          [e[0], e[1], 0],
          [e[0] - 0.06, e[1] - 0.06, 0],
          [e[0] - 0.13, e[1] - 0.15, 0],
        ],
        0.013,
        20,
        10,
      ),
      M.black,
    );
    add(box(0.005, 0.11, 0.19, 0.003), M.black, [e[0] - 0.155, e[1] - 0.19, 0], [0, 0, -0.42]);
    add(box(0.004, 0.09, 0.17, 0.003), M.pin, [e[0] - 0.16, e[1] - 0.19, 0], [0, 0, -0.42]);
  });
  part('tail-lamp', [-0.62, 0.44, 0], add => {
    const p = cb ? [-0.8, 0.8] : id === 'meteor350' ? [-0.945, 0.69] : me ? [-0.835, 0.715] : [-0.775, id === 'speed400' ? 0.825 : 0.845];
    if (cb) {
      add(
        loft(
          [
            [-0.7, 0.806, 0.108, 0.02, 0.034, 0.5],
            [-0.78, 0.814, 0.098, 0.022, 0.032, 0.46],
            [-0.835, 0.818, 0.078, 0.02, 0.026, 0.46],
            [-0.842, 0.818, 0.02, 0.006, 0.01, 0.6],
          ],
          { n: 40, K: 30 },
        ),
        M.black,
      );
      add(pillow(rr(0.15, 0.03, 0.012), 0.014, 0.005), M.red, [-0.84, 0.82, 0], [0, PI / 2, 0]);
    } else if (me) {
      add(
        lathe(
          [
            [0, 0.0],
            [0.044, 0],
            [0.046, 0.03],
            [0.04, 0.04],
            [0, 0.042],
          ],
          'x',
          40,
        ),
        M.black,
        [p[0] + 0.0, p[1] + 0.03, 0],
      );
      add(cyl(0.036, 0.038, 0.008, 'x', 36), M.red, [p[0] - 0.043, p[1] + 0.03, 0]);
    } else {
      add(box(0.09, 0.03, 0.12, 0.012), M.black, [p[0] + 0.02, p[1], 0]);
      add(box(0.008, 0.018, 0.1, 0.004), M.red, [p[0] - 0.026, p[1], 0]);
    }
  });
  part('grab-rail', [-0.42, 0.72, 0], add => {
    const y = cb ? 0.805 : me ? 0.8 + up_ * 0.9 : id === 'speed400' ? 0.835 : 0.85,
      e = cb ? -0.835 : me ? -0.8 : -0.79;
    if (id === 'meteor350') {
      add(pillow(rr(0.165, 0.155, 0.05), 0.046, 0.018, 6), M.seat, [-0.88, 0.915, 0], [0, PI / 2, 0.1]);
      add(
        tube(
          [
            [-0.8, 0.775, 0.06],
            [-0.862, 0.8, 0.06],
            [-0.862, 0.95, 0.05],
          ],
          0.008,
          24,
          10,
        ),
        M.black,
      );
      add(
        tube(
          [
            [-0.8, 0.775, -0.06],
            [-0.862, 0.8, -0.06],
            [-0.862, 0.95, -0.05],
          ],
          0.008,
          24,
          10,
        ),
        M.black,
      );
      return;
    }
    for (const z of [-1, 1])
      add(
        tube(
          [
            [-0.48, y - 0.04, z * 0.125],
            [-0.6, y + 0.008, z * 0.142],
            [e + 0.05, y + 0.035, z * 0.125],
            [e, y + 0.038, z * 0.05],
            [e, y + 0.038, 0],
          ],
          cb ? 0.0125 : 0.0105,
          50,
          12,
        ),
        M.black,
      );
  });

  /* ---------- engine motion ---------- */
  const setCrank = th => {
    const s = Math.sin(th),
      c = Math.cos(th),
      px_ = -s * st,
      py_ = c * st,
      y = py_ + Math.sqrt(rod_ * rod_ - px_ * px_),
      a = Math.asin(px_ / rod_);
    const W = (x, h) => [cx + x * c0 - h * s0, cy + x * s0 + h * c0];
    const P = W(0, y),
      Q = W(px_, py_);
    pistonG.children[0].position.set(P[0], P[1], 0);
    pistonG.children[0].rotation.z = tilt;
    conG.children[0].position.set(Q[0], Q[1], 0);
    conG.children[0].rotation.z = tilt + a;
    crG.children[0].position.set(cx, cy, 0);
    crG.children[0].rotation.z = tilt + th;
    rotG.children[0].position.set(cx, cy, 0);
    rotG.children[0].rotation.z = th;
    balG.children[0].position.set(cx + 0.083, cy + 0.022, 0);
    balG.children[0].rotation.z = -th + PI;
    const K = up(deck + hh + 0.012);
    camG.children[0].position.set(K[0], K[1], 0);
    camG.children[0].rotation.z = sc ? 0 : tilt + th / 2;
    const v = up(deck - 0.002);
    vG.children[0].position.set(v[0], v[1], 0);
    vG.children[0].rotation.z = tilt;
    const cyc = (((-th / TW) % 2) + 2) % 2,
      lift = (o, w) => {
        const d = cyc - o;
        return d > 0 && d < w ? Math.sin((d / w) * PI) * 0.0075 : 0;
      };
    api_.stroke = cyc;
    mov.valves.forEach(q => {
      const { x, a } = q.userData,
        L = x < 0 ? lift(0.97, 0.6) : lift(0.43, 0.6);
      q.position.set(x + Math.sin(a) * L, -Math.cos(a) * L, q.position.z);
    });
    return y;
  };
  setCrank(0);
  const setSpin = (wheelA, crankA) => {
    for (const k in parts) {
      const u = parts[k].userData;
      if (u.spin === 'f') parts[k].children[0].rotation.z = (-wheelA * g.Rr) / g.Rf;
      else if (u.spin === 'r') parts[k].children[0].rotation.z = -wheelA;
      else if (u.spin === 'c') parts[k].children[0].rotation.z = (-wheelA * g.sprR) / g.sprF;
      else if (u.spin === 'i') parts[k].children[0].rotation.z = ((wheelA * g.sprR) / g.sprF) * 0.8;
    }
    setChain(-wheelA * rR);
    if (crankA !== undefined) setCrank(-crankA);
  };
  const aDir = V(-Math.sin(g.rake * D), Math.cos(g.rake * D), 0),
    aP = V(axis(0.8), 0.8, 0),
    qS = new T.Quaternion();
  const setSteer = a => {
    qS.setFromAxisAngle(aDir, a);
    steer.matrix.compose(aP.clone().sub(aP.clone().applyQuaternion(qS)), qS, V(1, 1, 1));
    steer.matrixWorldNeedsUpdate = true;
  };
  setSteer(0);
  const base = {
    color: M.paint.color.getHex(),
    roughness: M.paint.roughness,
    metalness: M.paint.metalness,
    clearcoat: M.paint.clearcoat,
    clearcoatRoughness: M.paint.clearcoatRoughness,
    flake: M.paint.metalness > 0.4 ? 0.12 : 0,
    rim: M.rim.color.getHex(),
    rimRough: M.rim.roughness,
    chromeRim: M.rim.metalness > 0.9,
    caliper: M.caliper.color.getHex(),
    accent: M.accent.color.getHex(),
    seat: M.seat.color.getHex(),
  };
  /* o = { color, finish, accent, seat, panel, guard, rim, caliper }. Anything left out keeps its factory look;
     panels and mudguards follow the tank unless they are named. */
  const used = new Set();
  root.traverse(q => q.isMesh && used.add(q.material));
  const zones = ZONES.filter(z => used.has(M[z]));
  const setPaint = choice => {
    const o = choice || {},
      F = FINISH[o.finish];
    for (const z of ['paint', 'panel', 'guard']) {
      const m = M[z];
      const own = z !== 'paint' && !o[z] && base[z] !== undefined, // this area has a factory colour of its own
        L = F || (own ? FINISH.satin : null);
      m.color.set(z === 'paint' ? (o.color ?? base.color) : (o[z] ?? base[z] ?? o.color ?? base.color));
      for (const k of ['roughness', 'metalness', 'clearcoat', 'clearcoatRoughness']) m[k] = L ? L[k] : base[k];
      m.userData.flake.value = L ? L.flake : base.flake;
    }
    for (const z of ['rim', 'caliper']) M[z].color.set(o[z] ?? base[z]);
    if (base.chromeRim) {
      M.rim.metalness = o.rim ? 0.3 : 1; // a painted rim is no longer chrome
      M.rim.roughness = o.rim ? 0.35 : base.rimRough;
    }
    M.accent.color.set(o.accent ?? base.accent);
    M.seat.color.set(o.seat ?? base.seat);
  };
  const api = {
    id,
    root,
    setPaint,
    zones,
    base,
    live: api_,
    chamber: up(deck - 0.004),
    steer,
    parts,
    M,
    dials,
    geo: g,
    setCrank,
    setSpin,
    setSteer,
    setChain,
    deck,
    dialAt: V(dx, dy, dz),
    zoneOrder: ZONES,
    getPart: p => parts[p] || null,
    setApart() {}, // detailed models fade their painted-in shadow here
    dispose() {
      disposeObject(this.root);
      for (const m of Object.values(this.M)) m.dispose();
    },
  };
  setPaint();
  drawDial(api, 0, 0, 0);
  return api;
}

/* instrument faces, redrawn live in the ride */
export function drawDial(b, kmh, rpm, gearN, x = {}) {
  const max = FAM[b.id] === 'sc' ? 180 : 160;
  b.dials.forEach(({ cv, t, small }) => {
    const c = cv.getContext('2d'),
      R = 256;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = '#0b0c0d';
    c.fillRect(0, 0, 512, 512);
    c.translate(R, R);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    if (small) {
      c.strokeStyle = '#fff';
      c.lineWidth = 16;
      c.beginPath();
      c.moveTo(0, 120);
      c.lineTo(0, 0);
      c.quadraticCurveTo(0, -60, 60, -60);
      c.lineTo(110, -60);
      c.stroke();
      c.fillStyle = '#fff';
      c.beginPath();
      c.moveTo(105, -105);
      c.lineTo(165, -60);
      c.lineTo(105, -15);
      c.fill();
      c.font = '600 58px Archivo,sans-serif';
      c.fillText(x.turn || '2.4 km', 0, 185);
      t.needsUpdate = true;
      return;
    }
    const A = v => (140 + (v / max) * 260) * D;
    c.lineCap = 'butt';
    for (let v = 0; v <= max; v += 5) {
      const a = A(v),
        m = v % 20 === 0;
      c.strokeStyle = m ? '#fff' : '#8b8f94';
      c.lineWidth = m ? 7 : 3;
      c.beginPath();
      c.moveTo(Math.cos(a) * 236, Math.sin(a) * 236);
      c.lineTo(Math.cos(a) * (m ? 204 : 218), Math.sin(a) * (m ? 204 : 218));
      c.stroke();
      if (m) {
        c.fillStyle = '#fff';
        c.font = '600 32px Archivo,sans-serif';
        c.fillText(v, Math.cos(a) * 172, Math.sin(a) * 172);
      }
    }
    c.fillStyle = '#c9d6cf';
    c.beginPath();
    c.roundRect(-98, 34, 196, 124, 12);
    c.fill();
    c.fillStyle = '#14201a';
    c.font = '700 84px Archivo,sans-serif';
    c.fillText(gearN === 0 ? 'N' : gearN, -50, 100);
    c.font = '600 30px Archivo,sans-serif';
    c.fillText(String(Math.round(rpm / 50) * 50), 42, 78);
    c.font = '500 22px Archivo,sans-serif';
    c.fillText('rpm', 42, 104);
    const f = clamp(rpm / (FAM[b.id] === 'sc' ? 9500 : 6500), 0, 1);
    c.fillRect(6, 126, 76 * f, 14);
    c.strokeStyle = '#14201a';
    c.lineWidth = 2;
    c.strokeRect(6, 126, 76, 14);
    c.fillStyle = '#9ba0a5';
    c.font = '500 24px Archivo,sans-serif';
    c.fillText('km/h', 0, 194);
    const a = A(clamp(kmh, 0, max));
    c.strokeStyle = FAM[b.id] === 'cb' ? '#ff3b30' : '#ff6a2b';
    c.lineWidth = 9;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(-Math.cos(a) * 34, -Math.sin(a) * 34);
    c.lineTo(Math.cos(a) * 208, Math.sin(a) * 208);
    c.stroke();
    c.fillStyle = '#1d1f21';
    c.beginPath();
    c.arc(0, 0, 22, 0, 7);
    c.fill();
    if (x.abs) {
      c.fillStyle = '#ffb000';
      c.font = '700 30px Archivo,sans-serif';
      c.fillText('ABS', -120, 196);
    }
    t.needsUpdate = true;
  });
}

/* rider: articulated figure that fits itself to seat, pegs and bars */
export function buildRider() {
  const S = (c, r = 0.8, m = 0) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m }),
    M = {
      j: S(0x2b2e33),
      k: S(0x15171a),
      d: S(0x2f3b52, 0.9),
      b: S(0x1a1410, 0.6),
      h: new T.MeshPhysicalMaterial({ color: 0xeceae4, roughness: 0.25, clearcoat: 1 }),
      v: S(0x0b0d10, 0.08, 0.6),
      s: S(0xc9a084),
    };
  const root = new T.Group(),
    limb = {},
    mk = (n, r1, r2, m) => {
      const g = new T.CapsuleGeometry(1, 1, 8, 20);
      const o = new T.Mesh(g, m);
      o.castShadow = true;
      o.userData = { r1, r2 };
      root.add(o);
      limb[n] = o;
    };
  for (const s of ['L', 'R']) {
    mk('thigh' + s, 0.078, 0.062, M.d);
    mk('shin' + s, 0.056, 0.046, M.d);
    mk('boot' + s, 0.044, 0.04, M.b);
    mk('upper' + s, 0.052, 0.044, M.j);
    mk('fore' + s, 0.043, 0.035, M.j);
    mk('hand' + s, 0.036, 0.034, M.k);
  }
  mk('torso', 0.15, 0.15, M.j);
  mk('chest', 0.16, 0.16, M.j);
  mk('hips', 0.13, 0.13, M.d);
  mk('neck', 0.05, 0.05, M.k);
  const head = new T.Group(),
    sh = new T.Mesh(new T.SphereGeometry(0.142, 36, 26), M.h);
  sh.scale.set(1.08, 1.02, 0.9);
  const vi = new T.Mesh(new T.SphereGeometry(0.143, 36, 16, -0.95, 1.9, 1.12, 0.62), M.v);
  vi.scale.set(1.09, 1.02, 0.91);
  vi.rotation.y = (PI / 2) * 0 + PI;
  const ch = new T.Mesh(new T.SphereGeometry(0.1, 28, 20), M.h);
  ch.scale.set(1.02, 0.62, 0.92);
  ch.position.set(0.052, -0.082, 0);
  head.add(sh, vi, ch);
  head.traverse(o => (o.castShadow = true));
  root.add(head);
  const put = (n, a, b, w = 1, d = 1) => {
    const o = limb[n],
      L = a.distanceTo(b),
      r = (o.userData.r1 + o.userData.r2) / 2;
    o.position.copy(a).add(b).multiplyScalar(0.5);
    o.quaternion.setFromUnitVectors(V(0, 1), b.clone().sub(a).normalize());
    o.scale.set(r * d, L / 3 + r * 0.55, r * w);
  };
  const pose = (g, cm, o = {}) => {
    const H = cm / 100,
      k = H / 1.75,
      th = 0.245 * H,
      sn = 0.246 * H + 0.03,
      ua = 0.172 * H,
      fa = 0.157 * H,
      to = 0.288 * H,
      hip = V(g.hip[0], g.seatH + 0.072 * k, 0),
      out = {};
    const peg = V(...g.peg),
      grip = V(...g.grip),
      reach = grip.x - hip.x,
      lean = clamp((reach - 0.4 * k) * 0.95 + (1.12 - grip.y) * 0.35, -0.06, 0.5),
      sh = hip.clone().add(V(Math.sin(lean) * (to + 0.13), Math.cos(lean) * (to + 0.13), 0));
    for (const [s, z] of [
      ['L', -1],
      ['R', 1],
    ]) {
      const h = hip.clone().add(V(0.02, 0, z * 0.1 * k));
      const down = o.down && (o.down === 2 || z < 0);
      const ank = down
          ? V(hip.x + 0.1, o.flat ? 0.1 : clamp(hip.y - Math.sqrt(Math.max(0.01, (th + sn) ** 2 - 0.055)), 0.1, 0.26), z * 0.285)
          : V(peg.x - 0.035, peg.y + 0.075, z * (peg.z - 0.035)),
        kn = joint(h, ank, th, sn, V(1, down ? 0.15 : 0.35, z * 0.42));
      put('thigh' + s, h, kn, 1, 1.05);
      put('shin' + s, kn, ank);
      const tip = down
        ? V(ank.x + 0.165, Math.max(0.035, ank.y - 0.1), ank.z + z * 0.02)
        : V(peg.x + 0.13, peg.y + 0.035, ank.z + z * 0.012);
      put('boot' + s, V(ank.x - 0.045, ank.y - 0.035, ank.z), tip, 1.05, 1.05);
      if (z > 0 || !out.kn) {
        out.kn = kn;
        out.h = h;
        out.ank = ank;
      }
      const S1 = sh.clone().add(V(0, -0.015, z * 0.185 * k)),
        G = V(grip.x - 0.015, grip.y + 0.012, z * grip.z),
        wr = G.clone().add(V(-0.055, 0.012, -z * 0.005)),
        el = joint(S1, wr, ua, fa, V(-0.25, -0.8, z * 0.75));
      put('upper' + s, S1, el);
      put('fore' + s, el, wr);
      put('hand' + s, wr, G.clone().add(V(0.018, 0.006, 0)), 1.1);
      if (z > 0) {
        out.S1 = S1;
        out.el = el;
        out.wr = wr;
      }
    }
    const mid = hip.clone().lerp(sh, 0.5);
    put('hips', hip.clone().add(V(-0.02, -0.005, 0)), hip.clone().lerp(sh, 0.22), 1.22, 0.8);
    put('torso', hip.clone().lerp(sh, 0.12), mid.clone().lerp(sh, 0.2), 1.0, 0.66);
    put('chest', mid, sh.clone().add(V(0, -0.03, 0)), 1.12 * k, 0.68);
    const nk = sh.clone().add(V(0.02, 0.085, 0));
    put('neck', sh, nk);
    head.position.copy(nk).add(V(0.035, 0.115 * k, 0));
    head.rotation.z = -0.04;
    const ang = (a, b, c) => {
      const u = a.clone().sub(b),
        v = c.clone().sub(b);
      return u.angleTo(v) / D;
    };
    out.knee = ang(out.h, out.kn, out.ank);
    out.hip = ang(sh.clone().setZ(out.h.z), out.h, out.kn);
    out.elbow = ang(out.S1, out.el, out.wr);
    out.lean = lean / D;
    out.eye = head.position.clone().add(V(0.1, 0.005, 0));
    /* reach to ground: inseam against the arc over the seat */
    const inseam = 0.47 * H,
      arc = g.seatH + (g.wr > 0.145 ? 0.045 : 0.035) + 0.005;
    out.gap = arc - inseam - 0.05;
    out.inseam = inseam;
    return out;
  };
  return { root, pose, limb, head, M };
}
