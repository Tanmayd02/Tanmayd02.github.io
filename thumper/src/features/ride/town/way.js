/* From roads on a map to a line you can ride: corners rounded, one sample every few metres, with the height and width of the road
   and the turns to announce. Distances along it, not places, are what the rest of the ride counts in. */
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const FAST = /^(motorway|trunk)/;
/* bends stay open; at a junction you turn as tightly as the narrower road asks for */
const radius = (turn, w) => (turn < 0.14 ? 500 : turn < 0.45 ? 170 : turn < 0.9 ? 40 : Math.max(6.5, Math.min(16, w * 1.1)));

/* What a map has and a rider has not: kinks. A slip road that ends in the middle of the big one, two corners a metre apart.
   At speed the line eases over them, and nowhere is it tighter than a bike can turn. Gives every sample its heading h, its
   bend k (one over metres) and how tight it gets here, q, for whoever has to choose a speed */
function ease(pts, step) {
  const n = pts.length,
    move = (i, f, was) => {
      for (const [j, a] of ['x', 'z'].entries()) pts[i][a] = was[i][j] * (1 - 2 * f) + (was[i - 1][j] + was[i + 1][j]) * f;
    },
    copy = () => pts.map(p => [p.x, p.z]),
    swift = pts.map(p => FAST.test(p.road.cls));
  if (swift.some(Boolean))
    for (let r = 0; r < 40; r++) {
      const was = copy();
      for (let i = 1; i < n - 1; i++) if (swift[i - 1] && swift[i] && swift[i + 1]) move(i, 0.25, was);
    }
  const bend = i => {
    const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]];
    return wrap(Math.atan2(c.z - b.z, c.x - b.x) - Math.atan2(b.z - a.z, b.x - a.x)) / step;
  };
  for (let r = 0; r < 60; r++) {
    const soft = new Set();
    for (let i = 1; i < n - 1; i++)
      if (Math.abs(bend(i)) > 1 / 6.2) for (let j = i - 1; j <= i + 1; j++) if (j > 0 && j < n - 1) soft.add(j);
    if (!soft.size) break;
    const was = copy();
    for (const i of soft) move(i, 0.25, was);
  }
  const k = pts.map((_, i) => (i && i < n - 1 ? bend(i) : 0)),
    of = i => k[Math.max(0, Math.min(n - 1, i))];
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)],
      b = pts[Math.min(n - 1, i + 1)],
      h = Math.atan2(b.z - a.z, b.x - a.x);
    /* headings run on without a jump of a full turn, so that halfway between two samples is halfway between their headings */
    p.h = i ? pts[i - 1].h + wrap(h - pts[i - 1].h) : h;
    /* a bike cannot start turning at once, so bends build up */
    p.k = (of(i - 1) + 2 * of(i) + of(i + 1)) / 4;
    p.q = Math.max(Math.abs(of(i - 1)), Math.abs(of(i)), Math.abs(of(i + 1)));
  });
}

/* legs: [{ road, pts: [[x, z, y]] }]. back: metres of straight road put before the start, so that there is something behind you */
export function layWay(legs, { step = 4, back = 24 } = {}) {
  const P = [];
  legs.forEach((l, k) => {
    l.pts.forEach((p, i) => {
      if (k && !i) return;
      const q = P.at(-1);
      if (q && Math.hypot(q.x - p[0], q.z - p[1]) < 0.4) {
        q.k = k;
        return;
      }
      P.push({ x: p[0], z: p[1], y: p[2], k });
    });
  });
  if (P.length < 2) return null;
  const h0 = Math.atan2(P[1].z - P[0].z, P[1].x - P[0].x);
  P.unshift({ x: P[0].x - Math.cos(h0) * back, z: P[0].z - Math.sin(h0) * back, y: P[0].y, k: 0 });
  /* k of a point is the leg that ends there; the piece after it belongs to the leg of the next point */
  const width = i => legs[P[Math.min(P.length - 1, i)].k].road.w,
    out = [],
    marks = []; // [distance, height, leg from here on]
  let h = h0,
    left = 0,
    s = 0,
    from = P[0];
  const straight = (a, b) => {
      const L = Math.hypot(b.x - a.x, b.z - a.z);
      let d = left;
      for (; d < L; d += step) out.push([a.x + Math.cos(h) * d, a.z + Math.sin(h) * d, h, 0]);
      left = d - L;
      s += L;
    },
    arc = (a, r, turn) => {
      const L = r * Math.abs(turn),
        k = Math.sign(turn) / r,
        was = h;
      let d = left;
      for (; d < L; d += step) {
        const q = was + k * d;
        out.push([a.x + (Math.sin(q) - Math.sin(was)) / k, a.z - (Math.cos(q) - Math.cos(was)) / k, q, k]);
      }
      left = d - L;
      s += L;
      h = was + turn;
      return { x: a.x + (Math.sin(h) - Math.sin(was)) / k, z: a.z - (Math.cos(h) - Math.cos(was)) / k };
    };
  marks.push([0, P[0].y, P[1].k]);
  for (let i = 1; i < P.length - 1; i++) {
    const a = P[i - 1],
      b = P[i],
      c = P[i + 1],
      turn = wrap(Math.atan2(c.z - b.z, c.x - b.x) - h);
    if (Math.abs(turn) < 0.004) {
      straight(from, b);
      from = b;
      marks.push([s, b.y, c.k]);
      continue;
    }
    const half = Math.tan(Math.min(1.45, Math.abs(turn) / 2)),
      room = Math.min(Math.hypot(b.x - a.x, b.z - a.z), Math.hypot(c.x - b.x, c.z - b.z)) * 0.48,
      t = Math.min(radius(Math.abs(turn), Math.min(width(i), width(i + 1))) * half, room),
      e = { x: b.x - Math.cos(h) * t, z: b.z - Math.sin(h) * t };
    /* from the end of the last arc straight to this one. Rounding leaves them a hair off, so aim again */
    const aim = Math.atan2(e.z - from.z, e.x - from.x);
    if (Math.hypot(e.x - from.x, e.z - from.z) > 0.5 && Math.abs(wrap(aim - h)) < 0.3) h = aim;
    straight(from, e);
    const s0 = s;
    const rest = wrap(Math.atan2(c.z - b.z, c.x - b.x) - h); // what is left to turn after aiming again
    from = Math.abs(rest) < 1e-4 ? e : arc(e, t / Math.tan(Math.min(1.45, Math.abs(rest) / 2)), rest);
    marks.push([(s0 + s) / 2, b.y, c.k]);
  }
  h = Math.atan2(P.at(-1).z - from.z, P.at(-1).x - from.x);
  straight(from, P.at(-1));
  marks.push([s, P.at(-1).y, P.at(-1).k]);

  /* height, width and road for every sample */
  let m = 0;
  const pts = out.map((p, i) => {
    const at = i * step;
    while (m < marks.length - 2 && marks[m + 1][0] <= at) m++;
    const [s0, y0, leg] = marks[m],
      [s1, y1] = marks[m + 1],
      f = Math.max(0, Math.min(1, (at - s0) / (s1 - s0 || 1)));
    return { x: p[0], z: p[1], y: y0 + (y1 - y0) * f, w: legs[leg].road.w, road: legs[leg].road };
  });
  const w = pts.map(p => p.w);
  pts.forEach((p, i) => {
    let t = 0;
    for (let j = -3; j <= 3; j++) t += w[Math.min(w.length - 1, Math.max(0, i + j))];
    p.w = t / 7;
    p.g = (pts[Math.min(pts.length - 1, i + 1)].y - pts[Math.max(0, i - 1)].y) / (step * 2);
  });

  ease(pts, step);

  /* where you leave one road for another and the way really changes */
  const turns = [],
    at = d => pts[Math.max(0, Math.min(pts.length - 1, Math.round(d / step)))];
  let last = 0;
  for (const [d, , leg] of marks) {
    if (leg === last || d < back - 1) {
      last = leg;
      continue;
    }
    last = leg;
    const turn = wrap(at(d + 16).h - at(d - 16).h);
    if (Math.abs(turn) < 0.6) continue;
    const e = turns.at(-1);
    if (e && d - e.s < 22 && Math.sign(turn) === e.side) {
      e.name ||= nameFrom(leg);
      continue;
    }
    turns.push({ s: d, side: Math.sign(turn), name: nameFrom(leg) });
  }
  function nameFrom(leg) {
    let far = 0;
    for (let i = leg; i < legs.length && far < 120; i++) {
      if (legs[i].road.name) return legs[i].road.name;
      for (let j = 1; j < legs[i].pts.length; j++)
        far += Math.hypot(legs[i].pts[j][0] - legs[i].pts[j - 1][0], legs[i].pts[j][1] - legs[i].pts[j - 1][1]);
    }
    return '';
  }
  return { pts, length: s, turns, step, start: back };
}
