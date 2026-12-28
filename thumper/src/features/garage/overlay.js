/* Drawing over the 3D view: numbers on loose parts, names on loose assemblies, and measurements. */
import * as T from 'three';
import { PARTS } from '../../data/parts.js';
import { ASSEMBLIES, PATH, partsOf } from '../../data/assemblies.js';
import { BIKES } from '../../data/bikes.js';

const NS = 'http://www.w3.org/2000/svg';
const el = (n, at = {}, kids = []) => {
  const e = document.createElementNS(NS, n);
  for (const k in at) e.setAttribute(k, at[k]);
  e.append(...kids);
  return e;
};
const set = (e, at) => {
  for (const k in at) e.setAttribute(k, at[k]);
};

export function createOverlay(host, { onPart, onAssembly }) {
  const svg = el('svg', { class: 'call', 'aria-hidden': 'true' }), // the parts list says the same in words
    pins = {},
    tags = {},
    lines = {},
    steps = [];
  for (const id of Object.keys(PARTS)) {
    const title = el('title');
    title.textContent = PARTS[id][0];
    svg.append((pins[id] = el('g', { 'data-c': id, display: 'none' }, [title, el('line'), el('circle', { r: 12 }), el('text')])));
  }
  for (const a of ASSEMBLIES) {
    const t = el('text');
    t.textContent = a.name;
    svg.append(
      (tags[a.id] = el('g', { class: 'tag', 'data-a': a.id, display: 'none' }, [el('line'), el('rect', { rx: 4, height: 26 }), t])),
    );
  }
  PATH.forEach((p, i) => {
    const t = el('text');
    t.textContent = `${i + 1}  ${p.name}`;
    steps.push(el('g', { class: 'tag step', 'data-c': p.parts[0], display: 'none' }, [el('line'), el('rect', { rx: 4, height: 26 }), t]));
  });
  svg.append(...steps);
  for (const k of ['wb', 'seat', 'gc', 'rake'])
    svg.append((lines[k] = el('g', { class: 'dim', display: 'none' }, [el('path'), el('text')])));
  host.append(svg);
  svg.onclick = e => {
    const p = e.target.closest('[data-c]'),
      a = e.target.closest('[data-a]');
    if (p) onPart(p.dataset.c);
    else if (a) onAssembly(a.dataset.a);
  };

  const mid = {},
    v = new T.Vector3();
  const centre = (G, id) =>
    (mid[G.bike.id + id] ??= (() => {
      const P = G.bike.parts[id],
        b = new T.Box3();
      P.traverse(o => {
        if (!o.isMesh) return;
        const m = o.isInstancedMesh ? o : o.geometry; // a chain is one link drawn many times
        m.computeBoundingBox();
        b.union(m.boundingBox);
      });
      return b.getCenter(new T.Vector3()).add(P.children[0].position);
    })());
  let w, h, wide;
  const at = (G, p) => {
    v.copy(p).project(G.camera);
    return [((v.x + 1) / 2) * w, ((1 - v.y) / 2) * h, v.z < 1];
  };
  const none = l => Object.values(l).forEach(g => set(g, { display: 'none' }));

  /* labels sit outward from the middle; one that is in the way looks for room to either side, then further out */
  const TRY = [0, 0.6, -0.6, 1.2, -1.2].flatMap(a => [
    [a, 1],
    [a, 1.6],
  ]);
  const lay = (x, y, len, half, used) => {
    const R = wide ? w - 360 : w,
      dx = x - R / 2,
      dy = y - h * 0.48,
      way = Math.atan2(dy, dx);
    let X, Y;
    for (const [turn, far] of TRY) {
      X = x + Math.cos(way + turn) * len * far;
      Y = y + Math.sin(way + turn) * len * far;
      const bad =
        X < half + 6 ||
        X > R - half - 6 ||
        Y < (wide ? (X < 470 ? 196 : 24) : 136) ||
        Y > h - (wide ? 170 : 20) ||
        used.some(u => Math.abs(u[0] - X) < u[2] + half + 3 && Math.abs(u[1] - Y) < 27);
      if (!bad) {
        used.push([X, Y, half]);
        return [X, Y, false];
      }
    }
    return [X, Y, true];
  };

  let skip = 0;
  return {
    svg,
    draw(G, N, { dims }) {
      if (++skip % 2 || !svg.isConnected) return;
      w = svg.clientWidth;
      h = svg.clientHeight;
      wide = w > 1000;
      const t = G.amount,
        busy = G.busy || G.hasCustom,
        used = [];
      /* names at the first stop */
      const names = !busy && !G.sel && !dims && Math.abs(t - 0.5) < 0.09;
      if (!names) none(tags);
      else
        for (const a of ASSEMBLIES) {
          const ids = partsOf(a).filter(p => G.bike.parts[p]?.visible && (!G.only || G.only.has(p))),
            g = tags[a.id];
          if (!ids.length) {
            set(g, { display: 'none' });
            continue;
          }
          const c = new T.Vector3();
          ids.forEach(p => c.add(centre(G, p)).add(G.bike.parts[p].position));
          const [x, y, front] = at(G, c.divideScalar(ids.length)),
            half = a.name.length * 3.9 + 10,
            [X, Y, bad] = lay(x, y, 74, half, used);
          set(g, { display: bad || !front ? 'none' : 'inline' });
          set(g.children[0], { x1: x, y1: y, x2: X, y2: Y });
          set(g.children[1], { x: X - half, y: Y - 13, width: half * 2 });
          set(g.children[2], { x: X, y: Y });
        }
      /* the way of the power, numbered from the piston to the road */
      const way = G.path && G.glass && !busy && !G.sel && t < 0.02;
      if (!way) none(steps);
      else {
        const B = G.bike,
          c = B.drive.centres;
        PATH.forEach((p, i) => {
          const q =
              p.at === 'piston'
                ? v.copy(B.parts.piston.children[0].position)
                : p.at === 'road'
                  ? v.set(-B.geo.wb / 2, 0.02, 0)
                  : p.at === 'chain'
                    ? v.set((c.output[0] - B.geo.wb / 2) / 2, (c.output[1] + B.geo.Rr) / 2 + 0.066, c.sprocketZ)
                    : p.at === 'rear-sprocket'
                      ? v.set(-B.geo.wb / 2 + 0.05, B.geo.Rr + 0.05, c.sprocketZ)
                      : v.set(...c[p.at]),
            [x, y, front] = at(G, q),
            off = x < 0 || y < 0 || x > w || y > h,
            half = (p.name.length + 3) * 3.9 + 8,
            [X, Y, bad] = off ? [0, 0, true] : lay(x, y, 78, half, used),
            g = steps[i];
          set(g, { display: bad || !front ? 'none' : 'inline' });
          set(g.children[0], { x1: x, y1: y, x2: X, y2: Y });
          set(g.children[1], { x: X - half, y: Y - 13, width: half * 2 });
          set(g.children[2], { x: X, y: Y });
        });
      }
      /* numbers when parts are apart, or on the one that is picked */
      const nums = !busy && !dims && (t > 0.72 || G.sel);
      if (!nums) none(pins);
      else
        for (const id in pins) {
          const g = pins[id],
            P = G.bike.parts[id],
            one = id === G.sel;
          if (!P || !P.visible || (G.sel && !one) || (G.only && !G.only.has(id))) {
            set(g, { display: 'none' });
            continue;
          }
          const [x, y, front] = at(G, v.copy(centre(G, id)).add(P.position)),
            [X, Y, bad] = lay(x, y, one ? 64 : 34, 12, used);
          set(g, { display: (bad && !one) || !front ? 'none' : 'inline' });
          set(g.children[1], { x1: x, y1: y, x2: X, y2: Y });
          set(g.children[2], { cx: X, cy: Y });
          set(g.children[3], { x: X, y: Y });
          if (g.children[3].textContent !== String(N[id])) g.children[3].textContent = N[id];
          g.classList.toggle('on', one);
        }
      /* measurements, drawn where they are taken */
      if (!dims || busy || t > 0.02) none(lines);
      else {
        const s = BIKES[G.bike.id].spec,
          q = G.bike.geo,
          f = q.wb / 2,
          P = (x, y) => at(G, new T.Vector3(x, y, 0)),
          line = (k, pts, text, tx, ty, anchor = 'middle') => {
            const g = lines[k];
            set(g, { display: 'inline' });
            set(g.children[0], { d: pts.map(l => 'M' + l.map(p => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L')).join('') });
            set(g.children[1], { x: tx, y: ty, 'text-anchor': anchor });
            if (g.children[1].textContent !== text) g.children[1].textContent = text;
          };
        const tick = (p, dx, dy) => [
          [p[0] - dx, p[1] - dy],
          [p[0] + dx, p[1] + dy],
        ];
        const nf = n => n.toLocaleString('en-IN');
        const a = P(-f, -0.09),
          b = P(f, -0.09);
        line(
          'wb',
          [[P(-f, q.Rr), a], [P(f, q.Rf), b], [a, b], tick(a, 0, 6), tick(b, 0, 6)],
          `Wheelbase ${nf(s.wb)} mm`,
          (a[0] + b[0]) / 2,
          a[1] + 20,
        );
        const sx = q.hip[0] - 0.02,
          s0 = P(sx, 0),
          s1 = P(sx, q.seatH);
        line('seat', [[s0, s1], tick(s0, 6, 0), tick(s1, 9, 0)], `Seat ${s.seat} mm`, s1[0] - 14, s1[1] - 12, 'end');
        const g0 = P(0.02, 0),
          g1 = P(0.02, s.gc / 1000);
        line('gc', [[g0, g1], tick(g0, 6, 0), tick(g1, 14, 0)], `Clearance ${s.gc} mm`, g1[0] + 20, (g0[1] + g1[1]) / 2 + 4, 'start');
        const tan = Math.tan((q.rake * Math.PI) / 180),
          top = 1.12,
          foot = P(f + q.trail, 0),
          up = P(f + q.trail, top * 0.62),
          ax = P(f + q.trail - top * tan, top);
        line('rake', [[foot, ax], [foot, up], tick(P(f, 0), 0, 6), tick(foot, 0, 6)], `Rake ${s.rake}°`, up[0] + 8, up[1] + 4, 'start');
      }
    },
    remove: () => svg.remove(),
  };
}
