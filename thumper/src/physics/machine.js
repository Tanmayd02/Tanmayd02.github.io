/* Longitudinal model shared by the ride and the drag strip. */
import { BIKES } from '../data/bikes.js';
import { GEO } from '../models/procedural/geometry.js';
export const CDA = {
  cb350rs: 0.6,
  meteor350: 0.68,
  scrambler400x: 0.63,
  hness: 0.64,
  classic350: 0.66,
  bullet350: 0.66,
  hunter350: 0.62,
  speed400: 0.58,
};
export const torque = (id, rpm) => {
  const s = BIKES[id].spec,
    pk = s.nm,
    tp = (s.kw * 9549) / s.pRpm;
  if (rpm < 300) return 0;
  if (rpm <= s.tRpm) return pk * (0.7 + 0.3 * Math.sin((Math.PI / 2) * Math.max(0, Math.min(1, (rpm - 700) / (s.tRpm - 700)))));
  if (rpm <= s.pRpm) {
    const u = (rpm - s.tRpm) / (s.pRpm - s.tRpm);
    return pk + (tp - pk) * u * u;
  }
  const u = (rpm - s.pRpm) / (s.red - s.pRpm);
  return tp * (1 - 0.32 * u * u) * (rpm > s.red ? 0 : 1);
};
export const ratio = (id, g) => {
  const r = BIKES[id].ratios;
  return r.primary * r.final * r.g[g - 1];
};
export const kmhPer1000 = (id, g) => (1000 / 60 / ratio(id, g)) * 2 * Math.PI * GEO[id].Rr * 3.6;
export function machine(id, rider = 75) {
  const s = BIKES[id].spec,
    R = GEO[id].Rr,
    m = s.kg + rider,
    me = m + 14;
  const o = {
    id,
    v: 0,
    gear: 1,
    rpm: s.idle,
    shift: 0,
    load: 0,
    acc: 0,
    dist: 0,
    auto: true,
    cut: 0,
    step(dt, thr, brk, slope = 0, grip = 1, extra = 0) {
      const k = (60 * ratio(id, o.gear)) / (2 * Math.PI * R),
        rv = o.v * k;
      o.shift = Math.max(0, o.shift - dt);
      o.cut = Math.max(0, o.cut - dt);
      const slip = rv < s.idle * 1.5 + thr * s.tRpm * 0.32 && o.gear < 3 ? 1 : 0,
        want = slip ? Math.max(rv, s.idle + thr * (s.tRpm * 0.62)) : Math.max(rv, s.idle * 0.9);
      o.rpm += (want - o.rpm) * Math.min(1, dt * (o.shift ? 9 : 18));
      if (rv > s.red) o.cut = 0.05;
      const drive = o.shift || o.cut ? 0 : thr * torque(id, o.rpm);
      const eb = !slip && thr < 0.05 && !o.shift ? 0.16 * s.nm * (o.rpm / s.red + 0.2) : 0;
      let F = ((drive * 0.91 - eb) * ratio(id, o.gear)) / R;
      F = Math.min(F, m * 9.81 * 0.8 * grip);
      const res = 0.5 * 1.18 * CDA[id] * o.v * o.v + m * 9.81 * (0.016 + extra) * (o.v > 0.1 ? 1 : 0) + m * 9.81 * slope,
        B = brk * m * 9.81 * 0.92 * grip;
      let a = (F - res - (o.v > 0.05 ? B : 0)) / me;
      o.acc = a;
      o.v = Math.max(0, o.v + a * dt);
      if (o.v < 0.3 && thr < 0.05) o.v = 0;
      o.dist += o.v * dt;
      o.load = o.shift ? 0 : thr;
      if (o.auto && !o.shift) {
        const up = s.idle + (s.pRpm * (0.52 + 0.56 * thr) - s.idle),
          dn = Math.max(s.idle * 1.35, s.tRpm * (0.42 + 0.3 * thr));
        if (rv > Math.min(up, s.red * 0.985) && o.gear < s.gears) o.change(1);
        else if (rv < dn && o.gear > 1) {
          const k2 = (60 * ratio(id, o.gear - 1)) / (2 * Math.PI * R);
          if (o.v * k2 < s.pRpm * 0.86) o.change(-1);
        }
      }
      return o;
    },
    change(d) {
      const g = o.gear + d;
      if (g < 1 || g > s.gears || o.shift > 0.1) return false;
      if (d < 0 && (o.v * 60 * ratio(id, g)) / (2 * Math.PI * R) > s.red) return false;
      o.gear = g;
      o.shift = 0.17;
      o.onshift && o.onshift(d);
      return true;
    },
  };
  return o;
}
/* full-throttle run, for the drag strip */
export const sprint = (id, T = 24) => {
  const m = machine(id),
    out = [],
    d = 1 / 120;
  let t60, t100, q;
  for (let t = 0; t < T; t += d) {
    m.step(d, 1, 0);
    if (!t60 && m.v >= 60 / 3.6) t60 = t;
    if (!t100 && m.v >= 100 / 3.6) t100 = t;
    if (!q && m.dist >= 402) q = t;
    if (Math.round(t / d) % 6 === 0) out.push([t, m.dist, m.v * 3.6, m.gear]);
  }
  return { out, t60, t100, q, top: m.v * 3.6 };
};
