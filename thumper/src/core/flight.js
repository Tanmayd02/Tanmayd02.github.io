/* A camera move that swings around its subject. Going from one side to the other by a straight line would pass through
   the bike, so angle, height and distance are each eased on their own, the short way round. */
const TAU = Math.PI * 2;
const polar = (p, t) => {
  const x = p.x - t.x,
    y = p.y - t.y,
    z = p.z - t.z,
    r = Math.hypot(x, y, z) || 1e-6;
  return { r, a: Math.atan2(x, z), e: Math.asin(Math.max(-1, Math.min(1, y / r))) };
};
const mix = (a, b, k) => a + (b - a) * k;
export const easeInOut = k => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);

export function flight(p0, t0, p1, t1) {
  const A = polar(p0, t0),
    B = polar(p1, t1);
  /* from straight above, the angle means nothing; keep the other end's */
  if (Math.cos(A.e) < 0.02) A.a = B.a;
  if (Math.cos(B.e) < 0.02) B.a = A.a;
  let d = (B.a - A.a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  const far = Math.abs(d) + Math.abs(B.e - A.e) + Math.abs(Math.log(B.r / A.r));
  return {
    seconds: Math.min(1.3, 0.45 + far * 0.32),
    at(k, pos, target) {
      const s = easeInOut(Math.max(0, Math.min(1, k)));
      target.set(mix(t0.x, t1.x, s), mix(t0.y, t1.y, s), mix(t0.z, t1.z, s));
      const a = A.a + d * s,
        e = mix(A.e, B.e, s),
        r = A.r * Math.pow(B.r / A.r, s);
      pos.set(target.x + r * Math.cos(e) * Math.sin(a), target.y + r * Math.sin(e), target.z + r * Math.cos(e) * Math.cos(a));
    },
  };
}
