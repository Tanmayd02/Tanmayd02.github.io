/* A real city on screen. A worker builds squares of 150 metres; this puts them into the scene, one a frame, the near ones
   with everything in them and the far ones plain, and answers what is where. */
import * as T from 'three';
import { quality } from '../../../app/graphics.js';
import { looks, planted } from '../looks.js';
import { material as shadeMaterial } from '../ground.js';
import { matte } from '../matte.js';
import { flat } from '../pond.js';
import { block, circle } from '../solids.js';
import * as Traffic from '../traffic.js';
import { SIZE, createBuilder } from './build.js';
import { readBlock, readNet, toWorld } from './data.js';
import { fetchBlock, fetchNet } from './files.js';
import { BOARDS } from './names.js';
import { createNet } from './net.js';
import { layOut } from './places.js';

const attr = { position: [3], normal: [3, true], uv: [2], lane: [2], color: [3, true], aux: [4, true], soft: [2], amount: [2] };
const shape = (d, high, broad = 0) => {
  const g = new T.BufferGeometry();
  for (const k in d)
    if (k === 'index') g.setIndex(new T.BufferAttribute(d.index, 1));
    else g.setAttribute(k, new T.BufferAttribute(d[k], attr[k][0], !!attr[k][1]));
  g.boundingSphere = new T.Sphere(new T.Vector3(SIZE / 2, high / 2, SIZE / 2), Math.hypot(SIZE * 0.74 + broad, high / 2 + 2));
  return g;
};

const still = () => {};

export function createTown({ world, glowM, city = 'city' }) {
  const L = looks(),
    cells = new Map(), // key -> { cx, cz, far, near, asked }
    chunks = new Map(), // the near ones that are on screen: key -> group, for lamps and glows
    asked = new Map(), // id -> key
    arrived = [],
    blocks = new Map(); // 'i,j' -> null while it is on its way
  let tarmac = L.dry,
    net = null,
    worker = null,
    builder = null, // only when there is no worker
    job = null,
    id = 0,
    places = {},
    gone = false,
    M = null;

  const materials = () => {
    if (M) return M;
    M = {
      road: tarmac,
      paint: L.line,
      paving: L.path,
      walls: L.wall,
      solid: L.conc,
      earth: L.soil,
      shade: shadeMaterial(),
      wire: new T.LineBasicMaterial({ color: 0x242424, transparent: true, opacity: 0.55 }),
      boards: matte({ map: signs(), emissiveMap: signs(), emissive: 0xffffff, emissiveIntensity: 0.25 }, 'ride-path'),
    };
    return M;
  };
  /* every sign on one picture */
  let pic = null;
  function signs() {
    if (pic) return pic;
    const c = document.createElement('canvas'),
      w = (c.width = quality.get('small') ? 1024 : 2048),
      h = (c.height = w / 2),
      x = c.getContext('2d'),
      a = w / BOARDS.cols,
      b = h / BOARDS.rows;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    BOARDS.list.forEach(([t, sub, bg, fg], i) => {
      const l = (i % BOARDS.cols) * a,
        o = Math.floor(i / BOARDS.cols) * b;
      x.fillStyle = bg;
      x.fillRect(l, o, a, b);
      const g = x.createLinearGradient(0, o, 0, o + b);
      g.addColorStop(0, 'rgba(255,255,255,.10)');
      g.addColorStop(0.6, 'rgba(255,255,255,0)');
      g.addColorStop(1, 'rgba(0,0,0,.16)');
      x.fillStyle = g;
      x.fillRect(l, o, a, b);
      x.fillStyle = fg;
      x.font = `700 ${b * 0.52}px Archivo,sans-serif`;
      x.fillText(t, l + a / 2, o + b * 0.4, a * 0.92);
      x.font = `500 ${b * 0.2}px Archivo,sans-serif`;
      x.fillText(sub, l + a / 2, o + b * 0.8, a * 0.88);
    });
    pic = new T.CanvasTexture(c);
    pic.colorSpace = T.SRGBColorSpace;
    pic.anisotropy = 8;
    return pic;
  }

  /* ---- loading ---- */
  let loading = null;
  const load = pause =>
    (loading ??= (async () => {
      const bytes = await fetchNet(city);
      await pause();
      net = await createNet(readNet(bytes), pause);
      const { places: own, ...extra } = layOut(net, city);
      Object.assign(places, own);
      const plain = Object.fromEntries(
        Object.entries(places).map(([k, { x, z, h, kind, board, clear, wide, deep }]) => [k, { x, z, h, kind, board, clear, wide, deep }]),
      );
      try {
        worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
        await new Promise((yes, no) => {
          const late = setTimeout(() => no(new Error('no answer')), 15000);
          worker.onerror = e => no(new Error(e.message || 'not allowed here'));
          worker.onmessage = ({ data }) => data.type === 'ready' && (clearTimeout(late), yes());
          worker.postMessage({ type: 'net', bytes, places: plain, ...extra }, [bytes.buffer]);
        });
        worker.onmessage = ({ data }) => data.type === 'cell' && came(data.id, data.cell);
        worker.onerror = e => console.warn('Town', e.message);
      } catch (e) {
        /* a preview may not allow workers. Then the page builds, in small bites */
        console.info('Building the town on the page:', e.message);
        worker?.terminate();
        worker = null;
        builder = createBuilder({ net, block: (i, j) => blocks.get(i + ',' + j)?.data || null, places: plain, ...extra });
      }
      if (gone) worker?.terminate();
      return api;
    })().catch(e => {
      loading = null;
      throw e;
    }));
  const needs = (cx, cz) => {
    const { half, blocks: n } = net.map,
      side = (2 * half) / n,
      out = new Set();
    for (const i of [-12, SIZE + 12])
      for (const j of [-12, SIZE + 12])
        out.add(Math.floor((cx * SIZE + i + half) / side) + ',' + Math.floor((cz * SIZE + j + half) / side));
    return out;
  };
  /* true when all map blocks this square touches are here; asks for those that are not */
  const stocked = (cx, cz) => {
    let all = true;
    for (const k of needs(cx, cz)) {
      const b = blocks.get(k);
      if (b?.here) continue;
      all = false;
      if (b) continue;
      const [i, j] = k.split(',').map(Number),
        e = { here: false, data: null };
      blocks.set(k, e);
      fetchBlock(city, i, j)
        .then(bytes => {
          if (worker) worker.postMessage({ type: 'block', i, j, bytes }, bytes ? [bytes.buffer] : []);
          else if (bytes) e.data = readBlock(bytes, i, j, net.map);
          e.here = true;
        })
        .catch(() => setTimeout(() => blocks.delete(k), 3000)); // try again
    }
    return all;
  };
  const came = (n, cell) => {
    const k = asked.get(n);
    asked.delete(n);
    if (cell && cells.has(k)) arrived.push([k, cell]);
  };

  /* ---- squares ---- */
  const box = new T.BoxGeometry(0.62, 0.06, 0.26),
    ball = new T.IcosahedronGeometry(0.045, 1),
    mt = new T.Matrix4(),
    qt = new T.Quaternion(),
    v = new T.Vector3(),
    one = new T.Vector3(1, 1, 1),
    UP = new T.Vector3(0, 1, 0);
  function put(c) {
    const G = new T.Group(),
      m = materials(),
      { near, high } = c;
    G.position.set(c.cx * SIZE, 0, c.cz * SIZE);
    const add = (k, { cast = false, take = near, ground = false } = {}) => {
      if (!c[k]) return null;
      const g = shape(c[k], ground ? 4 : high, ground ? 0 : c.broad);
      if (k === 'boards') g.computeVertexNormals();
      const q = new T.Mesh(g, m[k]);
      q.castShadow = cast && near;
      q.receiveShadow = take;
      if (ground) flat(q);
      /* the ground after what stands on it, so that hidden dots are not painted first */
      if (k === 'road') q.renderOrder = 1;
      if (k === 'earth') q.renderOrder = 2;
      G.add(q);
      return q;
    };
    add('earth', { ground: true });
    add('road', { ground: true });
    add('walls', { cast: true });
    add('solid', { cast: true });
    if (near) {
      add('paint', { ground: true });
      add('paving', { ground: true });
      add('boards');
      const s = add('shade', { take: false, ground: true });
      if (s) s.renderOrder = 2;
      if (c.wires.length) {
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.BufferAttribute(c.wires, 3));
        g.boundingSphere = new T.Sphere(new T.Vector3(SIZE / 2, 5, SIZE / 2), SIZE * 0.75);
        G.add(new T.LineSegments(g, m.wire));
      }
      const heads = [],
        bulbs = [];
      for (let i = 0; i < c.glow.length; i += 4) (c.glow[i + 3] > 90 ? bulbs : heads).push(i);
      for (const [list, geo] of [
        [heads, box],
        [bulbs, ball],
      ]) {
        if (!list.length) continue;
        const im = new T.InstancedMesh(geo, glowM, list.length);
        list.forEach((i, k) =>
          im.setMatrixAt(
            k,
            mt.compose(
              v.set(c.glow[i], c.glow[i + 1], c.glow[i + 2]),
              qt.setFromAxisAngle(UP, geo === ball ? 0 : -c.glow[i + 3] + Math.PI / 2),
              one,
            ),
          ),
        );
        G.add(im);
      }
      const { x: gx, z: gz } = G.position;
      G.userData.parked = Traffic.ready()
        ? [
            ...c.cars.map(([x, y, z, h, r]) => Traffic.parked(null, x + gx, y, z + gz, -h, r)),
            ...c.bikes.map(([x, y, z, h, r]) => Traffic.parked('moped', x + gx, y, z + gz, -h, r)),
          ]
        : [];
      for (const [k, p, turn, colour] of c.props) Traffic.prop(G, k, p, turn, colour || 0xffffff);
      G.userData.lamps = c.lamps;
      /* what can be hit, by squares of 25 metres */
      const grid = (G.userData.grid = new Map());
      for (const h of c.hits) {
        const o = h.length === 6 ? circle(h[0], h[1], h[2], h[4], h[3]) : block(h[0], h[1], h[2], h[3], h[4], h[6], h[5]);
        o.low = h.at(-1);
        for (let i = Math.floor((o.x - o.R) / 25); i <= Math.floor((o.x + o.R) / 25); i++)
          for (let j = Math.floor((o.z - o.R) / 25); j <= Math.floor((o.z + o.R) / 25); j++) {
            const k = i * 8192 + j;
            (grid.get(k) || grid.set(k, []).get(k)).push(o);
          }
      }
    }
    /* trees are kept as places only; the grove draws all of one kind at once */
    G.userData.trees = Object.entries(c.trees)
      .filter(([k, l]) => l.length && (near || k !== 'shrub'))
      .map(([k, l]) => planted(k, l, near ? c.shine[k] : null, G.position, near));
    G.updateMatrixWorld(true);
    G.updateMatrixWorld = still; // nothing in here ever moves
    return G;
  }
  const drop = G => {
    if (!G) return;
    world.remove(G);
    G.traverse(o => {
      if (o.isInstancedMesh) o.dispose();
      else if ((o.isMesh || o.isLine) && !o.userData.shared) o.geometry.dispose();
    });
  };
  const show = () => {
    chunks.clear();
    for (const [k, c] of cells) {
      if (c.near) c.near.visible = c.wantNear || !c.far;
      if (c.far) c.far.visible = !c.near?.visible;
      if (c.near?.visible) chunks.set(k, c.near);
    }
  };

  const REACH = () => ({ performance: [70, 340], balanced: [95, 480], quality: [115, 620] })[quality.level];
  const away = (c, x, z) => {
    const dx = Math.max(c.cx * SIZE - x, 0, x - (c.cx + 1) * SIZE),
      dz = Math.max(c.cz * SIZE - z, 0, z - (c.cz + 1) * SIZE);
    return Math.hypot(dx, dz);
  };
  /* x, z: where you are; ax, az: a point ahead of you, so that streets are ready before you get there.
     all: take everything that has arrived, while the page is still being prepared */
  function follow(x, z, ax, az, all = false) {
    const [nearR, farR] = REACH();
    for (let cx = Math.floor((x - farR) / SIZE); cx <= Math.floor((x + farR) / SIZE); cx++)
      for (let cz = Math.floor((z - farR) / SIZE); cz <= Math.floor((z + farR) / SIZE); cz++) {
        const k = cx + ',' + cz;
        if (Math.abs(cx * SIZE) > net.map.half || Math.abs(cz * SIZE) > net.map.half) continue;
        if (!cells.has(k) && away({ cx, cz }, x, z) < farR)
          cells.set(k, { k, cx, cz, far: null, near: null, asked: null, wantNear: false });
      }
    const todo = [];
    let changed = false;
    for (const [k, c] of cells) {
      const d = away(c, x, z),
        e = Math.min(d, away(c, ax, az));
      if (d > farR + 170) {
        drop(c.far);
        drop(c.near);
        cells.delete(k);
        changed = true;
        continue;
      }
      const want = e < (c.wantNear ? nearR + 45 : nearR);
      if (want !== c.wantNear) ((c.wantNear = want), (changed = true));
      if (c.near && !want && d > nearR + 200) {
        drop(c.near);
        c.near = null;
        changed = true;
      }
      if (c.asked !== null) continue;
      if (want && !c.near) todo.push([e * 0.8 - 40, c, true]);
      else if (!want && !c.far) todo.push([d, c, false]);
    }
    /* never more than three at a time, so that the next one asked for is always the one needed most */
    if (asked.size < 3 && todo.length) {
      todo.sort((a, b) => a[0] - b[0]);
      for (const [, c, near] of todo) {
        if (asked.size >= 3) break;
        if (!stocked(c.cx, c.cz)) continue;
        c.asked = near;
        const n = ++id;
        asked.set(n, c.k);
        if (worker) worker.postMessage({ type: 'cell', id: n, cx: c.cx, cz: c.cz, near });
        else (job ??= []).push([n, builder.build(c.cx, c.cz, near)]);
      }
    }
    if (job?.length) {
      const until = performance.now() + (all ? 14 : 3);
      while (job.length && performance.now() < until) {
        const r = job[0][1].next();
        if (r.done) came(job.shift()[0], r.value);
      }
    }
    /* one a frame: sending it to the graphics card takes a moment */
    while (arrived.length) {
      const [k, d] = arrived.shift(),
        c = cells.get(k);
      if (!c) continue;
      c.asked = null;
      const G = put(d),
        slot = d.near ? 'near' : 'far';
      drop(c[slot]);
      c[slot] = G;
      world.add(G);
      changed = true;
      if (!all) break;
    }
    if (changed) show();
    return changed;
  }
  /* is everything here that you would see from this spot */
  const settled = (x, z) => {
    const [nearR, farR] = REACH();
    let n = 0,
      open = 0;
    for (const c of cells.values()) {
      const d = away(c, x, z);
      if (d < nearR) (n++, c.near || open++);
      else if (d < farR * 0.75) (n++, c.far || c.near || open++);
    }
    return n > 0 && !open;
  };
  const clear = () => {
    for (const c of cells.values()) (drop(c.near), drop(c.far));
    cells.clear();
    chunks.clear();
    asked.clear();
    arrived.length = 0;
    job = null;
  };
  /* everything standing within r metres, at the height you are */
  const found = [],
    seen = new Set();
  const solids = (x, z, r, y = 0) => {
    found.length = 0;
    seen.clear();
    for (const G of chunks.values()) {
      const { x: gx, z: gz } = G.position;
      if (x + r < gx - 30 || z + r < gz - 30 || x - r > gx + SIZE + 30 || z - r > gz + SIZE + 30) continue;
      for (let i = Math.floor((x - r) / 25); i <= Math.floor((x + r) / 25); i++)
        for (let j = Math.floor((z - r) / 25); j <= Math.floor((z + r) / 25); j++)
          for (const o of G.userData.grid.get(i * 8192 + j) || [])
            if (o.low < y + 1.6 && o.h > y + 0.15 && !seen.has(o)) (seen.add(o), found.push(o));
    }
    return found.slice();
  };
  const standing = [];
  const api = {
    /* another road surface: wet or dry */
    pave(m) {
      if (m === tarmac) return;
      for (const c of cells.values())
        for (const G of [c.near, c.far]) for (const o of G?.children || []) if (o.material === tarmac) o.material = m;
      tarmac = m;
      if (M) M.road = m;
    },
    /* the squares on screen, near and far */
    shown() {
      const out = [];
      for (const c of cells.values()) {
        if (c.near?.visible) out.push(c.near);
        if (c.far?.visible) out.push(c.far);
      }
      return out;
    },
    /* every parked vehicle near you */
    parked() {
      standing.length = 0;
      for (const G of chunks.values()) standing.push(...G.userData.parked);
      return standing;
    },
    city,
    /* another city comes in its place */
    dispose() {
      gone = true;
      clear();
      worker?.terminate();
      pic?.dispose();
      M?.boards.dispose();
    },
    load,
    follow,
    settled,
    clear,
    solids,
    chunks,
    cells,
    places,
    get net() {
      return net;
    },
    get alone() {
      return !worker;
    },
  };
  return api;
}
