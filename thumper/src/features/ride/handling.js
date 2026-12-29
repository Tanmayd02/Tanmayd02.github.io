/* How the bike answers the rider. No road, no pictures: numbers in, numbers out, so it can be tested.
   Nothing here follows the road. You lean, the bike turns; lean or brake more than the tyres can hold and it slides. */
export const G = 9.81;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)),
  mix = (a, b, t) => a + (b - a) * t;
const DEG = Math.PI / 180;
export const LEAN = {
  ask: 52 * DEG, // the most a rider can ask for
  peg: 39 * DEG, // footpegs start to touch the road
  down: 48 * DEG, // hard parts lift the tyres off it
};
/* tightest turn at walking pace, one over metres */
const LOCK = 1 / 3.1;
/* every bike here has ABS. Traction control only where the maker fits it */
export const TRACTION = new Set(['cb350rs', 'hness', 'scrambler400x', 'speed400']);
/* grip of each surface, as a share of the weight on the tyre */
export const GRIP = { road: 1.02, paint: 0.95, kerb: 0.7, verge: 0.52, trail: 0.62 };
export const WET = 0.6;

export function createHandling() {
  const h = {
    x: 0,
    z: 0,
    psi: 0,
    lean: 0,
    leanV: 0,
    k: 0, // one over the radius being ridden, right is positive
    slide: 0, // 0 holding, 1 gone
    use: 0, // share of the grip being used
    scrape: false,
    down: '', // why it went down
    place(x, z, psi) {
      Object.assign(h, {
        x,
        z,
        psi,
        lean: 0,
        leanV: 0,
        k: 0,
        kLow: 0,
        lat: 0,
        slide: 0,
        use: 0,
        scrape: false,
        down: '',
      });
    },
    /* grip left for braking and driving while leaned over */
    left: () => Math.sqrt(Math.max(0.05, 1 - Math.min(1, (h.lat || 0) ** 2))),
    knock(roll, turn = 0) {
      h.leanV += roll;
      h.psi += turn;
    },
    /* steer -1..1, right is positive. guide: a curvature to follow instead, for the easy setting */
    step(dt, { steer = 0, v = 0, acc = 0, mu = 1, guide = null }) {
      const most = Math.min(LOCK, (G * Math.tan(LEAN.ask)) / Math.max(0.01, v * v)),
        hold = (G * mu * 0.9) / Math.max(0.01, v * v),
        kt = guide === null ? steer * most : clamp(guide, -Math.min(LOCK, hold), Math.min(LOCK, hold)),
        want = Math.atan((v * v * kt) / G);
      /* a faster wheel is harder to tip over */
      const w = mix(6, 3.9, clamp(v / 32, 0, 1)),
        a = w * w * (want - h.lean) - 2 * 0.92 * w * h.leanV;
      h.leanV = clamp(h.leanV + a * dt, -2.4, 2.4);
      h.lean += h.leanV * dt;
      const slow = clamp((v - 1.5) / 3, 0, 1),
        kLean = (G * Math.tan(h.lean)) / Math.max(4, v * v);
      h.kLow = (h.kLow || 0) + (kt - (h.kLow || 0)) * Math.min(1, dt * 6);
      h.k = mix(h.kLow, kLean, slow);
      h.lat = (v * v * h.k) / (mu * G);
      const lon = Math.abs(acc) / (mu * G);
      h.use = v > 1 ? Math.hypot(h.lat, lon * 0.92) : 0;
      let k = h.k;
      if (h.use > 1 && guide === null) {
        k /= h.use; // it runs wide before it lets go
        h.slide += (0.9 + (h.use - 1) * 7) * dt;
      } else h.slide = Math.max(0, h.slide - dt * 2.2);
      const old = h.psi;
      h.psi += v * k * dt;
      const mid = (old + h.psi) / 2;
      h.x += Math.cos(mid) * v * dt;
      h.z += Math.sin(mid) * v * dt;
      h.scrape = Math.abs(h.lean) > LEAN.peg && v > 3;
      if (guide === null && !h.down) {
        if (h.slide >= 0.42) h.down = 'slide';
        else if (Math.abs(h.lean) > LEAN.down && v > 2) h.down = 'lean';
      }
      return h;
    },
  };
  return h;
}

/* where a point is along a road: metres along it, metres to the right of its middle */
export function locate(at, x, z, s) {
  let p, d;
  for (let i = 0; i < 4; i++) {
    p = at(Math.max(0, s));
    const dx = x - p.x,
      dz = z - p.z,
      along = dx * Math.cos(p.h) + dz * Math.sin(p.h);
    d = -dx * Math.sin(p.h) + dz * Math.cos(p.h);
    if (Math.abs(along) < 0.01) break;
    s = Math.max(0, s + along / Math.max(0.3, 1 - p.k * d));
  }
  return { s, d, p };
}
/* the easy setting: the turn that keeps you on your line round the road ahead */
export function follow(road, line, d, psi, v) {
  const e = d - line,
    u = Math.max(5, v),
    turn = Math.atan2(Math.sin(psi - road.h), Math.cos(psi - road.h)),
    w = mix(2.9, 2.1, clamp((u - 10) / 14, 0, 1)); // firmer in slow, tight corners
  return road.k / Math.max(0.4, 1 - road.k * d) - ((2 * 0.95 * w) / u) * Math.sin(turn) - ((w * w) / (u * u)) * clamp(e, -3, 3);
}
/* the easy setting: the fastest you may go here, so that the next bend and whoever is ahead can still be managed without
   hard braking. lead: { gap, v } of vehicles in your line */
const EASY = 3.5; // metres a second, every second
export function pace(at, s, v, { mu = 1, lead = [] } = {}) {
  const reach = 12 + v * 1.5 + (v * v) / (2 * EASY),
    later = (then, x) => Math.sqrt(then * then + 2 * EASY * Math.max(0, x));
  let most = Infinity;
  for (let x = 0; x <= reach; x += 3) {
    const p = at(s + x);
    most = Math.min(most, later(Math.sqrt((0.3 * mu * G) / Math.max(1e-4, p.q ?? Math.abs(p.k))), x - 2 - v * 0.4));
  }
  for (const o of lead) most = Math.min(most, later(Math.max(0, o.v), o.gap - 5 - v * 0.6));
  return most;
}
/* the easy setting: your line, moved over where something stands in it. near: { d, r }, metres right of the middle and
   the room it needs on each side. You pass on the side you are on, or on the side it asks for, unless there is no road left
   there */
export function clearLine(line, d, lim, near) {
  /* moving away from one thing may bring you to the next, so look twice */
  for (const o of [...near, ...near]) {
    if (Math.abs(line - o.d) >= o.r) continue;
    const side = o.side || Math.sign(d - o.d) || -Math.sign(o.d) || 1,
      to = o.d + side * o.r;
    line = Math.abs(to) <= lim ? to : o.d - side * o.r;
  }
  return clamp(line, -lim, lim);
}
