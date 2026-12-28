/* Gurgaon beside the road. The road is real; the buildings are not. What stands here depends on the kind of road:
   builder floors in the sectors, shops in the market, towers by Cyber City and Sohna Road, and the elevated corridor
   over Sohna Road after Subhash Chowk. The same place always looks the same.
   chunk() also hands back everything you could ride into. */
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cyl, clamp } from '../../models/procedural/kit.js';
import { widthAt, zoneAt } from './roads.js';
import { Pile, looks, plant } from './looks.js';
import { ribbon } from './ribbon.js';
import { prop } from './traffic.js';
import { Ground } from './ground.js';
import { flat as down } from './pond.js';
import { block, circle } from './solids.js';

export const DIVIDED = new Set(['arterial', 'highway', 'sohna', 'elevated']);
const MEDIAN = 2.6;
/* the middle of the road coming the other way */
export const farSide = w => w + MEDIAN;

const slab = (w, h, d) => new T.BoxGeometry(w, h, d);
const hash = n => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};
const dice = seed => {
  let q = Math.floor(hash(seed) * 2147483000) + 1;
  return () => (q = (q * 16807) % 2147483647) / 2147483647;
};
const SHOPS = [
  ['CITY CHEMIST', '24 hours', 'chemist', '#f6f4ec', '#0b6b3a'],
  ['FRESH KIRANA', 'Atta, dal, dairy', 'kirana', '#c7241d', '#fff3c4'],
  ['MOBILE POINT', 'Repair and covers', 'mobile', '#10314f', '#ffffff'],
  ['RANG SAREES', 'Suits and dupattas', 'cloth', '#6b1140', '#ffe2ef'],
  ['MITHAI GHAR', 'Sweets and namkeen', 'food', '#8c1c13', '#ffd666'],
  ['NEW HARDWARE', 'Paint, pipes, tools', 'half', '#e9b10d', '#20180a'],
  ['MOMO CORNER', 'Steam, fry, tandoori', 'food', '#1d1d1f', '#ffce3a'],
  ['TO LET', '', 'shut', '#d8d4c8', '#33302a'],
  ['DESI ROLLS', 'Kathi and paratha', 'kirana', '#d1410c', '#fff6dc'],
  ['STYLE SALON', 'Unisex', 'mobile', '#3b1c52', '#f6e7ff'],
];
const ADS = [
  ['2 & 3 BHK FLOORS', 'Ready to move, Sector 200', '#143b2c', '#f4e7c3'],
  ['CHAI IS READY', 'Next left, then keep going', '#b3541e', '#fff2d8'],
  ['WEAR THE HELMET', 'The good one', '#111418', '#ffffff'],
  ['MONSOON SALE', 'Tyres, pads, chains', '#0f4c81', '#ffe45c'],
];
const WALLS = [
  [0.98, 0.93, 0.82],
  [1.02, 0.99, 0.94],
  [0.95, 0.8, 0.66],
  [0.88, 0.88, 0.86],
  [1.0, 0.86, 0.7],
  [0.86, 0.79, 0.72],
  [0.8, 0.87, 0.86],
];
const UP = [0, 1, 0];

export function createCity({ join, solidM, board, glowM, parked }) {
  const L = looks(),
    railM = new T.MeshStandardMaterial({ color: 0xa9aeb1, roughness: 0.42, metalness: 0.75, side: T.DoubleSide }),
    wireM = new T.LineBasicMaterial({ color: 0x141414, transparent: true, opacity: 0.7 }),
    signs = new Map(); // the same sign is one picture, however often it is put up
  const sign = (txt, w, h, bg, fg, sub) => {
    const k = [txt, w, h, bg, sub].join();
    if (!signs.has(k)) signs.set(k, board(txt, w, h, bg, fg, sub));
    const m = signs.get(k);
    return new T.Mesh(m.geometry.clone(), m.material);
  };

  /* four floors on stilts, as builders put them up all over the sectors. o: ground, front left corner seen from the road */
  const house = (pile, o, u, W, D, r) => {
    const F = r() > 0.3 ? 4 : 3,
      tint = WALLS[Math.floor(r() * WALLS.length)].map(c => c * (0.92 + r() * 0.12)),
      clad = ['stone', 'wood', 'brick', 'stone', 'plasterA'][Math.floor(r() * 5)],
      win = ['winA', 'winB', 'winC'][Math.floor(r() * 3)],
      dor = r() > 0.5 ? 'doorA' : 'doorB',
      rail = r() > 0.55 ? 'railG' : 'railB',
      swap = r() > 0.5,
      n = [-u[2], 0, u[0]],
      at = (x, y, z) => [o[0] + u[0] * x + n[0] * z, o[1] + y, o[2] + u[2] * x + n[2] * z], // z towards the road
      base = 2.7,
      FH = 3.15,
      m = [-u[0], 0, -u[2]],
      b = [u[2], 0, -u[0]];
    /* parking under the house */
    pile.quad(at(0, 0, -D + 2.5), u, UP, W, base, 'plasterB', [0.3, 0.29, 0.28]);
    for (const x of [0, W * 0.34, W * 0.68, W - 0.42])
      pile.box(at(x, 0, -0.1), u, 0.42, base, 0.42, 'concrete', [0.95, 0.93, 0.9], { top: false });
    pile.quad(at(0, base, 0), u, b, W, D, 'concrete', [0.35, 0.34, 0.33]);
    /* one bay is a balcony, the other a window; the strip between them is clad */
    const bw = W * 0.5,
      strip = 0.9 + r() * 0.8,
      bx = swap ? W - bw : 0,
      sx = swap ? W - bw - strip : bw,
      wx = swap ? 0 : bw + strip,
      ww = W - bw - strip;
    for (let f = 0; f < F; f++) {
      const y = base + f * FH,
        lit = r() > 0.42 ? 0.6 + r() * 0.7 : 0.03,
        lit2 = r() > 0.5 ? 0.5 + r() * 0.7 : 0.03,
        dx = bx + (bw - 3) * (0.3 + r() * 0.4);
      if (dx > bx) pile.wall(at(bx, y, 0), u, UP, dx - bx, FH, 'plasterA', tint, r);
      pile.quad(at(dx, y, 0), u, UP, 3, 2.7, dor, tint, { lit });
      pile.wall(at(dx, y + 2.7, 0), u, UP, 3, FH - 2.7, 'plasterA', tint, r);
      pile.wall(at(dx + 3, y, 0), u, UP, bx + bw - dx - 3, FH, 'plasterA', tint, r);
      pile.wall(at(sx, y, 0.06), u, UP, strip, FH, clad, clad === 'plasterA' ? tint.map(c => c * 0.8) : [1.05, 1.02, 1], r);
      const gx = wx + (ww - 2.2) / 2;
      pile.wall(at(wx, y, 0), u, UP, gx - wx, FH, 'plasterA', tint, r);
      pile.wall(at(gx, y, 0), u, UP, 2.2, 0.62, 'plasterA', tint, r);
      pile.quad(at(gx, y + 0.62, 0), u, UP, 2.2, 2, win, tint, { lit: lit2, flip: r() > 0.5 });
      pile.wall(at(gx, y + 2.62, 0), u, UP, 2.2, FH - 2.62, 'plasterA', tint, r);
      pile.wall(at(gx + 2.2, y, 0), u, UP, wx + ww - gx - 2.2, FH, 'plasterA', tint, r);
      /* the balcony stands out from the wall */
      const out = 1.25;
      pile.box(at(bx + 0.1, y - 0.16, out), u, bw - 0.2, 0.17, out, 'concrete', [1.1, 1.08, 1.04], { under: true });
      const rn = Math.max(1, Math.round((bw - 0.2) / 2));
      for (let i = 0; i < rn; i++) pile.quad(at(bx + 0.1 + ((bw - 0.2) / rn) * i, y, out - 0.04), u, UP, (bw - 0.2) / rn, 1.05, rail);
      for (const e of [bx + 0.12, bx + bw - 0.12]) {
        pile.quad(at(e, y, out - 0.04), b, UP, out, 1.05, rail, undefined, { crop: [0, 0, 0.6, 1] });
        pile.quad(at(e, y, 0), n, UP, out, 1.05, rail, undefined, { crop: [0, 0, 0.6, 1] });
      }
      if (r() > 0.35)
        pile.box(
          at(wx + ww * (r() > 0.5 ? 0.02 : 0.98) - (r() > 0.5 ? 0 : 0.4), y + 0.35, 0.34),
          u,
          0.85,
          0.58,
          0.32,
          'plasterA',
          [1, 1, 1],
          { front: 'ac' },
        );
    }
    const H = base + F * FH;
    /* sides, back, roof and what is on it */
    for (const [p, d, t] of [
      [at(W, base, 0), b, 0],
      [at(0, base, -D), n, 1],
    ]) {
      for (let f = 0; f < F; f++) {
        const x = D * (0.25 + 0.3 * r()),
          y = f * FH,
          q = (a, c) => [p[0] + d[0] * a, p[1] + c, p[2] + d[2] * a];
        pile.wall(q(0, y), d, UP, x, FH, 'plasterB', tint, r);
        pile.wall(q(x, y), d, UP, 2.2, 0.62, 'plasterA', tint, r);
        pile.quad(q(x, y + 0.62), d, UP, 2.2, 2, win, tint, { lit: r() > 0.6 ? 0.7 : 0.02 });
        pile.wall(q(x, y + 2.62), d, UP, 2.2, FH - 2.62, 'plasterA', tint, r);
        pile.wall(q(x + 2.2, y), d, UP, D - x - 2.2, FH, 'plasterB', tint, r);
      }
      void t;
    }
    pile.wall(at(W, base, -D), m, UP, W, H - base, 'plasterB', tint, r);
    pile.quad(at(0, H, 0), u, b, W, D, 'concrete', [0.8, 0.78, 0.75]);
    pile.box(at(0, H, 0.02), u, W, 0.95, 0.16, 'plasterA', tint);
    pile.box(at(0, H, 0), u, 0.16, 0.95, D, 'plasterA', tint);
    pile.box(at(W - 0.16, H, 0), u, 0.16, 0.95, D, 'plasterA', tint);
    pile.box(at(W * 0.55, H, -D * 0.45), u, 3.1, 2.5, 3, 'plasterB', tint);
    return H;
  };
  /* one shop, with whatever was built on top of it */
  const shop = (pile, o, u, W, D, r, S) => {
    const F = 1 + Math.floor(r() * 2.4),
      tint = WALLS[Math.floor(r() * WALLS.length)],
      n = [-u[2], 0, u[0]],
      at = (x, y, z) => [o[0] + u[0] * x + n[0] * z, o[1] + y, o[2] + u[2] * x + n[2] * z],
      m = [-u[0], 0, -u[2]],
      b = [u[2], 0, -u[0]],
      G = 3.1;
    for (let i = 0; i < 2; i++)
      pile.quad(
        at((W / 2) * i, 0, 0),
        u,
        UP,
        W / 2,
        G,
        i ? S[2] : ['chemist', 'kirana', 'shut', 'food', 'mobile'][Math.floor(r() * 5)],
        [1, 1, 1],
        {
          lit: 1.05,
        },
      );
    for (let f = 0; f < F; f++) {
      const y = G + 1 + f * 3.1;
      for (let i = 0; i < 2; i++) {
        const x = i * (W / 2),
          g = x + (W / 2 - 2.2) / 2;
        pile.wall(at(x, y, 0), u, UP, g - x, 3.1, 'plasterB', tint, r);
        pile.wall(at(g, y, 0), u, UP, 2.2, 0.6, 'plasterA', tint, r);
        pile.quad(at(g, y + 0.6, 0), u, UP, 2.2, 2, ['winA', 'winB', 'winC'][Math.floor(r() * 3)], tint, { lit: r() > 0.4 ? 0.9 : 0.03 });
        pile.wall(at(g, y + 2.6, 0), u, UP, 2.2, 0.5, 'plasterA', tint, r);
        pile.wall(at(g + 2.2, y, 0), u, UP, x + W / 2 - g - 2.2, 3.1, 'plasterB', tint, r);
        if (r() > 0.4)
          pile.box(
            at(Math.max(0.05, Math.min(W - 0.9, g + (r() > 0.5 ? -0.5 : 1.8))), y + 0.05, 0.34),
            u,
            0.85,
            0.58,
            0.32,
            'plasterA',
            [0.95, 0.94, 0.9],
            { front: 'ac' },
          );
      }
    }
    pile.wall(at(0, G, 0), u, UP, W, 1, 'concrete', [0.8, 0.78, 0.74], r);
    const H = G + 1 + F * 3.1;
    pile.wall(at(W, 0, 0), b, UP, D, H, 'plasterB', tint, r);
    pile.wall(at(0, 0, -D), n, UP, D, H, 'plasterB', tint, r);
    pile.wall(at(W, 0, -D), m, UP, W, H, 'plasterB', tint, r);
    pile.quad(at(0, H, 0), u, b, W, D, 'concrete', [0.8, 0.78, 0.75]);
    pile.box(at(0, H, 0.02), u, W, 0.8, 0.14, 'plasterB', tint);
    return H;
  };
  /* bays repeated up and along. Offices are glass, flats have balconies set into them */
  const tower = (pile, o, u, W, D, floors, kind, r) => {
    const g = kind.startsWith('glass'),
      fh = g ? 3.7 : 3.05,
      bw = 3.1,
      nx = Math.max(3, Math.round(W / bw)),
      nz = Math.max(3, Math.round(D / bw)),
      n = [-u[2], 0, u[0]],
      b = [u[2], 0, -u[0]],
      m = [-u[0], 0, -u[2]],
      at = (x, y, z) => [o[0] + u[0] * x + n[0] * z, o[1] + y, o[2] + u[2] * x + n[2] * z],
      tint = g ? [0.9 + r() * 0.2, 0.95 + r() * 0.1, 1] : WALLS[Math.floor(r() * WALLS.length)],
      foot = 5.2;
    W = nx * bw;
    D = nz * bw;
    pile.wall(at(0, 0, 0.3), u, UP, W, foot, g ? 'stone' : 'plasterB', [0.95, 0.93, 0.9], r);
    for (let i = 1; i < nx - 1; i += 2) pile.quad(at(i * bw, 0, 0.34), u, UP, bw, 3.6, 'glassA', [1, 1, 1], { lit: 0.9, gloss: 1 });
    for (const [p, d, N] of [
      [at(0, foot, 0), u, nx],
      [at(W, foot, 0), b, nz],
      [at(0, foot, -D), n, nz],
      [at(W, foot, -D), m, nx],
    ]) {
      for (let f = 0; f < floors; f++) {
        const busy = r() > 0.35 ? 0.5 : 0.12;
        for (let i = 0; i < N; i++) {
          const q = [p[0] + d[0] * bw * i, p[1] + fh * f, p[2] + d[2] * bw * i],
            k = 0.93 + r() * 0.1;
          pile.quad(
            q,
            d,
            UP,
            bw,
            fh,
            kind,
            tint.map(c => c * k),
            {
              lit: r() < busy ? 0.35 + r() * 0.6 : 0.02,
              gloss: g ? 1 : 0,
              flip: !g && i % 2 === 1,
            },
          );
        }
      }
    }
    const H = foot + floors * fh;
    pile.wall(at(W, 0, 0), b, UP, D, foot, 'concrete', [0.9, 0.88, 0.85], r);
    pile.wall(at(0, 0, -D), n, UP, D, foot, 'concrete', [0.9, 0.88, 0.85], r);
    pile.quad(at(0, H, 0), u, b, W, D, 'concrete', [0.7, 0.7, 0.7]);
    pile.box(at(0, H, 0.04), u, W, 1.2, 0.2, g ? 'concrete' : 'plasterA', tint);
    pile.box(at(W * 0.3, H, -D * 0.3), u, W * 0.4, 4, D * 0.4, 'concrete', [0.85, 0.85, 0.85]);
    return [W, D];
  };

  return {
    /* at: centre line, road: layRoad(), end: metres to the finish. Returns what can be hit */
    chunk(G, n, { at, road, end, name: board1 }) {
      const s0 = n * 100,
        s1 = s0 + 100,
        pile = new Pile(),
        solid = [],
        glow = [],
        floor = new Ground(), // light and shade lying on the ground
        lamps = [], // every street lamp near here, also those of the stretches before and after
        wires = [],
        green = { neem: [], fig: [], ashoka: [], shrub: [] },
        cars = [],
        hits = [],
        flat = new Map(), // strips along the road, joined up per material
        hung = new Map(); // signs, joined up per picture
      const hang = m => {
        m.updateMatrix();
        const g = m.geometry.applyMatrix4(m.matrix);
        hung.has(m.material) ? hung.get(m.material).push(g) : hung.set(m.material, [g]);
      };
      const half = s => widthAt(road, s) / 2;
      const spot = (s, off, y = 0) => {
        const p = at(s);
        return [p.x - Math.sin(p.h) * off, p.y + y, p.z + Math.cos(p.h) * off, p.h];
      };
      /* nothing may stand on any part of the road, also not where it comes round a corner */
      const mid = at(s0 + 50),
        near = road.pts.filter((q, i) => i % 2 === 0 && Math.hypot(q[0] - mid.x, q[1] - mid.z) < 220),
        free = (x, z, r) => near.every(q => (q[0] - x) ** 2 + (q[1] - z) ** 2 >= (r + 5.8) ** 2);
      const put = (list, g, [x, y, z, h], turn = 0) => list.push(g.rotateY(-h + turn).translate(x, y, z)),
        solidPut = (g, c, a, turn = 0) => solid.push([g.rotateY(-a[3] + turn).translate(a[0], a[1], a[2]), c]);
      /* a wall along the plot, in short pieces that bend with the road. None is built where the road comes round a corner.
         gate: metres from the left end, or null */
      const fence = (c, len, side, back, high, tile, col, gate, gateTile) => {
        const N = Math.max(1, Math.round(len / 3.4)),
          w = len / N,
          open = gate === null ? -1 : Math.max(0, Math.min(N - 1, Math.floor(gate / w)));
        for (let i = 0; i < N; i++) {
          /* left to right as you face it is with the traffic on the left side of the road, against it on the right */
          const s = c - side * ((i + 0.5) * w - len / 2),
            o = (side < 0 ? half(s) : right(s)) + back,
            m = spot(s, side * o),
            u = [-side * Math.cos(m[3]), 0, -side * Math.sin(m[3])],
            keep = half(s) + 1.1;
          if (side < 0 && Math.abs(s - end) < 13) continue; // the way in to the chai
          if (near.some(q => (q[0] - m[0]) ** 2 + (q[1] - m[2]) ** 2 < keep * keep)) continue;
          const l = [m[0] - (u[0] * w) / 2, m[1], m[2] - (u[2] * w) / 2];
          pile.floor = m[1];
          if (i === open) {
            pile.quad(l, u, UP, w, high + 0.35, gateTile);
            /* the lip of concrete everybody pours to get the car over the kerb */
            const k = spot(s, side * (o - back - 0.33), 0.03);
            if (back < 3) {
              solidPut(slab(w - 0.3, 0.05, 0.62).rotateX(-side * 0.23), 0x625d55, k);
              const rim = t => side * (side < 0 ? half(t) : right(t));
              strip(L.conc, t => rim(t) - side * 0.64, rim, 0.012, 0.155, {
                from: s - w / 2 + 0.15,
                to: s + w / 2 - 0.15,
                step: 2,
                size: 1.6,
                colour: [0.62, 0.6, 0.56],
              });
            }
          } else {
            pile.box(l, u, w + 0.02, high, 0.2, tile, col);
            const e = [l[0] + u[0] * w, l[1], l[2] + u[2] * w];
            floor.edge([l[0], l[1] - 0.05, l[2]], [e[0], e[1] - 0.05, e[2]], [-u[2], 0, u[0]], 0.7, 0.5);
          }
          hits.push(block(m[0], m[2], m[3], w / 2, 0.15, i === open ? 'a gate' : 'a boundary wall', high));
        }
      };
      const strip = (m, a, b, ya, yb, o = {}) => {
        const g = ribbon(at, o.from ?? s0, o.to ?? s1, a, b, ya, yb, o);
        flat.has(m) ? flat.get(m).push(g) : flat.set(m, [g]);
      };
      const kindAt = s => zoneAt(road, clamp(s, 0, road.length - 1)).kind,
        kind = kindAt(s0 + 50),
        divided = DIVIDED.has(kindAt(s0 + 2)) && DIVIDED.has(kindAt(s0 + 98)),
        /* a tight corner in this stretch: leave the divider out, or it would cut across the turn */
        bent = Array.from({ length: 26 }, (_, i) => Math.abs(at(s0 + i * 4).k)).some(k => k > 0.012),
        two = divided && !bent,
        right = s => (two ? half(s) * 3 + MEDIAN : half(s)); // where the right-hand side begins

      /* ---- the ground: road markings, kerbs, footpaths, divider ---- */
      const dash = (off, len, gap, w = 0.12) => {
        for (let s = Math.ceil(s0 / (len + gap)) * (len + gap); s < s1 - len * 0.5; s += len + gap)
          strip(
            L.line,
            t => off(t) - w / 2,
            t => off(t) + w / 2,
            0.012,
            0.012,
            { from: s, to: s + len, step: 3, size: 0.9 },
          );
      };
      const line = (off, w = 0.13) =>
        strip(
          L.line,
          t => off(t) - w / 2,
          t => off(t) + w / 2,
          0.012,
          0.012,
          { size: 0.9 },
        );
      if (divided) {
        const lanes = Math.round((half(s0 + 50) * 2) / 3.5);
        for (let i = 1; i < lanes; i++) dash(t => -half(t) + (2 * half(t) * i) / lanes, 3, 6);
        line(t => -half(t) + 0.28);
        line(t => half(t) - 0.28);
        if (two) {
          for (let i = 1; i < lanes; i++) dash(t => half(t) + MEDIAN + (2 * half(t) * i) / lanes, 3, 6);
          line(t => right(t) - 0.28);
          line(t => half(t) + MEDIAN + 0.28);
        }
      } else dash(() => 0, 2, 4, 0.1);
      const kerb = (off, side, from = s0, to = s1) => {
        /* painted stones, a metre each, black and yellow by turns */
        for (let s = from; s < to; s += 2) {
          const e = Math.floor(s / 2) % 2,
            c = e ? [0.95, 0.74, 0.12] : [0.16, 0.16, 0.16],
            f = t => side * off(t);
          strip(L.conc, f, f, -0.05, 0.15, { from: s, to: s + 2, step: 2, size: 1.5, colour: c });
          strip(L.conc, side > 0 ? f : t => f(t) - 0.16, side > 0 ? t => f(t) + 0.16 : f, 0.15, 0.15, {
            from: s,
            to: s + 2,
            step: 2,
            size: 1.5,
            colour: c,
          });
        }
      };
      for (const [side, o] of [
        [-1, half],
        [1, right],
      ]) {
        if (kind === 'highway')
          strip(
            L.conc,
            t => side * o(t),
            t => side * o(t),
            -0.05,
            0.15,
            { size: 2, colour: [0.9, 0.9, 0.88] },
          );
        else kerb(o, side);
        const a = t => side * (o(t) + (kind === 'highway' ? 0 : 0.16)),
          b = t => side * (o(t) + 2.5);
        /* the footpath, darker where dust collects against the walls */
        const paving = (from, to, k1, k2) => {
          const c = kind === 'highway' ? [0.9, 0.88, 0.85] : [1, 1, 1],
            [c1, c2] = [k1, k2].map(k => c.map(v => v * k));
          strip(kind === 'highway' ? L.conc : L.path, side > 0 ? from : to, side > 0 ? to : from, 0.145, 0.145, {
            size: kind === 'highway' ? 3 : 1.3,
            colour: side > 0 ? [c1, c2] : [c2, c1],
          });
        };
        const inner = t => side * (o(t) + 1.7);
        paving(a, inner, 1, 0.96);
        paving(inner, b, 0.96, 0.66);
        /* a drain cover now and then, and grit where the footpath ends */
        strip(L.conc, b, b, side > 0 ? 0.145 : 0.145, -0.1, { size: 2, colour: [0.7, 0.66, 0.6] });
      }
      if (two) {
        const a = half,
          b = t => half(t) + MEDIAN;
        strip(L.road, b, right, -0.004, -0.004, { size: 1.7, lane: true });
        const tall = kind === 'highway' || kind === 'elevated';
        if (tall) {
          /* concrete barrier either side */
          for (const [f, e] of [
            [a, 1],
            [b, -1],
          ]) {
            strip(L.conc, f, f, -0.05, 0.86, { size: 3, colour: [0.92, 0.91, 0.88] });
            strip(
              L.conc,
              t => f(t) + (e > 0 ? 0 : -0.24),
              t => f(t) + (e > 0 ? 0.24 : 0),
              0.86,
              0.86,
              { size: 3, colour: [0.98, 0.97, 0.94] },
            );
            strip(
              L.conc,
              t => f(t) + e * 0.24,
              t => f(t) + e * 0.24,
              0.86,
              0.1,
              { size: 3, colour: [0.8, 0.79, 0.76] },
            );
          }
          strip(
            L.conc,
            t => a(t) + 0.24,
            t => b(t) - 0.24,
            0.1,
            0.1,
            { size: 3, colour: [0.62, 0.58, 0.52] },
          );
        } else {
          kerb(a, 1);
          for (let s = s0; s < s1; s += 2)
            strip(L.conc, b, b, 0.15, -0.05, {
              from: s,
              to: s + 2,
              step: 2,
              size: 1.5,
              colour: Math.floor(s / 2) % 2 ? [0.95, 0.74, 0.12] : [0.16, 0.16, 0.16],
            });
          strip(L.earthy, t => a(t) + 0.16, b, 0.15, 0.17, { size: 4 });
        }
        for (let s = s0; s < s1; s += 10) {
          const c = spot(s + 5, half(s + 5) + MEDIAN / 2);
          hits.push(block(c[0], c[2], c[3], 5.1, MEDIAN / 2, tall ? 'the concrete barrier' : 'the divider', tall ? 0.86 : 0.4));
        }
        if (!tall)
          for (let i = 0; i < 26; i++) {
            const s = s0 + i * 3.85 + 1,
              c = spot(s, half(s) + MEDIAN / 2 + (hash(i + n) - 0.5) * 0.8, 0.1);
            if (i % 7 === 3) green.ashoka.push([c[0], c[1], c[2], i, 0.42 + hash(i * 3 + n) * 0.2]);
            else green.shrub.push([c[0], c[1], c[2], i * 2.1, 0.7 + hash(i + n * 3) * 0.6]);
          }
      }
      if (kind === 'elevated' && two) {
        /* the Sohna Road elevated corridor, seen from underneath */
        const m = t => half(t) + MEDIAN / 2,
          Y = 9.4,
          grey = [0.86, 0.85, 0.82];
        strip(
          L.conc,
          t => m(t) + 9.5,
          t => m(t) - 9.5,
          Y - 0.05,
          Y - 0.05,
          { size: 4, colour: grey.map(c => c * 0.8) },
        );
        for (const e of [-1, 1]) {
          strip(
            L.conc,
            t => m(t) + e * 9.5,
            t => m(t) + e * 9.5,
            e > 0 ? Y - 0.2 : Y + 1.2,
            e > 0 ? Y + 1.2 : Y - 0.2,
            { size: 3, colour: grey },
          );
          strip(
            L.conc,
            t => m(t) + e * 9.5,
            t => m(t) + e * 9.5,
            e > 0 ? Y + 1.2 : Y - 0.2,
            e > 0 ? Y - 0.2 : Y + 1.2,
            { size: 3, colour: grey },
          );
          /* box girders */
          strip(
            L.conc,
            t => m(t) + e * 5.4,
            t => m(t) + e * 4.4,
            Y - 0.05,
            Y - 1.7,
            { size: 4, colour: grey.map(c => c * 0.9) },
          );
          strip(
            L.conc,
            t => m(t) + e * 4.4,
            t => m(t) + e * 5.4,
            Y - 1.7,
            Y - 0.05,
            { size: 4, colour: grey.map(c => c * 0.9) },
          );
          strip(
            L.conc,
            t => m(t) + Math.max(e * 4.4, e * 1.6),
            t => m(t) + Math.min(e * 4.4, e * 1.6),
            Y - 1.7,
            Y - 1.7,
            { size: 4, colour: grey.map(c => c * 0.72) },
          );
        }
        for (const s of [s0 + 17, s0 + 50, s0 + 83]) {
          const a = spot(s, m(s), 0);
          solidPut(cyl(0.95, 1.05, 6.6, 'y', 28).translate(0, 3.3, 0), 0xb9b5ac, a);
          for (const [y, w, h] of [
            [6.9, 5.4, 0.7],
            [7.45, 9.6, 0.5],
          ])
            solidPut(slab(2.1, h, w).translate(0, y, 0), 0xb4b0a7, a);
          for (let i = 0; i < 4; i++)
            solidPut(cyl(1.07, 1.08, 0.28, 'y', 28).translate(0, 0.95 + i * 0.28, 0), i % 2 ? 0x1c1c1c : 0xe0b322, a);
          hits.push(circle(a[0], a[2], 1.1, 'a pillar of the flyover', 9));
        }
      }
      if (kind === 'highway') {
        strip(
          railM,
          t => -half(t) - 0.5,
          t => -half(t) - 0.5,
          0.42,
          0.74,
        );
        for (let i = 0; i < 25; i++) solidPut(slab(0.09, 0.8, 0.12), 0x8d9194, spot(s0 + i * 4, -half(s0 + i * 4) - 0.58, 0.38));
        for (let s = s0; s < s1; s += 10) {
          const c = spot(s + 5, -half(s + 5) - 0.6);
          hits.push(block(c[0], c[2], c[3], 5.1, 0.12, 'the crash barrier', 0.8));
        }
      }

      /* ---- street lights, and the light they throw ---- */
      for (let i = -1; i < 4; i++) {
        const s = i < 0 ? s0 - 18 : s0 + 16 + i * 33 + (i > 2 ? 1 : 0);
        if (s < 0) continue;
        const mids = two && kind !== 'elevated',
          a = spot(s, mids ? half(s) + MEDIAN / 2 : -half(s) - 0.75, 0);
        if (kind === 'elevated' || (!mids && !free(a[0], a[2], -0.2 - 5 + half(s)))) continue;
        for (const e of mids ? [-1, 1] : [1]) lamps.push([a[0] - Math.sin(a[3]) * e * 1.95, a[1] + 8.24, a[2] + Math.cos(a[3]) * e * 1.95]);
        if (i < 0 || i > 2) continue; // built by the next stretch; here only its light counts
        solidPut(cyl(0.06, 0.11, 8.4, 'y', 10).translate(0, 4.2, 0), 0x8a8f92, a);
        for (const e of mids ? [-1, 1] : [1]) {
          solidPut(slab(0.07, 0.07, 2).translate(0, 8.35, e * 0.95), 0x8a8f92, a);
          put(glow, slab(0.26, 0.06, 0.62).translate(0, 8.3, e * 1.95), a);
          (G.userData.lamps ??= []).push([a[0] - Math.sin(a[3]) * e * 1.95, a[1] + 8.24, a[2] + Math.cos(a[3]) * e * 1.95, 1.5, 1]);
          const o = mids ? half(s) + MEDIAN / 2 + e * 3.4 : -half(s) + 1.8,
            q = spot(s, o, 0.03);
          floor.round(q, 11.5, 8, 0.26);
        }
        floor.round([a[0], a[1] + 0.155, a[2], a[3]], 0.36, 0.36, 0, 0.5);
        if (!mids) hits.push(circle(a[0], a[2], 0.13, 'a lamp post', 8));
      }
      /* how much light reaches a point from all of them. Without a normal it is a tree, lit from any side */
      const shine = (x, y, z, nx, ny, nz) => {
        let e = 0;
        for (const l of lamps) {
          const dx = l[0] - x,
            dy = l[1] - y,
            dz = l[2] - z,
            d2 = dx * dx + dy * dy + dz * dz;
          if (d2 > 1100) continue;
          const facing = nx === undefined ? 0.7 : Math.max(0, (dx * nx + dy * ny + dz * nz) / Math.sqrt(d2)) * 0.9 + 0.1;
          e += (facing * 30 * (1 - d2 / 1100) ** 2) / (26 + d2);
        }
        return e;
      };
      pile.lamp = shine;

      /* water tanks on their stands, a dish, a stair pipe: what every roof here has. y: height of the roof */
      const roof = (s, off, y, side, W) => {
        const d = dice(s * 1.7 + side * 5),
          put1 = (g, c, x, z) => solidPut(g, c, spot(s + x, off + side * z, y));
        for (let i = 0; i < 1 + (d() > 0.45); i++) {
          const x = (d() - 0.5) * (W - 3) * 0.8,
            z = d() * 3,
            dark = d() > 0.3;
          put1(slab(1.35, 0.1, 1.35).translate(0, 0.95, 0), 0x9b958a, x, z);
          for (const [a, b] of [
            [-0.5, -0.5],
            [0.5, -0.5],
            [-0.5, 0.5],
            [0.5, 0.5],
          ])
            put1(slab(0.12, 0.9, 0.12).translate(a, 0.45, b), 0x8a8f92, x, z);
          put1(cyl(0.58, 0.6, 1.15, 'y', 14).translate(0, 1.58, 0), dark ? 0x17181a : 0xd9dcd8, x, z);
          for (const h of [1.25, 1.6, 1.95]) put1(cyl(0.62, 0.62, 0.05, 'y', 14).translate(0, h, 0), dark ? 0x17181a : 0xd9dcd8, x, z);
          put1(cyl(0.22, 0.58, 0.22, 'y', 14).translate(0, 2.26, 0), dark ? 0x17181a : 0xd9dcd8, x, z);
        }
        if (d() > 0.35) {
          const x = (d() - 0.5) * (W - 2);
          put1(cyl(0.02, 0.02, 1.1, 'y', 6).translate(0, 1.4, 0), 0x7d8286, x, -2.4);
          put1(
            new T.SphereGeometry(0.52, 12, 4, 0, 6.283, 0, 0.8).translate(0, -0.45, 0).rotateX(2.2).translate(0, 1.95, 0),
            0xc9ccca,
            x,
            -2.4,
          );
        }
      };

      /* ---- what stands on each side ---- */
      const lot = { sector: 13.2, market: 6.6, office: 42, arterial: 30, highway: 48, sohna: 36, elevated: 36 };
      for (const side of [-1, 1]) {
        /* Plots are stretched so that a whole number of them fills the stretch. They used to run over its end, into the first
           plot of the next one, and two walls in the same place flicker. */
        for (let s = s0; s < s1 - 3;) {
          const kd = kindAt(s),
            LW = 100 / Math.round(100 / lot[kd]),
            r = dice(s * 0.37 + side * 91),
            c = s + LW / 2;
          s += LW;
          if (s > s1 + 0.5 || c > end + 130) break;
          if (side < 0 && Math.abs(c - end) < (kd === 'market' ? 7 : 19)) continue; // kept free for the chai
          const edge = side < 0 ? half(c) : right(c),
            p = at(c),
            /* along the front from left to right as you face it, and towards the road */
            u = [-side * Math.cos(p.h), 0, -side * Math.sin(p.h)],
            lay = (W, back) => {
              const f = spot(c, side * (edge + back));
              return [f[0] - (u[0] * W) / 2, f[1], f[2] - (u[2] * W) / 2];
            },
            solidAt = (W, D, back, kindOf, h) => {
              const m = spot(c, side * (edge + back + D / 2));
              floor.foot(lay(W, back), u, W, D, 1.7, 0.62, m[1] - 0.05);
              hits.push(block(m[0], m[2], p.h, W / 2, D / 2, kindOf, h));
            };
          pile.floor = p.y;
          if (kd === 'sector') {
            const W = Math.min(LW - 0.5, 11 + r() * 1.7),
              D = 11,
              B = 6.4,
              m = spot(c, side * (edge + B + D / 2));
            if (!free(m[0], m[2], 7.4)) continue;
            roof(c, side * (edge + B + 3), house(pile, lay(W, B), u, W, D, r), side, W);
            solidAt(W, D, B, 'a house', 12);
            fence(
              c,
              LW,
              side,
              2.7,
              1.5,
              r() > 0.6 ? 'stone' : 'plasterB',
              WALLS[Math.floor(r() * WALLS.length)],
              r() * LW,
              r() > 0.5 ? 'gateA' : 'gateB',
            );
            if (r() > 0.4) cars.push([c + (r() - 0.5) * 7, side * (edge + 1.2), r(), side < 0 ? 0 : Math.PI]);
            if (r() > 0.55) {
              const t = spot(c + (r() - 0.5) * 8, side * (edge + 4.6));
              green[r() > 0.5 ? 'ashoka' : 'neem'].push([t[0], t[1], t[2], r() * 6, 0.55 + r() * 0.3]);
            }
          } else if (kd === 'market') {
            const B = 4.6,
              m = spot(c, side * (edge + B + 5));
            if (!free(m[0], m[2], 5)) continue;
            const S = SHOPS[Math.floor(r() * SHOPS.length)];
            roof(c, side * (edge + B + 2.6), shop(pile, lay(LW, B), u, LW, 9, r, S), side, LW);
            solidAt(LW, 9, B, 'a shop', 8);
            const g = sign(S[0], LW - 0.3, 0.98, S[3], S[4], S[1]),
              f = spot(c, side * (edge + B - 0.12), 3.6);
            g.position.set(f[0], f[1], f[2]);
            g.rotation.y = -p.h + (side < 0 ? 0 : Math.PI);
            hang(g);
            /* a canvas awning */
            if (r() > 0.35) {
              const a = lay(LW, B - 1.5),
                b = [
                  [0.62, 0.16, 0.12],
                  [0.12, 0.3, 0.5],
                  [0.1, 0.36, 0.22],
                  [0.75, 0.5, 0.12],
                ][Math.floor(r() * 4)],
                v = [u[2] * 0.93, 0.37, -u[0] * 0.93];
              pile.quad([a[0], a[1] + 2.55, a[2]], u, v, LW, 1.6, 'plasterA', b);
              pile.quad(
                [a[0] + u[0] * LW, a[1] + 2.55, a[2] + u[2] * LW],
                [-u[0], 0, -u[2]],
                v,
                LW,
                1.6,
                'plasterA',
                b.map(q => q * 0.6),
              );
            }
            if (r() > 0.35) cars.push([c, side * (edge + 1.3), r(), side < 0 ? 0 : Math.PI]);
          } else {
            const office = kd === 'office',
              tall = office ? 12 + r() * 16 : kd === 'highway' ? 6 + r() ** 2 * 20 : kd === 'arterial' ? 3 + r() ** 2 * 9 : 6 + r() * 14,
              W = office ? 27 + r() * 9 : LW * (0.55 + r() * 0.22),
              D = office ? 24 : 16,
              back = office ? 13 : kd === 'highway' ? 26 : 16,
              glassy = office || r() > (kd === 'arterial' ? 0.75 : 0.5),
              m = spot(c, side * (edge + back + D / 2));
            if (!free(m[0], m[2], Math.hypot(W, D) / 2)) continue;
            const [w2, d2] = tower(
              pile,
              lay(W, back),
              u,
              W,
              D,
              Math.round(tall),
              glassy ? (r() > 0.4 ? 'glassA' : 'glassB') : r() > 0.5 ? 'flatA' : 'flatB',
              r,
            );
            solidAt(w2, d2, back, 'a building', 40);
            if (kd !== 'highway')
              fence(c, LW, side, 2.9, 1.7, r() > 0.5 ? 'plasterB' : 'stone', WALLS[Math.floor(r() * WALLS.length)], LW * 0.8, 'gateA');
            for (let i = 0; i < 4; i++) {
              const t = spot(c + (i - 1.5) * (LW / 4) + r() * 3, side * (edge + 5 + r() * (back - 7)));
              if (free(t[0], t[2], 1))
                green[r() > 0.6 ? 'ashoka' : r() > 0.5 ? 'fig' : 'neem'].push([t[0], t[1], t[2], r() * 6, 0.7 + r() * 0.5]);
            }
            /* a hoarding on legs */
            if (!office && r() > 0.66) {
              const A = ADS[Math.floor(r() * ADS.length)],
                g = sign(A[0], 9, 3.6, A[2], A[3], A[1]),
                f = spot(c + LW * 0.36, side * (edge + 6.5), 6.4);
              if (free(f[0], f[2], 5)) {
                g.position.set(f[0], f[1], f[2]);
                g.rotation.y = -p.h - Math.PI / 2 + side * 0.35;
                hang(g);
                for (const e of [-3, 3]) {
                  const q = [f[0] + Math.cos(g.rotation.y) * e, p.y, f[2] - Math.sin(g.rotation.y) * e, p.h];
                  solidPut(cyl(0.13, 0.13, 6, 'y', 10).translate(0, 3, 0), 0x5b5f62, q);
                }
              }
            }
          }
        }
        /* trees along the footpath */
        for (let i = 0; i < 9; i++) {
          const s = s0 + i * 11 + hash(n * 3 + i + side) * 5,
            kd = kindAt(s);
          if (kd === 'market' || kd === 'elevated' || hash(n * 7 + i * 3 + side) > (kd === 'highway' ? 0.45 : 0.66)) continue;
          const o = (side < 0 ? half(s) : right(s)) + (kd === 'highway' ? 4 + hash(i + n) * 14 : 1.55 + hash(i + n) * 0.5),
            a = spot(s, side * o, 0.1);
          if (!free(a[0], a[2], -1.2) || (Math.abs(s - end) < 15 && side < 0)) continue;
          const k = 0.72 + hash(i * 5 + n) * 0.5,
            q = hash(i * 7 + n * 3 + side);
          green[q > 0.62 ? 'fig' : 'neem'].push([a[0], a[1], a[2], i * 1.7 + n, k]);
          hits.push(circle(a[0], a[2], 0.24 * k + 0.05, 'a tree', 5));
          floor.round([a[0], a[1] + 0.06, a[2], a[3]], 0.95 * k, 0.95 * k, 0, 0.62);
        }
      }
      /* ---- what a street collects ---- */
      if (kind !== 'highway' && kind !== 'elevated') {
        /* iron lids in the road and gratings at its edge. They lie flat: nothing to hit */
        for (let i = 0; i < 3; i++) {
          const s = s0 + 9 + i * 34 + hash(n * 11 + i) * 14,
            a = spot(s, (hash(n * 5 + i * 7) - 0.5) * half(s) * 1.2, 0.004);
          solidPut(cyl(0.33, 0.33, 0.012, 'y', 18), 0x4a4742, a);
          for (const t of [-0.12, 0, 0.12]) solidPut(slab(0.4 - Math.abs(t), 0.018, 0.035).translate(0, 0, t), 0x5d5953, a);
          floor.round([a[0], a[1] + 0.004, a[2], a[3]], 0.5, 0.5, 0, 0.3);
        }
        for (const side of [-1, 1])
          for (let i = 0; i < 3; i++) {
            const s = s0 + 21 + i * 33 + side * 5,
              a = spot(s, side * ((side < 0 ? half(s) : right(s)) - 0.24), 0.006);
            solidPut(slab(0.86, 0.012, 0.36), 0x26241f, a);
            for (let k = -3; k <= 3; k++) solidPut(slab(0.035, 0.012, 0.36).translate(k * 0.125, 0.008, 0), 0x6d675d, a);
          }
        /* on the footpath: a power box, or what is left over from building */
        for (const side of [-1, 1]) {
          const k = hash(n * 13 + side * 4),
            s = s0 + 27 + hash(n * 3 + side) * 46,
            a = spot(s, side * ((side < 0 ? half(s) : right(s)) + 2.1), 0.145);
          if (!free(a[0], a[2], -3.8) || Math.abs(s - end) < 16 || hits.some(h => h.r && Math.hypot(h.x - a[0], h.z - a[2]) < 1.6))
            continue;
          if (k < 0.42) {
            const green_ = k < 0.2 ? 0x5e7265 : 0x8d8f8a;
            solidPut(slab(1.02, 0.16, 0.5).translate(0, 0.08, 0), 0x9b958a, a);
            solidPut(slab(0.9, 1.15, 0.38).translate(0, 0.73, 0), green_, a);
            solidPut(slab(0.98, 0.05, 0.46).translate(0, 1.33, 0), green_, a);
            for (const x of [-0.2, 0.2]) solidPut(slab(0.36, 0.95, 0.02).translate(x, 0.73, -side * 0.2), k < 0.2 ? 0x526458 : 0x7d7f7a, a);
            solidPut(slab(0.2, 0.2, 0.01).translate(-0.2, 0.95, -side * 0.215), 0xe0b322, a);
            hits.push(block(a[0], a[2], a[3], 0.5, 0.24, 'a power box', 1.3));
            floor.round([a[0], a[1] + 0.012, a[2], a[3]], 0.95, 0.6, 0, 0.7);
          } else if (k < 0.72 && kind !== 'office') {
            solidPut(new T.ConeGeometry(0.85, 0.5, 14, 2).translate(0, 0.24, 0), 0xa58e63, a);
            const b = spot(s + 1.9, side * ((side < 0 ? half(s + 1.9) : right(s + 1.9)) + 2.05), 0.145);
            for (let y = 0; y < 4; y++)
              for (let x = 0; x < 4; x++)
                solidPut(
                  slab(0.225, 0.07, 0.44)
                    .rotateY((hash(x + y * 5 + n) - 0.5) * 0.12)
                    .translate((x - 1.5) * 0.235, 0.037 + y * 0.074, 0),
                  [0x9c4a32, 0x8f4430, 0xa9553a][(x + y * 2) % 3],
                  b,
                );
            floor.round([a[0], a[1] + 0.012, a[2], a[3]], 1.15, 1.15, 0, 0.55);
            floor.round([b[0], b[1] + 0.012, b[2], b[3]], 0.75, 0.5, 0, 0.6);
          }
        }
      }
      /* ---- power lines through the sectors: leaning poles, too many wires ---- */
      if (kind === 'sector' || kind === 'market') {
        const pole = s => {
          const a = spot(s, right(s) + 2.1, 0);
          return [a, hash(s) * 0.06 - 0.03];
        };
        for (let i = 0; i < 3; i++) {
          const s = s0 + 8 + i * 33.4,
            [a] = pole(s),
            [b] = pole(s + 33.4);
          if (!free(a[0], a[2], -4.4)) continue;
          solidPut(cyl(0.09, 0.14, 7.6, 'y', 8).translate(0, 3.8, 0), 0x9b958a, a);
          solidPut(slab(0.08, 0.08, 1.5).translate(0, 7.1, 0), 0x55585a, a);
          solidPut(slab(0.08, 0.08, 1.1).translate(0, 6.6, 0), 0x55585a, a);
          hits.push(circle(a[0], a[2], 0.16, 'a power pole', 7));
          floor.round([a[0], a[1] + 0.16, a[2], a[3]], 0.42, 0.42, 0, 0.5);
          for (let w = 0; w < 6; w++) {
            const y = 7.12 - (w > 3 ? 0.55 : 0) - (w === 5 ? 0.5 : 0),
              z = [-0.65, -0.25, 0.25, 0.65, -0.4, 0.4][w],
              sag = 0.5 + hash(w + i + n) * 0.7;
            let last = null;
            for (let k = 0; k <= 7; k++) {
              const f = k / 7,
                h = a[3] + (b[3] - a[3]) * f,
                v = [
                  a[0] + (b[0] - a[0]) * f - Math.sin(h) * z,
                  a[1] + (b[1] - a[1]) * f + y - Math.sin(f * Math.PI) * sag,
                  a[2] + (b[2] - a[2]) * f + Math.cos(h) * z,
                ];
              if (last) wires.push(...last, ...v);
              last = v;
            }
          }
        }
      }
      /* ---- green road signs before each junction ---- */
      for (const t of road.turns) {
        const s = t.s - 70;
        if (!t.name || s < s0 || s >= s1) continue;
        const a = spot(s, -half(s) - 1.7, 0),
          m = sign(t.name, 4.4, 1.5, '#0c5c35', '#ffffff', t.side < 0 ? '← turn left' : 'turn right →');
        m.position.set(a[0], a[1] + 4.2, a[2]);
        m.rotation.y = -a[3] - Math.PI / 2;
        G.add(m);
        solidPut(cyl(0.08, 0.08, 4.9, 'y', 10).translate(0.06, 2.45, 0), 0x7d8286, a);
        hits.push(circle(a[0], a[2], 0.1, 'a road sign', 5));
      }

      /* ---- where the ride ends ---- */
      if (end >= s0 && end < s1) {
        const p = at(end),
          u = [Math.cos(p.h), 0, Math.sin(p.h)],
          bz = -half(end),
          o = (x, z, y = 0.145) => [p.x + u[0] * x - Math.sin(p.h) * (bz - z), p.y + y, p.z + u[2] * x + Math.cos(p.h) * (bz - z)], // x along, z back from the kerb
          face = -p.h - Math.PI / 2, // looking at the road
          r = dice(end);
        pile.floor = p.y;
        if (kindAt(end) === 'market') {
          const W = 9.9;
          for (let i = 0; i < 3; i++) shop(pile, o(-W / 2 + i * 3.3, 4.6, 0), u, 3.3, 9, r, ['', '', i === 1 ? 'food' : 'kirana']);
          const g = sign(board1[0], 9.6, 1.15, '#a3161a', '#fff3cf', board1[1]),
            f = o(0, 4.35, 3.72);
          g.position.set(...f);
          g.rotation.y = -p.h;
          G.add(g);
          hits.push(block(...(q => [q[0], q[2]])(o(0, 6.2)), p.h, 4.9, 3.6, 'the chai stall', 3));
        } else {
          const W = 16.5;
          for (let i = 0; i < 5; i++) {
            const q = o(-W / 2 + i * 3.3, 8, 0);
            pile.quad(q, u, UP, 3.3, 2.9, ['shut', 'food', 'half', 'kirana', 'shut'][i], [1, 1, 1], { lit: 1.1 });
          }
          pile.wall(o(-W / 2, 8, 2.9), u, UP, W, 1.6, 'brick', [1, 0.96, 0.92], r);
          pile.wall(o(W / 2, 8, 0), [u[2], 0, -u[0]], UP, 8, 4.5, 'brick', [0.95, 0.92, 0.9], r);
          pile.wall(o(-W / 2, 16, 0), [-u[2], 0, u[0]], UP, 8, 4.5, 'brick', [0.95, 0.92, 0.9], r);
          pile.quad(o(-W / 2, 8, 4.5), u, [u[2], 0, -u[0]], W, 8, 'concrete', [0.8, 0.78, 0.74]);
          /* a long tin roof on posts, seen from both sides */
          const v = [u[2] * 0.985, 0.17, -u[0] * 0.985];
          pile.quad(o(-W / 2 - 0.4, 3.3, 2.75), u, v, W + 0.8, 4.9, 'shut', [0.95, 0.9, 0.82], { crop: [0.1, 0.1, 0.9, 0.8] });
          pile.quad(o(W / 2 + 0.4, 3.3, 2.73), [-u[0], 0, -u[2]], v, W + 0.8, 4.9, 'shut', [0.5, 0.48, 0.45], {
            crop: [0.1, 0.1, 0.9, 0.8],
          });
          for (let i = 0; i <= 4; i++)
            solidPut(cyl(0.05, 0.05, 2.8, 'y', 10).translate(0, 1.4, 0), 0x4d5356, [...o(-W / 2 + (i * W) / 4, 3.5, 0), p.h]);
          const g = sign(board1[0], 11, 1.5, '#a3161a', '#fff3cf', board1[1]),
            f = o(0, 3.2, 3.75);
          g.position.set(...f);
          g.rotation.y = -p.h;
          G.add(g);
          for (const [x, z, a] of [
            [-6.2, 5.6, 0.1],
            [-3.8, 5.9, -0.15],
            [5.6, 5.7, 0.12],
          ]) {
            prop(G, 'cot', o(x, z), -p.h + Math.PI / 2 + a);
            if (x !== -3.8) prop(G, 'sit', o(x + 1.3, z - 0.3), face + a * 3);
          }
          green.neem.push([...o(-W / 2 - 2.2, 4.4, 0), 1, 1.15]);
          hits.push(block(...(q => [q[0], q[2]])(o(0, 5.6)), p.h, W / 2 + 0.6, 2.9, 'the dhaba', 3));
        }
        const cz = kindAt(end) === 'market' ? 3.5 : 6.2;
        prop(G, 'counter', o(0.2, cz), face);
        prop(G, 'stand', o(0.1, cz + 0.85), face + 0.1);
        prop(G, 'stand', o(-1.7, cz - 0.9), face + 2.4);
        prop(G, 'stand', o(-2.35, cz - 0.55), face - 0.9);
        prop(G, 'sit', o(2.5, cz - 0.35), face + 0.5);
        prop(G, 'sit', o(3.2, cz - 0.1), face - 0.7);
        prop(G, 'moped', o(-4.3, 1.0), -p.h - 0.5, 0x7a1f1c);
        prop(G, 'moped', o(4.9, 1.1), -p.h - 0.6, 0x2d4a6b);
        for (const x of [-4.3, 4.9]) hits.push(circle(...(q => [q[0], q[2]])(o(x, 1.05)), 0.7, 'a parked scooter', 1.1));
        /* a string of bulbs */
        for (let i = 0; i < 17; i++) {
          const q = o(-4 + i * 0.5, cz - 0.6, 2.72 - Math.sin((i / 16) * Math.PI) * 0.28);
          put(glow, new T.SphereGeometry(0.045, 8, 6), [...q, p.h]);
          if (i % 2 === 0) (G.userData.lamps ??= []).push([...q, 0.3, 0.55]);
        }
      }

      /* ---- into the scene ---- */
      for (const [m, list] of hung) G.add(new T.Mesh(mergeGeometries(list, false), m));
      for (const [m, list] of flat) {
        const q = new T.Mesh(mergeGeometries(list, false), m);
        q.receiveShadow = true;
        q.castShadow = m === L.conc;
        if (m !== L.conc) down(q); // kerbs and the flyover stand up, so the road can mirror them
        G.add(q);
      }
      const w = pile.mesh(L.wall);
      if (w) G.add(w);
      if (solid.length) {
        const q = new T.Mesh(join(solid), solidM);
        q.castShadow = q.receiveShadow = true;
        G.add(q);
      }
      if (glow.length) G.add(new T.Mesh(mergeGeometries(glow, false), glowM));
      if (wires.length) {
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(wires, 3));
        G.add(new T.LineSegments(g, wireM));
      }
      for (const k in green) if (green[k].length) plant(G, k, green[k], shine);
      /* cars left half on the footpath, as they are */
      const ok = [];
      for (const [s, off, r, turn] of cars) {
        const a = spot(s, off, 0.145);
        if (!near.every(q => (q[0] - a[0]) ** 2 + (q[1] - a[2]) ** 2 > 4.4 ** 2)) continue;
        if (hits.some(o => o.r && Math.hypot(o.x - a[0], o.z - a[2]) < 2.4) || ok.some(o => Math.hypot(o.a[0] - a[0], o.a[2] - a[2]) < 4.6))
          continue;
        ok.push({ a, r, turn: -a[3] + turn + (r - 0.5) * 0.08 });
      }
      for (const { a, turn } of ok) {
        hits.push(block(a[0], a[2], -turn, 1.9, 0.84, 'a parked car', 1.45));
        floor.round([a[0], a[1] + 0.012, a[2], -turn], 2.7, 1.45, 0, 1);
      }
      const lie = floor.mesh();
      if (lie) {
        down(lie);
        G.add(lie);
      }
      if (ok.length) parked(G, ok);
      return hits;
    },
  };
}
