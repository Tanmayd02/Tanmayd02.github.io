/* Things you can ride into. Seen from above each is a circle or a turned box with a height.
   { x, z, r } or { x, z, c, s, hx, hz } where c and s are the cosine and sine of the way it faces. */
export const circle = (x, z, r, kind, h = 3) => ({ x, z, r, kind, h, R: r });
export const block = (x, z, dir, hx, hz, kind, h = 3) => ({
  x,
  z,
  c: Math.cos(dir),
  s: Math.sin(dir),
  hx,
  hz,
  kind,
  h,
  R: Math.hypot(hx, hz),
});
/* how far a circle at x, z is inside, and which way is out */
export function touch(o, x, z, r) {
  const dx = x - o.x,
    dz = z - o.z,
    far = o.R + r;
  if (dx * dx + dz * dz > far * far) return null;
  if (o.r !== undefined) {
    const d = Math.hypot(dx, dz) || 1e-6;
    return { nx: dx / d, nz: dz / d, depth: far - d };
  }
  const lx = dx * o.c + dz * o.s,
    lz = -dx * o.s + dz * o.c,
    qx = Math.max(-o.hx, Math.min(o.hx, lx)),
    qz = Math.max(-o.hz, Math.min(o.hz, lz));
  let nx = lx - qx,
    nz = lz - qz,
    d = Math.hypot(nx, nz),
    depth;
  if (d > r) return null;
  if (d > 1e-6) {
    nx /= d;
    nz /= d;
    depth = r - d;
  } else {
    /* the middle is inside: leave by the nearest side */
    const a = o.hx - Math.abs(lx),
      b = o.hz - Math.abs(lz);
    if (a < b) ((nx = Math.sign(lx) || 1), (nz = 0), (depth = a + r));
    else ((nx = 0), (nz = Math.sign(lz) || 1), (depth = b + r));
  }
  return { nx: nx * o.c - nz * o.s, nz: nx * o.s + nz * o.c, depth };
}
/* the bike from above: front wheel and bars, then the tail */
export const FOOT = [
  [0.72, 0.36],
  [-0.62, 0.32],
];
/* the deepest thing the bike is touching, with how fast the two are closing */
export function strike(list, { x, z, psi }, v) {
  const c = Math.cos(psi),
    s = Math.sin(psi);
  let best = null;
  for (const o of list) {
    if (Math.abs(o.x - x) > o.R + 2 || Math.abs(o.z - z) > o.R + 2) continue;
    for (let i = 0; i < 2; i++) {
      const q = touch(o, x + c * FOOT[i][0], z + s * FOOT[i][0], FOOT[i][1]);
      if (q && (!best || q.depth > best.depth)) {
        q.closing = -((v * c - (o.vx || 0)) * q.nx + (v * s - (o.vz || 0)) * q.nz);
        best = Object.assign(q, { o, front: i === 0 });
      }
    }
  }
  return best;
}
/* closing speeds in metres a second: below the first you lean on it, above the second you go down */
export const HURT = { knock: 1.2, down: 3.4 };
