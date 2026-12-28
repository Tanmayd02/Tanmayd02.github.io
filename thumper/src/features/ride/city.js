/* Gurgaon beside the road. The road is real; the buildings are not. What stands here depends on the kind of road:
   builder floors in the sectors, shops in the market, towers by Cyber City and Sohna Road, and the elevated corridor
   over Sohna Road after Subhash Chowk. Everything is repeatable: the same place always looks the same. */
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cyl, clamp } from '../../models/procedural/kit.js';
import { zoneAt } from './roads.js';

export const DIVIDED = new Set(['arterial', 'highway', 'sohna', 'elevated']);
const MEDIAN = 2.6;
/* the middle of the road coming the other way */
export const farSide = w => w + MEDIAN;

const slab = (w, h, d) => new T.BoxGeometry(w, h, d);
/* a small hatchback seen from the side, pulled out to its width. White, so each one can be given a colour */
function hatchback() {
  const pull = (pts, w) => {
      const g = new T.ExtrudeGeometry(new T.Shape(pts.map(p => new T.Vector2(...p))), { depth: w, bevelEnabled: false });
      return g.translate(0, 0, -w / 2);
    },
    out = [
      [
        pull(
          [
            [-1.82, 0.32],
            [1.84, 0.32],
            [1.9, 0.62],
            [1.72, 0.82],
            [0.92, 0.94],
            [-1.72, 0.98],
            [-1.88, 0.7],
          ],
          1.66,
        ),
        0xffffff,
      ],
      [
        pull(
          [
            [-1.62, 0.96],
            [0.98, 0.92],
            [0.36, 1.42],
            [-1.36, 1.44],
          ],
          1.5,
        ),
        0x1b2226,
      ],
      [
        pull(
          [
            [-1.4, 1.42],
            [0.4, 1.4],
            [0.2, 1.5],
            [-1.2, 1.52],
          ],
          1.46,
        ),
        0xffffff,
      ],
    ];
  for (const x of [-1.16, 1.18]) {
    out.push([cyl(0.31, 0.31, 1.7, 'z', 16).translate(x, 0.31, 0), 0x17181a]);
    out.push([cyl(0.18, 0.18, 1.72, 'z', 12).translate(x, 0.31, 0), 0x9ea2a5]);
  }
  for (const z of [-0.62, 0.62]) {
    out.push([slab(0.06, 0.16, 0.34).translate(1.8, 0.7, z), 0xe9edf0]);
    out.push([slab(0.06, 0.2, 0.24).translate(-1.85, 0.8, z), 0x8f1a16]);
  }
  return out;
}
const PAINT = [0xffffff, 0xf4f4f2, 0xb9bdc1, 0x6d7277, 0x8f1f1c, 0x2c3f5c, 0xd8d3c8].map(c => new T.Color(c));
const hash = n => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};
const SHOPS = [
  'CHEMIST',
  'MOMOS',
  'BAKERY',
  'MOBILE POINT',
  'TAILOR',
  'SWEETS',
  'BOOK DEPOT',
  'SALON',
  'JUICE BAR',
  'HARDWARE',
  'OPTICIAN',
  'ROLLS',
];

/* one picture of a wall, four storeys by four bays, and which of its windows are lit at night */
function facade(kind) {
  const N = 256,
    c = document.createElement('canvas'),
    e = document.createElement('canvas');
  c.width = c.height = e.width = e.height = N;
  const x = c.getContext('2d'),
    y = e.getContext('2d'),
    q = N / 4;
  x.fillStyle = kind === 'glass' ? '#7f93a3' : '#ffffff';
  x.fillRect(0, 0, N, N);
  y.fillStyle = '#000';
  y.fillRect(0, 0, N, N);
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++) {
      const r = hash(i * 7 + j * 13 + (kind === 'glass' ? 3 : 0)),
        lit = r > 0.52;
      if (kind === 'glass') {
        x.fillStyle = `hsl(205 ${20 + r * 14}% ${34 + r * 20}%)`;
        x.fillRect(i * q + 2, j * q + 5, q - 4, q - 10);
        x.fillStyle = 'rgba(255,255,255,.10)';
        x.fillRect(i * q + 2, j * q + 5, q - 4, 12);
        if (lit) {
          y.fillStyle = `rgba(255,${222 + r * 20},180,${0.35 + r * 0.4})`;
          y.fillRect(i * q + 2, j * q + 5, q - 4, q - 10);
        }
      } else {
        x.fillStyle = 'rgba(0,0,0,.10)';
        x.fillRect(i * q, j * q, q, 3);
        x.fillStyle = '#3a4750';
        const wide = i % 2 ? 0.62 : 0.4;
        x.fillRect(i * q + (q * (1 - wide)) / 2, j * q + 18, q * wide, i % 2 ? 40 : 28);
        x.fillStyle = 'rgba(255,255,255,.35)';
        x.fillRect(i * q + q / 2 - 1, j * q + 18, 2, i % 2 ? 40 : 28);
        if (lit) {
          y.fillStyle = `rgb(255,${190 + r * 50},${110 + r * 60})`;
          y.fillRect(i * q + (q * (1 - wide)) / 2, j * q + 18, q * wide, i % 2 ? 40 : 28);
        }
      }
    }
  const tex = d => {
    const t = new T.CanvasTexture(d);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  return new T.MeshStandardMaterial({
    map: tex(c),
    emissiveMap: tex(e),
    emissive: 0xffffff,
    emissiveIntensity: 0,
    vertexColors: true,
    roughness: kind === 'glass' ? 0.22 : 0.92,
    metalness: kind === 'glass' ? 0.35 : 0,
  });
}

export function createCity({ join, solidM, board, glowM, treeGeo, treeM }) {
  const wallM = facade('wall'),
    glassM = facade('glass'),
    footM = new T.MeshStandardMaterial({ color: 0x9d968b, roughness: 1, side: T.DoubleSide }),
    deckM = new T.MeshStandardMaterial({ color: 0xa9a69f, roughness: 0.95, side: T.DoubleSide }),
    greenM = new T.MeshStandardMaterial({ color: 0x55683a, roughness: 1, side: T.DoubleSide }),
    railM = new T.MeshStandardMaterial({ color: 0xb4b8bb, roughness: 0.5, metalness: 0.5, side: T.DoubleSide }),
    carGeo = join(hatchback()),
    signs = new Map(); // the same sign is one picture, however often it is put up
  const sign = (txt, w, h, bg, fg, sub) => {
    const k = [txt, w, h, bg, sub].join();
    if (!signs.has(k)) signs.set(k, board(txt, w, h, bg, fg, sub));
    const m = signs.get(k);
    return new T.Mesh(m.geometry.clone(), m.material);
  };
  const tint = (g, c) => {
    const q = new T.Color(c),
      n = g.attributes.position.count,
      a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([q.r, q.g, q.b], i * 3);
    return g.setAttribute('color', new T.BufferAttribute(a, 3));
  };
  /* a block whose windows keep their size however big it is */
  const block = (w, h, d, colour, bay = 3.3, floor = 3.2) => {
    const g = new T.BoxGeometry(w, h, d),
      uv = g.attributes.uv,
      n = g.attributes.normal;
    for (let i = 0; i < uv.count; i++) {
      if (Math.abs(n.getY(i)) > 0.5) uv.setXY(i, 0.001, 0.999);
      else uv.setXY(i, (uv.getX(i) * Math.round((Math.abs(n.getX(i)) > 0.5 ? d : w) / bay)) / 4, (uv.getY(i) * Math.round(h / floor)) / 4);
    }
    return tint(g.translate(0, h / 2, 0), colour);
  };

  return {
    night(level) {
      wallM.emissiveIntensity = level * 0.9;
      glassM.emissiveIntensity = level * 0.7;
    },
    /* at: centre line, w: road width, road: layRoad(), end: metres to the finish, asphalt: the road's own material */
    chunk(G, n, { at, w, road, end, asphalt, night }) {
      const s0 = n * 100,
        half = w / 2,
        walls = [],
        glass = [],
        solid = [],
        glow = [],
        trees = [],
        cars = [],
        flat = new Map(); // strips along the road, joined up per material
      const spot = (s, off, y = 0) => {
        const p = at(s);
        return [p.x - Math.sin(p.h) * off, p.y + y, p.z + Math.cos(p.h) * off, p.h];
      };
      /* nothing may stand on any part of the road, also not where it comes round a corner */
      const mid = at(s0 + 50),
        near = road.pts.filter((q, i) => i % 2 === 0 && Math.hypot(q[0] - mid.x, q[1] - mid.z) < 220),
        free = (x, z, r) => near.every(q => (q[0] - x) ** 2 + (q[1] - z) ** 2 >= (r + half + 0.6) ** 2);
      const put = (list, g, [x, y, z, h], turn = 0) => list.push(g.rotateY(-h + turn).translate(x, y, z)),
        solidPut = (g, c, at_, turn = 0) => solid.push([g.rotateY(-at_[3] + turn).translate(at_[0], at_[1], at_[2]), c]);
      /* a strip along the road between two offsets */
      const strip = (a, b, ya, yb, m, uv, from = s0, to = s0 + 100) => {
        const P = [],
          U = [],
          I = [],
          k = Math.max(1, Math.round((to - from) / 4));
        for (let i = 0; i <= k; i++) {
          const s = from + ((to - from) * i) / k,
            p = spot(s, a, ya),
            q = spot(s, b, yb);
          P.push(p[0], p[1], p[2], q[0], q[1], q[2]);
          U.push(0, s / 8, uv ? 1 : 0, s / 8);
          if (i < k) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
        }
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
        g.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
        g.setIndex(I);
        g.computeVertexNormals();
        if (g.attributes.normal.getY(0) < 0) {
          g.setIndex(I.map((_, i) => I[i - (i % 3) + [0, 2, 1][i % 3]]));
          g.computeVertexNormals();
        }
        flat.has(m) ? flat.get(m).push(g) : flat.set(m, [g]);
      };
      const kindAt = s => zoneAt(road, clamp(s, 0, road.length - 1)).kind,
        kind = kindAt(s0 + 50),
        divided = DIVIDED.has(kindAt(s0 + 2)) && DIVIDED.has(kindAt(s0 + 98)),
        /* a tight corner in this stretch: leave the divider out, or it would cut across the turn */
        bent = Array.from({ length: 26 }, (_, i) => Math.abs(at(s0 + i * 4).k)).some(k => k > 0.012),
        two = divided && !bent,
        right = two ? half + MEDIAN + w : half; // where the right-hand side begins

      /* footpaths and their striped kerbs */
      for (const [side, o] of [
        [-1, half],
        [1, right],
      ]) {
        if (bent && side > 0) continue;
        strip(side * o, side * o, -0.05, 0.14, footM);
        strip(side * o, side * (o + 2.3), 0.14, 0.14, footM);
        if (kind !== 'highway')
          for (let i = 0; i < 25; i++) {
            const a = spot(s0 + i * 4 + 2, side * (o + 0.1), 0.06);
            solidPut(slab(2, 0.2, 0.18), i % 2 ? 0xe0b322 : 0x1f1f20, a);
          }
      }
      if (two) {
        strip(half + MEDIAN, half + MEDIAN + w, -0.01, -0.01, asphalt, true);
        strip(half, half, -0.05, 0.22, footM);
        strip(half, half + MEDIAN, 0.22, 0.22, kind === 'elevated' ? footM : greenM);
        strip(half + MEDIAN, half + MEDIAN, 0.22, -0.05, footM);
        if (kind !== 'elevated')
          for (let i = 0; i < 16; i++) {
            const a = spot(s0 + i * 6.25 + 1, half + MEDIAN / 2, 0.5);
            solid.push([new T.IcosahedronGeometry(0.55, 0).scale(1.2, 0.8, 1).translate(a[0], a[1], a[2]), i % 3 ? 0x4e6535 : 0x7c8f3f]);
          }
      }
      if (kind === 'elevated' && two) {
        /* the Sohna Road elevated corridor, seen from underneath */
        const mid = half + MEDIAN / 2,
          Y = 9.4;
        strip(mid - 9.5, mid + 9.5, Y, Y, deckM);
        for (const e of [-1, 1]) {
          strip(mid + e * 9.5, mid + e * 9.5, Y - 0.1, Y + 1.3, deckM);
          strip(mid + e * 5, mid + e * 3.4, Y - 0.05, Y - 1.5, deckM);
          strip(mid + e * 3.4, mid + e * 1.8, Y - 1.5, Y - 0.05, deckM);
        }
        for (const s of [s0 + 17, s0 + 50, s0 + 83]) {
          const a = spot(s, mid, 0);
          solidPut(cyl(0.85, 0.95, 7.2, 'y', 20).translate(0, 3.6, 0), 0xb3b0a8, a);
          solidPut(slab(1.7, 1.1, 11).translate(0, 7.5, 0), 0xb3b0a8, a);
          for (const e of [-1, 1]) solidPut(slab(1.9, 0.5, 0.05).translate(0, 1.4, e * 0.94), 0xe0b322, a);
        }
      }
      if (kind === 'highway') {
        strip(-half - 0.5, -half - 0.5, 0.35, 0.75, railM);
        for (let i = 0; i < 25; i++) solidPut(slab(0.08, 0.8, 0.08), 0x8d9194, spot(s0 + i * 4, -half - 0.55, 0.38));
      }

      /* street lights */
      for (let i = 0; i < 3; i++) {
        const s = s0 + 16 + i * 33,
          a = spot(s, -half - 1.1, 0);
        if (kind === 'elevated' || !free(a[0], a[2], 0.2)) continue;
        solidPut(cyl(0.07, 0.11, 8, 'y', 8).translate(0, 4, 0), 0x7d8286, a);
        solidPut(slab(0.09, 0.09, 2.2).translate(0, 7.9, 1.0), 0x7d8286, a);
        put(glow, slab(0.24, 0.07, 0.7).translate(0, 7.84, 1.9), a);
      }

      /* what stands on each side */
      const lot = { sector: 13.5, market: 6.6, office: 46, arterial: 30, highway: 52, sohna: 38, elevated: 38 };
      for (const side of [-1, 1]) {
        const edge = side < 0 ? half : right;
        for (let s = s0 + 3; s < s0 + 98;) {
          const kd = kindAt(s),
            L = lot[kd],
            r = hash(s * 0.37 + side * 91),
            r2 = hash(s * 1.13 + side * 17),
            r3 = hash(s * 2.71 + side * 5);
          const c = s + L / 2;
          s += L;
          if (c > s0 + 100 || c > end + 120) break;
          if (side < 0 && Math.abs(c - end) < 24) continue; // kept free for the chai
          if (kd === 'sector') {
            /* four floors on stilts, as builders put them up all over the sectors */
            const W = 11 + r * 1.6,
              D = 11,
              F = r2 > 0.3 ? 4 : 3,
              a = spot(c, side * (edge + 7.5 + D / 2)),
              col = [0xe9dfcb, 0xd8c3a4, 0xc98f6c, 0xe4e4df, 0xb9b7ae, 0xd9cdbb][Math.floor(r3 * 6)];
            if (!free(a[0], a[2], 8.2)) continue;
            solidPut(slab(W - 0.4, 2.6, D - 2).translate(0, 1.3, side * 1), 0x4a4a48, a);
            put(walls, block(W, F * 3.2, D, col).translate(0, 2.6, 0), a);
            for (let f = 0; f < F; f++) {
              solidPut(slab(W * 0.62, 0.14, 1.3).translate(W * 0.12, 2.7 + f * 3.2, -side * (D / 2 + 0.6)), 0xd9d6cd, a);
              solidPut(
                slab(W * 0.62, 0.9, 0.05).translate(W * 0.12, 3.25 + f * 3.2, -side * (D / 2 + 1.2)),
                r2 > 0.6 ? 0x3b4449 : 0xcfd6d8,
                a,
              );
            }
            solidPut(cyl(0.6, 0.6, 1.2, 'y', 12).translate(W * 0.25, 2.6 + F * 3.2 + 0.7, 0), 0x18191a, a);
            const b = spot(c, side * (edge + 4.4));
            if (free(b[0], b[2], 1)) solidPut(slab(W * 0.55, 1.4, 0.2).translate(-W * 0.24, 0.7, 0), 0xc9bda6, b);
            if (r3 > 0.35) cars.push([c + 2, side * (edge + 3.3), r]);
          } else if (kd === 'market') {
            const F = 2 + Math.round(r * 1.4),
              a = spot(c, side * (edge + 5.2 + 5));
            if (!free(a[0], a[2], 6)) continue;
            put(walls, block(6.6, F * 3.2, 10, [0xe8dfcd, 0xd9d9d4, 0xcaa98a][Math.floor(r2 * 3)]).translate(0, 3.1, 0), a);
            solidPut(slab(6.5, 3.1, 9.4).translate(0, 1.55, side * 0.3), 0x2b2c2d, a);
            solidPut(slab(6.4, 0.1, 1.7).translate(0, 2.95, -side * 5.7), [0xb3342b, 0x2f6ea5, 0x2f8f4e, 0xd98a12][Math.floor(r3 * 4)], a);
            put(glow, slab(5.6, 0.08, 0.1).translate(0, 2.7, -side * 4.7), a);
            const q = Math.floor(hash(c * 5.3 + side) * SHOPS.length),
              m = sign(SHOPS[q], 5.6, 0.95, ['#8f1d1d', '#1f5a7a', '#1d5b36', '#b26b00'][q % 4], '#fff6da');
            const f = spot(c, side * (edge + 5.05), 3.65);
            m.position.set(f[0], f[1], f[2]);
            m.rotation.y = -f[3] + (side < 0 ? 0 : Math.PI);
            G.add(m);
            if (r2 > 0.3) cars.push([c, side * (edge + 3.2), r]);
          } else {
            /* towers: close together by Cyber City, set back behind a wall and trees along the big roads */
            const tall =
                kd === 'office' ? 48 + r * 58 : kd === 'highway' ? 30 + r * r * 80 : kd === 'arterial' ? 13 + r * r * 34 : 22 + r * 44,
              W = kd === 'office' ? 30 + r2 * 8 : L * (0.55 + r2 * 0.22),
              D = kd === 'office' ? 26 : 18,
              back = kd === 'office' ? 15 : kd === 'highway' ? 30 : 19,
              a = spot(c, side * (edge + back + D / 2)),
              shiny = kd === 'office' || r3 > (kd === 'arterial' ? 0.75 : 0.42);
            if (!free(a[0], a[2], Math.hypot(W, D) / 2 + 2)) continue;
            put(
              shiny ? glass : walls,
              block(
                W,
                tall,
                D,
                shiny ? [0xffffff, 0xcfe0ea, 0xe6e0d2][Math.floor(r3 * 3)] : [0xe2d8c6, 0xd2b497, 0xdedad2][Math.floor(r2 * 3)],
                shiny ? 4 : 3.3,
                shiny ? 3.8 : 3.2,
              ),
              a,
            );
            if (shiny) {
              solidPut(slab(W + 1.2, 4.4, D + 1.2).translate(0, 2.2, 0), 0x59636a, a);
              solidPut(slab(W * 0.5, 3, D * 0.5).translate(0, tall + 1.4, 0), 0x6a7278, a);
            }
            const b = spot(c, side * (edge + 4.6));
            if (kd !== 'highway' && free(b[0], b[2], 1)) solidPut(slab(L * 0.86, 1.5, 0.22).translate(0, 0.75, 0), 0xc7b79c, b);
          }
        }
        /* neem trees along the footpath */
        for (let i = 0; i < 9; i++) {
          const s = s0 + i * 11 + hash(n * 3 + i + side) * 5,
            kd = kindAt(s);
          if (kd === 'market' || kd === 'elevated' || hash(n * 7 + i * 3 + side) > 0.72) continue;
          const a = spot(s, side * (edge + 1.5 + hash(i + n) * 0.7));
          if (free(a[0], a[2], 1) && Math.abs(s - end) > 16) trees.push([a, 0.75 + hash(i * 5 + n) * 0.5]);
        }
      }
      /* green road signs before each junction */
      for (const t of road.turns) {
        const s = t.s - 70;
        if (!t.name || s < s0 || s >= s0 + 100) continue;
        const a = spot(s, -half - 1.7, 0),
          m = sign(t.name, 4.4, 1.5, '#0c5c35', '#ffffff', t.side < 0 ? '← turn left' : 'turn right →');
        m.position.set(a[0], a[1] + 4.2, a[2]);
        m.rotation.y = -a[3] - Math.PI / 2;
        G.add(m);
        solidPut(cyl(0.09, 0.09, 4.8, 'y', 8).translate(0, 2.4, 0), 0x7d8286, a);
      }

      for (const [m, list] of flat) {
        const q = new T.Mesh(mergeGeometries(list, false), m);
        q.receiveShadow = true;
        G.add(q);
      }
      for (const [list, m] of [
        [walls, wallM],
        [glass, glassM],
      ])
        if (list.length) {
          const q = new T.Mesh(mergeGeometries(list, false), m);
          G.add(q);
        }
      if (solid.length) {
        const q = new T.Mesh(join(solid), solidM);
        q.castShadow = q.receiveShadow = true;
        G.add(q);
      }
      if (glow.length) G.add(new T.Mesh(mergeGeometries(glow, false), glowM));
      const mt = new T.Matrix4(),
        qt = new T.Quaternion(),
        up = new T.Vector3(0, 1, 0);
      if (trees.length) {
        const im = new T.InstancedMesh(treeGeo, treeM, trees.length);
        trees.forEach(([a, k], i) =>
          im.setMatrixAt(i, mt.compose(new T.Vector3(a[0], a[1], a[2]), qt.setFromAxisAngle(up, i * 1.7), new T.Vector3(k, k, k))),
        );
        G.add(im);
      }
      const ok = cars.map(([s, off, r]) => [spot(s, off, 0.12), r]).filter(([a]) => free(a[0], a[2], 1.4));
      if (ok.length) {
        const im = new T.InstancedMesh(carGeo, solidM, ok.length);
        ok.forEach(([a, r], i) =>
          im.setMatrixAt(
            i,
            mt.compose(new T.Vector3(a[0], a[1], a[2]), qt.setFromAxisAngle(up, -a[3] + (r > 0.5 ? Math.PI : 0)), new T.Vector3(1, 1, 1)),
          ),
        );
        ok.forEach(([, r], i) => im.setColorAt(i, PAINT[Math.floor(r * 97) % PAINT.length]));
        im.castShadow = true;
        G.add(im);
      }
      return night;
    },
  };
}
