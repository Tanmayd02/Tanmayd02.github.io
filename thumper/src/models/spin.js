/* A wheel that turns fast. Drawn sixty times a second its spokes seem to jump, stand still or run backwards; the eye would
   see a soft disc. That disc is worked out from the wheel itself: look at it from the side, and for every distance from
   the axle take the average round the whole circle, of the colour and of how much of the circle is covered. */
import * as T from 'three';

const N = 160, // dots across
  RINGS = 26;

/* list: { geometry, matrix, color, keep? }, seen along +z, axle at the origin. Returns for each ring from the axle out to
   radius R: { r, cover, c: [r, g, b] } */
export function average(list, R) {
  const depth = new Float32Array(N * N).fill(-1e9),
    hue = new Float32Array(N * N * 3),
    v = [new T.Vector3(), new T.Vector3(), new T.Vector3()],
    scale = N / 2 / R;
  for (const { geometry: g, matrix, color, keep } of list) {
    const { position: P, color: C } = g.attributes,
      I = g.index,
      n = (I || P).count;
    for (let t = 0; t < n; t += 3) {
      const id = [0, 1, 2].map(k => (I ? I.getX(t + k) : t + k));
      id.forEach((i, k) => {
        v[k].fromBufferAttribute(P, i);
        if (matrix) v[k].applyMatrix4(matrix);
      });
      const [a, b, c] = v;
      if (keep && !keep(a, b, c)) continue;
      const ax = a.x * scale + N / 2,
        ay = a.y * scale + N / 2,
        bx = b.x * scale + N / 2,
        by = b.y * scale + N / 2,
        cx = c.x * scale + N / 2,
        cy = c.y * scale + N / 2,
        area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
      if (Math.abs(area) < 1e-9) continue;
      const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))),
        x1 = Math.min(N - 1, Math.ceil(Math.max(ax, bx, cx))),
        y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))),
        y1 = Math.min(N - 1, Math.ceil(Math.max(ay, by, cy)));
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) {
          const px = x + 0.5,
            py = y + 0.5,
            w1 = ((px - ax) * (cy - ay) - (cx - ax) * (py - ay)) / area,
            w2 = ((bx - ax) * (py - ay) - (px - ax) * (by - ay)) / area;
          if (w1 < 0 || w2 < 0 || w1 + w2 > 1) continue;
          const z = a.z + (b.z - a.z) * w1 + (c.z - a.z) * w2,
            at = y * N + x;
          if (z <= depth[at]) continue;
          depth[at] = z;
          for (let k = 0; k < 3; k++)
            hue[at * 3 + k] =
              (color ? (color.getComponent?.(k) ?? [color.r, color.g, color.b][k]) : 1) * (C ? C.getComponent(id[0], k) : 1);
        }
    }
  }
  const sum = Array.from({ length: RINGS }, (_, i) => ({ r: ((i + 0.5) / RINGS) * R, n: 0, hit: 0, c: [0, 0, 0] }));
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const r = Math.hypot(x + 0.5 - N / 2, y + 0.5 - N / 2) / (N / 2),
        q = sum[Math.floor(r * RINGS)];
      if (!q) continue;
      q.n++;
      if (depth[y * N + x] < -1e8) continue;
      q.hit++;
      for (let k = 0; k < 3; k++) q.c[k] += hue[(y * N + x) * 3 + k];
    }
  return sum.map(({ r, n, hit, c }) => ({ r, cover: n ? hit / n : 0, c: c.map(k => (hit ? k / hit : 0)) }));
}

/* the part of the wheel that is neither solid nor empty: where the spokes are. null: a disc wheel */
export function gap(rings) {
  let best = null,
    from = -1;
  rings.concat({ cover: 1 }).forEach((q, i) => {
    const open = q.cover < 0.93;
    if (open && from < 0) from = i;
    if (!open && from >= 0) {
      if (!best || i - from > best[1] - best[0]) best = [from, i];
      from = -1;
    }
  });
  return best && best[1] - best[0] > 2 ? best : null;
}

/* flat rings with that average, facing +z. solid: fill what is open with this colour instead of leaving it see-through */
export function disc(rings, [from, to], solid = null, S = 40) {
  const P = [],
    Nn = [],
    C = [],
    I = [],
    step = rings[1].r - rings[0].r;
  for (let i = from; i <= to; i++) {
    const q = rings[Math.min(i, to - 1)],
      p = rings[Math.max(from, i - 1)],
      a = (q.cover + p.cover) / 2,
      c = q.c.map((k, j) => (k * q.cover + p.c[j] * p.cover) / Math.max(1e-4, q.cover + p.cover)),
      r = rings[0].r - step / 2 + i * step;
    for (let j = 0; j <= S; j++) {
      const t = (j / S) * Math.PI * 2;
      P.push(Math.cos(t) * r, Math.sin(t) * r, 0);
      Nn.push(0, 0, 1);
      C.push(...(solid ? c.map((k, x) => k * a + solid[x] * (1 - a)) : c), solid ? 1 : a);
      if (i < to && j < S) {
        const k = (i - from) * (S + 1) + j;
        I.push(k, k + S + 1, k + 1, k + 1, k + S + 1, k + S + 2);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(Nn, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(C, 4));
  g.setIndex(I);
  return g;
}

/* the wheels of a bike on the road. Returns { set(0..1), undo } */
export function blurWheels(b) {
  const amount = { value: 0 },
    undo = [],
    rings = [];
  b.root.updateMatrixWorld(true);
  for (const [id, R] of [
    ['front-wheel', b.geo.rimF],
    ['rear-wheel', b.geo.rimR],
  ]) {
    const hub = b.parts[id]?.children[0];
    if (!hub) continue;
    const inv = hub.matrixWorld.clone().invert(),
      own = [];
    hub.traverse(o => {
      if (o.isMesh && !o.isInstancedMesh && o.layers.mask !== 8 && !Array.isArray(o.material)) own.push(o);
    });
    const to = own.map(o => new T.Matrix4().multiplyMatrices(inv, o.matrixWorld)),
      look = average(
        own.map((o, i) => ({ geometry: o.geometry, matrix: to[i], color: o.material.color })),
        R,
      ),
      open = gap(look);
    if (!open) continue;
    const step = look[1].r - look[0].r,
      span = new T.Vector2(look[open[0]].r - step / 2, look[open[1] - 1].r + step / 2);
    own.forEach((o, i) => {
      const was = o.material,
        m = was.clone(),
        ours = was.onBeforeCompile,
        key = was.customProgramCacheKey();
      m.onBeforeCompile = (s, r) => {
        ours.call(was, s, r);
        Object.assign(s.uniforms, { spinAmount: amount, spinSpan: { value: span }, spinTo: { value: to[i] } });
        s.vertexShader = s.vertexShader
          .replace('#include <common>', '#include <common>\nuniform mat4 spinTo;\nvarying vec2 vSpin;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpin = ( spinTo * vec4( position, 1.0 ) ).xy;');
        s.fragmentShader = s.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform float spinAmount;\nuniform vec2 spinSpan;\nvarying vec2 vSpin;')
          .replace(
            '#include <clipping_planes_fragment>',
            `#include <clipping_planes_fragment>
  { /* between hub and rim the spokes thin out, dot by dot, while the soft disc comes up */
    float r_ = length( vSpin );
    if ( r_ > spinSpan.x && r_ < spinSpan.y && spinAmount > fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) ) discard;
  }`,
          );
      };
      m.customProgramCacheKey = () => key + ' spin';
      o.material = m;
      undo.push(() => {
        if (o.material === m) o.material = was;
        m.dispose();
      });
    });
    const ring = new T.Mesh(
      disc(look, open),
      new T.MeshStandardMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        roughness: 0.45,
        metalness: 0.5,
        opacity: 0,
      }),
    );
    ring.visible = false;
    ring.userData.joined = true;
    hub.add(ring);
    rings.push(ring);
    undo.push(() => {
      hub.remove(ring);
      ring.geometry.dispose();
      ring.material.dispose();
    });
  }
  return {
    rings,
    set(v) {
      amount.value = v >= 1 ? 1.01 : v;
      for (const r of rings) {
        r.visible = v > 0;
        r.material.opacity = v;
      }
    },
    undo: () => undo.splice(0).forEach(f => f()),
  };
}
