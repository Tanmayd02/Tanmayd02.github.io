/* A strip of ground that follows the road, between two distances from its middle. */
import * as T from 'three';

/* a, b: metres right of the middle (numbers, or worked out for each point along). ya, yb: heights above the road.
   size: metres one picture covers. lane: also say where across and along the road each point is.
   colour: one for the whole strip, or [one at a, one at b] */
export function ribbon(at, from, to, a, b, ya, yb, { size = 2, step = 4, lane = false, colour = null } = {}) {
  const f = v => (typeof v === 'function' ? v : () => v),
    A = f(a),
    B = f(b),
    n = Math.max(1, Math.round((to - from) / step)),
    P = [],
    U = [],
    L = [],
    I = [],
    C = [];
  /* counted from a whole number of pictures away, the same for the whole strip: it joins the next one and nothing is squeezed */
  const lap = v => Math.floor(v / (size * 600)) * size * 600,
    o = lap(from),
    k = size * Math.floor(from / size);
  let run = 0,
    ox = 0,
    oz = 0;
  for (let i = 0; i <= n; i++) {
    const s = from + ((to - from) * i) / n,
      p = at(s),
      rx = -Math.sin(p.h),
      rz = Math.cos(p.h),
      oa = A(s),
      ob = B(s);
    P.push(p.x + rx * oa, p.y + ya, p.z + rz * oa, p.x + rx * ob, p.y + yb, p.z + rz * ob);
    const w = Math.hypot(ob - oa, yb - ya);
    if (lane) {
      /* road stone is laid out on the ground, not along the road, so corners do not stretch it */
      if (!i) [ox, oz] = [lap(P[0]), lap(P[2])];
      U.push((P[i * 6] - ox) / size, (P[i * 6 + 2] - oz) / size, (P[i * 6 + 3] - ox) / size, (P[i * 6 + 5] - oz) / size);
      L.push(0, (s - k) / 24, 1, (s - k) / 24);
    } else U.push(0, (s - o) / size, w / size, (s - o) / size);
    if (colour) C.push(...(colour[0].length ? colour[0] : colour), ...(colour[0].length ? colour[1] : colour));
    if (i < n) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    run += w;
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
  if (lane) g.setAttribute('lane', new T.Float32BufferAttribute(L, 2));
  if (colour) g.setAttribute('color', new T.Float32BufferAttribute(C, 3));
  /* which way round makes it face up, or away from the road for an upright strip */
  const upright = Math.abs(yb - ya) > 1e-4 && Math.abs(B(from) - A(from)) < 1e-4,
    flip = upright ? yb > ya === A(from) < 0 : B(from) < A(from);
  g.setIndex(flip ? I.map((_, i) => I[i - (i % 3) + [0, 2, 1][i % 3]]) : I);
  g.computeVertexNormals();
  g.userData = { run };
  return g;
}
