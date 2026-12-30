/* The road network: which road is here, how to get from one place to another, and which way a road goes on when nobody turns.
   Pure numbers, so tests can run it without a page. */
const CELL = 60;
/* kilometres an hour people really do on each kind of road; it decides which way is quickest */
const PACE = {
  motorway: 80,
  trunk: 55,
  primary: 45,
  secondary: 42,
  tertiary: 34,
  unclassified: 24,
  residential: 20,
  living_street: 14,
  service: 12,
  motorway_link: 45,
  trunk_link: 40,
  primary_link: 34,
  secondary_link: 34,
  tertiary_link: 28,
};
export const pace = r => PACE[r.cls] || 18;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

/* pause: awaited now and then, so that a page stays usable meanwhile */
export async function createNet(map, pause = null) {
  const { roads } = map,
    grid = new Map(), // cell -> [road, segment, road, segment ...]
    nodes = new Map(), // place -> { x, z, out: [edge] }
    key = (x, z) => Math.round(x * 5) * 262144 + Math.round(z * 5); // room for 26 km each way
  const cellsOf = (ax, az, bx, bz, pad, f) => {
    const x0 = Math.floor((Math.min(ax, bx) - pad) / CELL),
      x1 = Math.floor((Math.max(ax, bx) + pad) / CELL),
      z0 = Math.floor((Math.min(az, bz) - pad) / CELL),
      z1 = Math.floor((Math.max(az, bz) + pad) / CELL);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) f(i * 4096 + j);
  };
  /* roads meet where they share a point. Between two such points a road is one edge */
  const times = new Map();
  for (const r of roads)
    for (let i = 0; i < r.p.length; i += 2) {
      const k = key(r.p[i], r.p[i + 1]);
      times.set(k, (times.get(k) || 0) + (i === 0 || i === r.p.length - 2 ? 2 : 1));
    }
  const node = (x, z, y) => {
    const k = key(x, z);
    let n = nodes.get(k);
    if (!n) nodes.set(k, (n = { k, x, z, y, out: [] }));
    return n;
  };
  let since = performance.now();
  for (const r of roads) {
    if (pause && performance.now() - since > 7) {
      await pause();
      since = performance.now();
    }
    const { p } = r;
    let from = 0,
      len = 0;
    for (let i = 0; i + 3 < p.length; i += 2) {
      cellsOf(p[i], p[i + 1], p[i + 2], p[i + 3], r.w / 2 + 1, c => {
        let l = grid.get(c);
        if (!l) grid.set(c, (l = []));
        l.push(r.i, i / 2);
      });
      len += Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]);
      const end = i / 2 + 1;
      if (times.get(key(p[i + 2], p[i + 3])) > 1 || i + 4 >= p.length) {
        const a = node(p[from * 2], p[from * 2 + 1], r.y?.[from] || 0),
          b = node(p[i + 2], p[i + 3], r.y?.[end] || 0);
        a.out.push({ to: b, from: a, road: r, a: from, b: end, len });
        if (!r.one) b.out.push({ to: a, from: b, road: r, a: end, b: from, len });
        from = end;
        len = 0;
      }
    }
  }

  /* All road surface at a place. f(road, segment, along 0..1, metres from its middle, height) */
  const each = (x, z, f, reach = 0) => {
    const seen = reach > 1 ? new Set() : null,
      n = Math.ceil(reach / CELL),
      ci = Math.floor(x / CELL),
      cj = Math.floor(z / CELL);
    for (let i = ci - n; i <= ci + n; i++)
      for (let j = cj - n; j <= cj + n; j++) {
        const l = grid.get(i * 4096 + j);
        if (!l) continue;
        for (let q = 0; q < l.length; q += 2) {
          if (seen) {
            const id = l[q] * 512 + l[q + 1];
            if (seen.has(id)) continue;
            seen.add(id);
          }
          const r = roads[l[q]],
            s = l[q + 1] * 2,
            ax = r.p[s],
            az = r.p[s + 1],
            dx = r.p[s + 2] - ax,
            dz = r.p[s + 3] - az,
            L2 = dx * dx + dz * dz || 1,
            t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)),
            d = Math.hypot(x - ax - dx * t, z - az - dz * t),
            y = r.y ? r.y[s / 2] + (r.y[s / 2 + 1] - r.y[s / 2]) * t : 0;
          f(r, s / 2, t, d, y);
        }
      }
  };
  /* the road you are on, or the nearest one within reach. y: your own height, so a bridge and the road under it both work */
  const nearest = (x, z, { reach = 40, y = 0, heading = null, fit = () => true } = {}) => {
    let best = null,
      low = 1e9;
    each(
      x,
      z,
      (r, i, t, d, h) => {
        if (d > reach || Math.abs(h - y) > 3 || !fit(r)) return;
        let cost = Math.max(0, d - r.w / 2) * 2 + d * 0.2 + r.rank * 0.05;
        if (heading !== null) {
          const a = Math.atan2(r.p[i * 2 + 3] - r.p[i * 2 + 1], r.p[i * 2 + 2] - r.p[i * 2]),
            c = Math.cos(a - heading);
          cost += (r.one ? 1 - c : 1 - Math.abs(c)) * 6;
        }
        if (cost < low) ((low = cost), (best = { road: r, i, t, d, y: h }));
      },
      reach,
    );
    if (!best) return null;
    const { p } = best.road,
      k = best.i * 2;
    best.x = p[k] + (p[k + 2] - p[k]) * best.t;
    best.z = p[k + 1] + (p[k + 3] - p[k + 1]) * best.t;
    best.h = Math.atan2(p[k + 3] - p[k + 1], p[k + 2] - p[k]);
    return best;
  };
  /* metres to the edge of the nearest tarmac at your height: less than 0 is on it */
  const edge = (x, z, y = 0) => {
    let e = 1e9,
      on = null,
      high = 0;
    each(x, z, (r, i, t, d, h) => {
      if (Math.abs(h - y) > 2.6) return;
      const q = d - r.w / 2;
      if (q < e) ((e = q), (on = r), (high = h));
    });
    return { e, road: on, y: high };
  };

  /* The ways to go from somewhere on a road, to the next place where roads meet. Somebody already riding up a one-way street
     the wrong way can go on to the end of it: `wrong` says so. `back` is a way that starts with turning round */
  const joins = (at, heading) => {
    const out = [],
      { road: r, i, t } = at;
    const facing = heading !== null && heading !== undefined ? Math.cos(at.h - heading) : null;
    for (const dir of r.one && !(facing < -0.2) ? [1] : [1, -1]) {
      const h = dir > 0 ? at.h : at.h + Math.PI,
        back = facing !== null && facing * dir < -0.2;
      if (back && !r.one) continue;
      /* walk to the next place where roads meet */
      const pts = [[at.x, at.z, at.y]];
      let j = dir > 0 ? i + 1 : i,
        len = 0;
      for (; j >= 0 && j < r.p.length / 2; j += dir) {
        const q = [r.p[j * 2], r.p[j * 2 + 1], r.y ? r.y[j] : 0],
          l = pts.at(-1);
        len += Math.hypot(q[0] - l[0], q[1] - l[1]);
        pts.push(q);
        if (times.get(key(q[0], q[1])) > 1) break;
      }
      void t;
      const n = nodes.get(key(pts.at(-1)[0], pts.at(-1)[1]));
      if (n) out.push({ node: n, pts, len, road: r, h, back, wrong: r.one && dir < 0 });
    }
    return out;
  };
  const pointsOf = e => {
    const out = [],
      step = Math.sign(e.b - e.a),
      { p, y } = e.road;
    for (let i = e.a; i !== e.b + step; i += step) out.push([p[i * 2], p[i * 2 + 1], y ? y[i] : 0]);
    return out;
  };
  const headOut = e => {
    const { p } = e.road,
      s = Math.sign(e.b - e.a);
    return Math.atan2(p[(e.a + s) * 2 + 1] - p[e.a * 2 + 1], p[(e.a + s) * 2] - p[e.a * 2]);
  };
  const headIn = e => {
    const { p } = e.road,
      s = Math.sign(e.b - e.a);
    return Math.atan2(p[e.b * 2 + 1] - p[(e.b - s) * 2 + 1], p[e.b * 2] - p[(e.b - s) * 2]);
  };

  /* The quickest way from one place on the roads to another. Returns legs: [{ road, pts }], or null.
     Turning costs a few seconds, and turning back where you came from a lot, so nobody is sent zigzagging */
  function plan(from, to, heading = null) {
    const goal = new Map();
    for (const j of joinsBack(to)) goal.set(j.node.k, j);
    const starts = joins(from, heading),
      open = [],
      best = new Map(),
      push = q => {
        open.push(q);
        let i = open.length - 1;
        while (i) {
          const p = (i - 1) >> 1;
          if (open[p].f <= open[i].f) break;
          [open[p], open[i]] = [open[i], open[p]];
          i = p;
        }
      },
      pop = () => {
        const top = open[0],
          l = open.pop();
        if (open.length) {
          open[0] = l;
          let i = 0;
          for (;;) {
            const a = i * 2 + 1,
              b = a + 1;
            let m = i;
            if (a < open.length && open[a].f < open[m].f) m = a;
            if (b < open.length && open[b].f < open[m].f) m = b;
            if (m === i) break;
            [open[m], open[i]] = [open[i], open[m]];
            i = m;
          }
        }
        return top;
      },
      left = n => Math.hypot(n.x - to.x, n.z - to.z) / 22;
    /* both on the same piece of road */
    if (from.road === to.road) {
      const dir = Math.sign(to.i + to.t - from.i - from.t) || 1;
      if ((dir > 0 || !from.road.one) && (heading === null || Math.cos(from.h + (dir > 0 ? 0 : Math.PI) - heading) > -0.2)) {
        const pts = [[from.x, from.z, from.y]];
        for (let i = dir > 0 ? from.i + 1 : from.i; dir > 0 ? i <= to.i : i > to.i; i += dir)
          pts.push([from.road.p[i * 2], from.road.p[i * 2 + 1], from.road.y ? from.road.y[i] : 0]);
        pts.push([to.x, to.z, to.y]);
        return [{ road: from.road, pts }];
      }
    }
    for (const s of starts) {
      const g = (s.len / pace(s.road)) * 3.6 * (s.wrong ? 2 : 1) + (s.back ? 25 : 0);
      push({ f: g + left(s.node), g, n: s.node, h: arriving(s), via: { pts: s.pts, road: s.road }, was: null });
    }
    let end = null;
    while (open.length) {
      const q = pop(),
        id = q.via.e ? q.via.e : q.n.k;
      if (q.done) {
        end = q;
        break;
      }
      if ((best.get(id) ?? 1e9) <= q.g) continue;
      best.set(id, q.g);
      const last = goal.get(q.n.k);
      if (last) {
        const g = q.g + (last.len / pace(last.road)) * 3.6;
        push({ f: g, g, done: true, n: q.n, via: { pts: last.pts, road: last.road }, was: q });
      }
      for (const e of q.n.out) {
        const turn = Math.abs(wrap(headOut(e) - q.h));
        if (turn > 2.9 && q.n.out.length > 1) continue; // back the way you came
        const g = q.g + (e.len / pace(e.road)) * 3.6 + (turn > 2.2 ? 25 : turn > 0.6 ? 4 : 0);
        if ((best.get(e) ?? 1e9) <= g) continue;
        push({ f: g + left(e.to), g, n: e.to, h: headIn(e), via: { e, road: e.road }, was: q });
      }
    }
    if (!end) return null;
    const legs = [];
    for (let q = end; q; q = q.was) legs.unshift({ road: q.via.road, pts: q.via.pts || pointsOf(q.via.e) });
    return legs.filter(l => l.pts.length > 1);
  }
  /* the way you go when you get to the junction. Standing right at it there is no piece of road to tell */
  const arriving = j => (j.len > 0.5 ? Math.atan2(...tail(j.pts)) : j.h);
  const tail = pts => {
    const [a, b] = pts.slice(-2);
    return [b[1] - a[1], b[0] - a[0]];
  };
  /* the ways to arrive at a place: from which meeting point, and the points from there */
  const joinsBack = at => {
    const out = [],
      { road: r, i } = at;
    for (const dir of r.one ? [1] : [1, -1]) {
      const pts = [[at.x, at.z, at.y]];
      let len = 0;
      for (let j = dir > 0 ? i : i + 1; j >= 0 && j < r.p.length / 2; j -= dir) {
        const q = [r.p[j * 2], r.p[j * 2 + 1], r.y ? r.y[j] : 0],
          l = pts[0];
        len += Math.hypot(q[0] - l[0], q[1] - l[1]);
        pts.unshift(q);
        if (times.get(key(q[0], q[1])) > 1) break;
      }
      const n = nodes.get(key(pts[0][0], pts[0][1]));
      if (n) out.push({ node: n, pts, len, road: r });
    }
    return out;
  };

  /* Riding on without a goal: at each junction the road that goes most straight on, or the first one to the side asked for.
     want: { side: -1 or 1, after: metres } a turn you have signalled */
  function onward(from, heading, far = 420, want = null) {
    const first = joins(from, heading).sort((a, b) => Math.cos(b.h - heading) - Math.cos(a.h - heading))[0];
    if (!first) return null;
    const legs = [{ road: first.road, pts: first.pts }],
      been = new Set();
    let n = first.node,
      h = arriving(first),
      len = first.len,
      turned = null;
    while (len < far) {
      const was = legs.at(-1).road,
        ways = n.out.filter(e => Math.abs(wrap(headOut(e) - h)) < 2.6 && !been.has(e));
      if (!ways.length) break;
      const cost = e => {
        const t = wrap(headOut(e) - h);
        return Math.abs(t) * 3 + (e.road === was ? -0.5 : 0) + (e.road.name && e.road.name === was.name ? -0.4 : 0) + e.road.rank * 0.05;
      };
      let e = ways.reduce((a, b) => (cost(b) < cost(a) ? b : a));
      if (want && !turned && len >= want.after) {
        const side = ways.filter(q => wrap(headOut(q) - h) * want.side > 0.5);
        if (side.length) {
          e = side.reduce((a, b) => (cost(b) < cost(a) ? b : a));
          turned = len;
        }
      }
      been.add(e);
      legs.push({ road: e.road, pts: pointsOf(e) });
      len += e.len;
      h = headIn(e);
      n = e.to;
    }
    return Object.assign(legs, { turned });
  }
  return { map, roads, nodes, each, nearest, edge, plan, onward, joins, pointsOf, headOut, headIn };
}
